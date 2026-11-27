import type {
  AiDiagnosis,
  AppQualifications,
  AppRecord,
  ComplianceSummary,
  ListingFieldKey,
  MasterCopywriting,
  ParsedPermissionItem,
  PosterSlide,
  ReleaseRecord,
  StoreId,
  StoreListing,
} from '../../shared/types.js'
import {
  ALL_STORE_IDS,
  PERMISSION_HUMAN_LABELS,
  PROHIBITED_AD_WORDS,
  STORE_SPECS,
  validateListingAgainstSpec,
} from '../specs/stores.js'
import { callDshModel, extractJsonObject, type CordisLikeContext } from './llm.js'
import { harvestRepoContext } from './repo-context.js'

function clampChars(text: string, maxChars: number): string {
  const chars = [...text.trim()]
  if (maxChars <= 0 || chars.length <= maxChars) return chars.join('')
  return chars.slice(0, maxChars).join('')
}

export function sanitizeChineseSuperlatives(text: string): string {
  let out = text
  for (const item of PROHIBITED_AD_WORDS) {
    if (out.includes(item.word)) {
      out = out.split(item.word).join(item.suggestion)
    }
  }
  return out
}

export async function generateMasterCopy(
  ctx: CordisLikeContext | null | undefined,
  params: {
    app: AppRecord
    release: ReleaseRecord
    locale: string
    productBrief?: string
    highlightFeatures?: string[]
    signal?: AbortSignal
  },
): Promise<{ copy: Omit<MasterCopywriting, 'id' | 'updatedAt'>; engine: string }> {
  const repo = harvestRepoContext(params.app.repoPath, params.release.gitRange)
  const isEnglish = params.locale.toLowerCase().startsWith('en')
  const sourceSummary = [
    params.productBrief ? `用户简介: ${params.productBrief.slice(0, 200)}` : '',
    repo?.readmeExcerpt ? `读取了代码仓 README (${repo.readmeExcerpt.length} 字)` : '',
    repo?.gitCommits?.length ? `提取了 ${repo.gitCommits.length} 条 Git 提交记录` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  const system = `你是资深移动应用出海与国内应用市场 ASO 上架专家。
请根据提供的应用信息、功能亮点、README 摘要与 Git 变更记录，为目标语言 "${params.locale}" 撰写高质量的「母版上架文案」。
严格遵守以下原则：
1. 绝不使用中国新广告法违禁极限词（如“第一”、“最”、“国家级”、“极致”、“顶级”、“永久免费”、“独家”等）。
2. 语言自然真诚、条理清晰，突出对用户的实际价值与使用场景。
3. 只输出一个合法 JSON 对象，字段如下：
{
  "appTitle": "应用标题（不超过 24 字符）",
  "subtitle": "副标题（15~28 字符）",
  "shortHook": "精炼一句话简介（不超过 16 个汉字或 45 英文字符，兼顾小米等严苛渠道）",
  "fullDescription": "完整应用详情（分段清晰，含核心特性列表与适用人群，180~900 字）",
  "releaseNotes": "本次 v${params.release.versionName} 版本更新说明（3~5 条要点，不超过 350 字）",
  "keywords": ["关键词1", "关键词2", "关键词3", "关键词4", "关键词5", "关键词6", "关键词7", "关键词8"]
}`

  const userPayload = JSON.stringify({
    appName: params.app.name,
    bundleId: params.app.primaryBundleId || params.app.primaryPackageName,
    category: params.app.category,
    version: params.release.versionName,
    locale: params.locale,
    brief: params.productBrief ?? '',
    features: params.highlightFeatures ?? [],
    readmeExcerpt: repo?.readmeExcerpt ?? '',
    recentCommits: repo?.gitCommits?.slice(0, 20) ?? [],
  })

  try {
    const { text, model } = await callDshModel(ctx, {
      system,
      user: `<app_context>${userPayload}</app_context>`,
      maxTokens: 3200,
      signal: params.signal,
    })
    const parsed = extractJsonObject<{
      appTitle?: string
      subtitle?: string
      shortHook?: string
      fullDescription?: string
      releaseNotes?: string
      keywords?: string[]
    }>(text)

    return {
      engine: model,
      copy: {
        releaseId: params.release.id,
        locale: params.locale,
        appTitle: (parsed.appTitle || params.app.name).trim(),
        subtitle: (parsed.subtitle || '').trim(),
        shortHook: (parsed.shortHook || parsed.subtitle || '').trim(),
        fullDescription: (parsed.fullDescription || '').trim(),
        releaseNotes: (parsed.releaseNotes || '').trim(),
        keywords: Array.isArray(parsed.keywords)
          ? parsed.keywords.map((k) => String(k).trim()).filter(Boolean)
          : [],
        sourceSummary: sourceSummary || 'AI 模型生成',
      },
    }
  } catch {
    // Deterministic fallback when no LLM is active
    const features =
      params.highlightFeatures && params.highlightFeatures.length > 0
        ? params.highlightFeatures
        : isEnglish
          ? [
              'Clean, intuitive workflow designed for mobile efficiency',
              'Fast local response with reliable data protection',
              'Thoughtful dark & light appearance adaptation',
            ]
          : [
              '清爽直观的交互体验，核心功能一步直达',
              '响应迅速稳定，注重用户数据安全与隐私保护',
              '精心打磨细节，适配日常高频使用场景',
            ]
    const commitBullets =
      repo?.gitCommits && repo.gitCommits.length > 0
        ? repo.gitCommits
            .slice(0, 4)
            .map((line) => `- ${line.replace(/^[0-9a-f]+\s+/i, '')}`)
            .join('\n')
        : isEnglish
          ? `- New features and interaction refinements in v${params.release.versionName}\n- Performance optimization and stability improvements`
          : `- v${params.release.versionName} 功能体验焕新升级\n- 优化启动与交互流畅度，修复已知细节问题`

    const briefClean = sanitizeChineseSuperlatives(params.productBrief?.trim() || '')
    return {
      engine: 'local-template',
      copy: {
        releaseId: params.release.id,
        locale: params.locale,
        appTitle: clampChars(params.app.name, 28),
        subtitle: isEnglish
          ? clampChars(briefClean || `${params.app.name} - Smart Mobile Companion`, 30)
          : clampChars(briefClean || `${params.app.name} · 高效省心的随身助手`, 28),
        shortHook: isEnglish
          ? clampChars(briefClean || `Smart & reliable ${params.app.category} app`, 45)
          : clampChars(briefClean || `高效实用的${params.app.name}移动助手`, 16),
        fullDescription: isEnglish
          ? `${briefClean || `${params.app.name} helps you accomplish tasks effortlessly on mobile.`}\n\nKey Highlights:\n${features.map((f) => `• ${f}`).join('\n')}\n\nDesigned with clarity, speed, and privacy in mind so you can stay focused anywhere.`
          : `${briefClean || `「${params.app.name}」是一款专注于提升日常效率与使用体验的移动应用，界面清爽、操作顺手，为您提供稳定可靠的核心服务。`}\n\n【核心特色】\n${features.map((f) => `• ${sanitizeChineseSuperlatives(f)}`).join('\n')}\n\n【贴心体验】\n我们持续倾听用户反馈，严格遵循隐私最小必要原则，致力于打造干净、流畅、值得信赖的产品体验。`,
        releaseNotes: commitBullets,
        keywords: isEnglish
          ? [params.app.name, params.app.category, 'productivity', 'utility', 'assistant']
          : [params.app.name, '效率工具', '实用助手', '移动办公', '生活服务'],
        sourceSummary: sourceSummary || '本地规则模板生成',
      },
    }
  }
}

/**
 * Deterministically adapt a MasterCopywriting into store-specific StoreListings
 * while strictly preserving user-locked fields (`lockedFields`).
 */
export function adaptMasterToStoreListings(params: {
  master: MasterCopywriting
  stores?: StoreId[]
  existingListings: StoreListing[]
  complianceReviewerNotes?: string
}): Array<Omit<StoreListing, 'id' | 'updatedAt'>> {
  const targetStores = params.stores && params.stores.length > 0 ? params.stores : ALL_STORE_IDS
  const results: Array<Omit<StoreListing, 'id' | 'updatedAt'>> = []

  for (const storeId of targetStores) {
    const spec = STORE_SPECS[storeId]
    if (!spec) continue
    const existing = params.existingListings.find(
      (l) => l.storeId === storeId && l.locale === params.master.locale,
    )
    const locked = new Set<ListingFieldKey>(existing?.lockedFields ?? [])
    const sanitize = spec.strictAdLawCheck
      ? sanitizeChineseSuperlatives
      : (v: string) => v

    // 1. Title
    const derivedTitle = clampChars(sanitize(params.master.appTitle), spec.titleMaxLen)

    // 2. Subtitle / Short Description (Xiaomi is <=17 chars, so prefer shortHook when shorter)
    const rawSubSource =
      spec.subtitleMaxLen <= 20 && params.master.shortHook
        ? params.master.shortHook
        : params.master.subtitle || params.master.shortHook
    const derivedSub = clampChars(sanitize(rawSubSource), spec.subtitleMaxLen)

    // 3. Promotional Text (App Store)
    const derivedPromo = spec.hasPromotionalText
      ? clampChars(sanitize(params.master.shortHook || params.master.subtitle), spec.promoMaxLen)
      : ''

    // 4. Full Description (pad cleanly if shorter than domestic store minimum e.g. 100 chars)
    let rawDesc = sanitize(params.master.fullDescription)
    if ([...rawDesc.trim()].length < spec.descMinLen) {
      const pad = params.master.locale.toLowerCase().startsWith('en')
        ? `\n\nAbout ${params.master.appTitle}:\nBuilt for smooth everyday usage with responsive support and continuous updates.`
        : `\n\n【关于我们】\n「${derivedTitle}」持续打磨功能细节与系统兼容性，严格保护用户个人信息安全。如在使用中有任何建议或反馈，欢迎随时通过应用内反馈渠道与技术支持页面联系我们。`
      rawDesc = `${rawDesc.trim()}${pad}`
    }
    const derivedDesc = clampChars(rawDesc, spec.descMaxLen)

    // 5. Release Notes
    const derivedNotes = clampChars(
      sanitize(params.master.releaseNotes),
      spec.releaseNotesMaxLen,
    )

    // 6. Keywords
    let derivedKeywords = ''
    if (spec.keywordsRule.supported && params.master.keywords.length > 0) {
      const cleaned = params.master.keywords
        .map((k) => sanitize(k).replace(/[,，\s]+/g, '').trim())
        .filter(Boolean)
      const limitedCount =
        spec.keywordsRule.maxCount > 0 ? cleaned.slice(0, spec.keywordsRule.maxCount) : cleaned
      let joined = ''
      for (const word of limitedCount) {
        const candidate = joined ? `${joined}${spec.keywordsRule.separator}${word}` : word
        if ([...candidate].length <= spec.keywordsRule.maxChars) {
          joined = candidate
        } else {
          break
        }
      }
      derivedKeywords = joined
    }

    // 7. Review Notes
    const derivedReviewNotes = params.complianceReviewerNotes ?? existing?.reviewNotes ?? ''

    const draft: Omit<StoreListing, 'id' | 'updatedAt' | 'validationWarnings'> = {
      releaseId: params.master.releaseId,
      storeId,
      locale: params.master.locale,
      appTitle: locked.has('appTitle') && existing ? existing.appTitle : derivedTitle,
      subtitleOrShortDesc:
        locked.has('subtitleOrShortDesc') && existing ? existing.subtitleOrShortDesc : derivedSub,
      promotionalText:
        locked.has('promotionalText') && existing ? existing.promotionalText : derivedPromo,
      fullDescription:
        locked.has('fullDescription') && existing ? existing.fullDescription : derivedDesc,
      releaseNotes:
        locked.has('releaseNotes') && existing ? existing.releaseNotes : derivedNotes,
      keywords: locked.has('keywords') && existing ? existing.keywords : derivedKeywords,
      reviewNotes:
        locked.has('reviewNotes') && existing ? existing.reviewNotes : derivedReviewNotes,
      lockedFields: [...locked],
    }

    const validationWarnings = validateListingAgainstSpec(draft)
    results.push({
      ...draft,
      validationWarnings,
    })
  }

  return results
}

export async function generateComplianceSummary(
  ctx: CordisLikeContext | null | undefined,
  params: {
    app: AppRecord
    release: ReleaseRecord
    qualifications: AppQualifications
    hasTestPasswordPlaintext?: string | null
    signal?: AbortSignal
  },
): Promise<ComplianceSummary> {
  const perms = params.release.parsedPermissions
  const baseItems = perms.map((p) => {
    const known = PERMISSION_HUMAN_LABELS[p.name]
    return {
      permission: p.name,
      label: known?.label ?? p.name.split('.').pop() ?? p.name,
      reason: p.declaredPurpose || known?.defaultReason || '用于保障应用对应功能模块的正常运行。',
      sensitive: p.sensitive,
    }
  })

  const system = `你是移动应用隐私合规与国内华米OV及苹果审核合规顾问。
根据应用解包检测到的权限列表与资质信息，生成用于提交给审核员的「敏感权限最小必要用途说明」、「隐私合规摘要」与「审核备注草稿」。
只输出一个 JSON 对象：
{
  "permissionJustifications": [{"permission":"原权限名","label":"中文名称","reason":"具体业务触发时机与最小必要用途"}],
  "privacyHighlight": "隐私弹窗与SDK延迟初始化合规说明（100~220字）",
  "reviewerNotesDraft": "给应用商店审核员的完整说明（含功能引导、权限触发路径、测试账号占位说明）"
}`

  try {
    const { text, model } = await callDshModel(ctx, {
      system,
      user: JSON.stringify({
        appName: params.app.name,
        version: params.release.versionName,
        icpFilingNo: params.qualifications.icpFilingNo,
        privacyPolicyUrl: params.qualifications.privacyPolicyUrl,
        hasTestAccount: Boolean(params.qualifications.testAccount),
        testAccount: params.qualifications.testAccount,
        extraNotes: params.qualifications.extraNotes,
        permissions: baseItems,
      }),
      maxTokens: 2400,
      signal: params.signal,
    })
    const parsed = extractJsonObject<{
      permissionJustifications?: Array<{ permission: string; label: string; reason: string }>
      privacyHighlight?: string
      reviewerNotesDraft?: string
    }>(text)
    return {
      permissionJustifications:
        parsed.permissionJustifications && parsed.permissionJustifications.length > 0
          ? parsed.permissionJustifications
          : baseItems.map(({ permission, label, reason }) => ({ permission, label, reason })),
      privacyHighlight:
        parsed.privacyHighlight ||
        '应用首次启动弹出显著的《隐私政策》确认框，在用户明确点击同意前不初始化任何第三方 SDK、不提前收集设备标识符（IDFA/OAID）。',
      reviewerNotesDraft:
        parsed.reviewerNotesDraft ||
        buildFallbackReviewerNotes(params.app, params.qualifications, baseItems),
      generatedAt: new Date().toISOString(),
      model,
    }
  } catch {
    return {
      permissionJustifications: baseItems.map(({ permission, label, reason }) => ({
        permission,
        label,
        reason,
      })),
      privacyHighlight:
        '应用严格遵守《个人信息保护法》与各应用商店隐私规范：首次启动展示隐私政策弹窗，用户同意前不收集设备信息或初始化三方 SDK；所有敏感权限均采用运行时按需动态申请，拒绝非核心权限不影响基础浏览功能。',
      reviewerNotesDraft: buildFallbackReviewerNotes(params.app, params.qualifications, baseItems),
      generatedAt: new Date().toISOString(),
      model: 'local-compliance-rule',
    }
  }
}

function buildFallbackReviewerNotes(
  app: AppRecord,
  qual: AppQualifications,
  perms: Array<{ permission: string; label: string; reason: string; sensitive: boolean }>,
): string {
  const lines: string[] = [`您好，感谢审核「${app.name}」！`]
  if (qual.testAccount) {
    lines.push(
      `【审核测试账号】账号：${qual.testAccount}${qual.hasTestPassword ? '（密码已配置在提审凭据栏）' : ''}`,
    )
  }
  if (qual.icpFilingNo) {
    lines.push(`【App ICP 备案号】${qual.icpFilingNo}`)
  }
  if (qual.privacyPolicyUrl) {
    lines.push(`【隐私政策地址】${qual.privacyPolicyUrl}`)
  }
  const sensitive = perms.filter((p) => p.sensitive)
  if (sensitive.length > 0) {
    lines.push('【敏感权限触发场景说明】')
    for (const s of sensitive.slice(0, 8)) {
      lines.push(`- ${s.label} (${s.permission})：${s.reason}`)
    }
  }
  if (qual.extraNotes) {
    lines.push(`【补充说明】${qual.extraNotes}`)
  }
  return lines.join('\n')
}

export async function generatePosterCopySuggestions(
  ctx: CordisLikeContext | null | undefined,
  params: {
    app: AppRecord
    master: MasterCopywriting | null
    slideCount: number
    locale: string
    signal?: AbortSignal
  },
): Promise<Array<Pick<PosterSlide, 'headline' | 'subheadline' | 'badgeText'>>> {
  const count = Math.max(1, Math.min(10, params.slideCount))
  const isEn = params.locale.toLowerCase().startsWith('en')
  const system = `你是顶级移动应用商店视觉与转化率优化设计师。
请为 ${count} 张应用商店带壳宣传海报规划吸睛大字标题（headline）、补充卖点副标题（subheadline）与顶部胶囊角标（badgeText）。
要求：每张图聚焦一个独立核心场景，文字极度精炼有冲击力，且不含新广告法违禁词。
只输出 JSON：{"slides":[{"headline":"不超过8个汉字或4个英文词","subheadline":"不超过15个汉字或8个英文词","badgeText":"2~4字角标"}]}`

  try {
    const { text } = await callDshModel(ctx, {
      system,
      user: JSON.stringify({
        appName: params.app.name,
        locale: params.locale,
        slideCount: count,
        masterTitle: params.master?.appTitle,
        masterSubtitle: params.master?.subtitle,
        masterDescription: params.master?.fullDescription?.slice(0, 800),
      }),
      maxTokens: 1500,
      signal: params.signal,
    })
    const parsed = extractJsonObject<{
      slides?: Array<{ headline?: string; subheadline?: string; badgeText?: string }>
    }>(text)
    if (Array.isArray(parsed.slides) && parsed.slides.length > 0) {
      return Array.from({ length: count }, (_, idx) => {
        const item = parsed.slides![idx % parsed.slides!.length]
        return {
          headline: sanitizeChineseSuperlatives(String(item?.headline ?? '')).slice(0, 24),
          subheadline: sanitizeChineseSuperlatives(String(item?.subheadline ?? '')).slice(0, 40),
          badgeText: sanitizeChineseSuperlatives(String(item?.badgeText ?? '')).slice(0, 12),
        }
      })
    }
  } catch {
    // Fallback below
  }

  const zhDefaults = [
    { badgeText: '核心体验', headline: '清爽直观 一目了然', subheadline: '精心打磨交互细节，高频操作一步直达' },
    { badgeText: '智能高效', headline: '高效处理 省心省时', subheadline: '告别繁琐步骤，轻松专注重要事务' },
    { badgeText: '多端协同', headline: '随时随地 顺滑响应', subheadline: '稳定可靠的数据管理与流畅体验' },
    { badgeText: '安全隐私', headline: '贴心守护 安心可靠', subheadline: '严格遵循隐私保护规范，数据清晰可控' },
    { badgeText: '个性定制', headline: '细节考究 懂你所需', subheadline: '深浅主题自然切换，贴合日常习惯' },
  ]
  const enDefaults = [
    { badgeText: 'INTUITIVE', headline: 'Clean & Focused', subheadline: 'Every essential workflow within a single tap' },
    { badgeText: 'FAST', headline: 'Built for Speed', subheadline: 'Accomplish daily tasks without friction' },
    { badgeText: 'RELIABLE', headline: 'Ready Anywhere', subheadline: 'Smooth experience across every moment' },
    { badgeText: 'PRIVATE', headline: 'Privacy First', subheadline: 'Transparent controls that keep your data safe' },
    { badgeText: 'REFINED', headline: 'Crafted Details', subheadline: 'Adaptive light and dark themes built in' },
  ]
  const bank = isEn ? enDefaults : zhDefaults
  return Array.from({ length: count }, (_, i) => bank[i % bank.length])
}

export async function diagnoseStoreRejection(
  ctx: CordisLikeContext | null | undefined,
  params: {
    app: AppRecord
    storeId: StoreId
    rejectionReason: string
    listing: StoreListing | null
    qualifications: AppQualifications
    signal?: AbortSignal
  },
): Promise<AiDiagnosis> {
  const spec = STORE_SPECS[params.storeId]
  const system = `你是精通 Apple App Store、Google Play 及华为/小米/OPPO/vivo/荣耀/应用宝审核规则的拒审诊断专家。
请分析商店审核驳回原文，结合当前应用的文案与资质状态，定位根本原因、受影响字段、具体整改步骤、可直接复制的申诉/回复审核员文案，以及建议修改后的文案补丁。
只输出合法 JSON：
{
  "summary": "一句话诊断结论",
  "rootCauses": ["核心原因1", "核心原因2"],
  "affectedFields": ["fullDescription / privacyPolicyUrl / binary / screenshots / reviewNotes 等"],
  "remediationSteps": ["第1步具体怎么做", "第2步具体怎么做"],
  "appealDraft": "回复审核团队或重提备注的礼貌专业说明文案",
  "suggestedListingPatch": {
    "subtitleOrShortDesc": "如需修改简介则提供，否则省略",
    "fullDescription": "如需修改描述则提供，否则省略",
    "reviewNotes": "更新后的提审备注"
  }
}`

  try {
    const { text, model } = await callDshModel(ctx, {
      system,
      user: JSON.stringify({
        storeName: spec.name,
        rejectionReason: params.rejectionReason,
        listing: params.listing,
        qualifications: {
          icpFilingNo: params.qualifications.icpFilingNo,
          privacyPolicyUrl: params.qualifications.privacyPolicyUrl,
          hasCopyright: Boolean(params.qualifications.copyrightBlobId),
          hasTestAccount: Boolean(params.qualifications.testAccount),
        },
      }),
      maxTokens: 2600,
      signal: params.signal,
    })
    const parsed = extractJsonObject<Partial<AiDiagnosis>>(text)
    return {
      summary: parsed.summary || '已完成拒审原因定位分析',
      rootCauses: Array.isArray(parsed.rootCauses) ? parsed.rootCauses : [params.rejectionReason],
      affectedFields: Array.isArray(parsed.affectedFields) ? parsed.affectedFields : ['reviewNotes'],
      remediationSteps: Array.isArray(parsed.remediationSteps)
        ? parsed.remediationSteps
        : ['请根据驳回条款核查隐私政策、截图真实性与测试账号可用性后重新提审。'],
      appealDraft:
        parsed.appealDraft ||
        `审核老师您好，针对本次驳回反馈（${params.rejectionReason.slice(0, 60)}），我们已完成逐项核查与整改，烦请重新审阅，感谢支持！`,
      suggestedListingPatch: parsed.suggestedListingPatch,
      diagnosedAt: new Date().toISOString(),
      model,
    }
  } catch {
    const reason = params.rejectionReason
    const isPrivacy = /隐私|SDK|个人信息|权限|privacy|permission|tracking/i.test(reason)
    const isMetadata = /截图|元数据|违禁|极限词|描述|2\.3|metadata|screenshot/i.test(reason)
    const isLogin = /登录|账号|测试|无法进入|login|account|credential/i.test(reason)

    const rootCauses: string[] = []
    const affectedFields: string[] = []
    const steps: string[] = []
    if (isPrivacy) {
      rootCauses.push('隐私合规条款触发：可能在用户同意《隐私政策》前提前初始化了第三方 SDK 或权限说明与实际调用不一致')
      affectedFields.push('privacyPolicyUrl', 'reviewNotes', 'binary')
      steps.push('检查冷启动流程，确保仅在用户点击「同意」隐私弹窗后才初始化统计/推送/广告 SDK')
      steps.push('在「合规资质」页重新生成敏感权限说明并同步至提审备注')
    }
    if (isMetadata) {
      rootCauses.push('商店文案或截图元数据不符合规范（可能含极限用语、未展示真实 App 界面或尺寸/透明通道违规）')
      affectedFields.push('fullDescription', 'subtitleOrShortDesc', 'screenshots')
      steps.push('使用「母版与多店文案」中的广告法违禁词清理重新派生文案')
      steps.push('确认上传的宣传截图均包含真实应用界面，并使用海报工坊导出无 Alpha 通道图片')
    }
    if (isLogin) {
      rootCauses.push('审核员未能使用提供的测试账号正常登录体验核心功能')
      affectedFields.push('testAccount', 'reviewNotes')
      steps.push('在「包体与资质」页核验测试账号与密码有效、免短信验证码或提供固定白名单验证码')
    }
    if (rootCauses.length === 0) {
      rootCauses.push(`审核反馈指向：${reason}`)
      affectedFields.push('reviewNotes')
      steps.push('对照商店驳回原文逐条核验包体行为与上架物料一致性，补充清晰的审核指引后重提')
    }

    return {
      summary: `${spec.name} 驳回诊断：识别到 ${rootCauses.length} 项重点核查项`,
      rootCauses,
      affectedFields,
      remediationSteps: steps,
      appealDraft: `审核团队您好！针对上一版本反馈的问题（${reason.slice(0, 80)}），我们已严格排查并完成整改：\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n测试账号已验证可正常登录，烦请再次审核，非常感谢！`,
      diagnosedAt: new Date().toISOString(),
      model: 'local-rule-diagnosis',
    }
  }
}
