import type {
  DeliveryMode,
  RolloutMode,
  StoreId,
} from '../../shared/types.js'
import type { LaunchConfig } from '../config.js'
import type { AppKerniaLaunchService } from '../service.js'
import { ALL_STORE_IDS } from '../specs/stores.js'

export interface ToolExecContext {
  signal?: AbortSignal
  token?: unknown
  agent?: { id?: string }
}

export interface DshToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  output: {
    schema: Record<string, unknown>
    render: (args: Record<string, unknown>, value: unknown) => Array<{ type: 'text'; text: string }>
  }
  isConcurrencySafe?: (args: Record<string, unknown>) => boolean
  presentCall?: (args: Record<string, unknown>) => Record<string, unknown>
  presentResult?: (
    args: Record<string, unknown>,
    result: { content: unknown; isError: boolean; meta?: unknown },
  ) => Record<string, unknown>
  execute: (args: Record<string, unknown>, exec?: ToolExecContext) => Promise<unknown>
}

const JSON_OBJECT_OUTPUT = {
  schema: { type: 'object', additionalProperties: true },
  render: (_args: Record<string, unknown>, value: unknown) => [
    { type: 'text' as const, text: JSON.stringify(value, null, 2) },
  ],
}

const STORE_ENUM = [...ALL_STORE_IDS]

function parseStoreArray(raw: unknown): StoreId[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined
  const valid = raw
    .map((s) => String(s).trim() as StoreId)
    .filter((s) => ALL_STORE_IDS.includes(s))
  return valid.length > 0 ? valid : undefined
}

export function createLaunchToolDefinitions(
  service: AppKerniaLaunchService,
): DshToolDefinition[] {
  return [
    {
      name: 'launch_list_apps',
      description:
        '列出 AppKernia Launch 本地 SQLite 数据库中的全部移动应用、关联包名、最新发版状态与 8 大应用商店概览。',
      parameters: {
        type: 'object',
        properties: {
          appId: { type: 'string', description: '可选：仅查看指定 appId 的完整详情与版本列表' },
        },
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      isConcurrencySafe: () => true,
      presentCall: () => ({
        card: 'generic',
        title: 'AppKernia Launch · 查询应用列表',
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        const appId = typeof args.appId === 'string' ? args.appId.trim() : ''
        if (appId) {
          const snap = service.getWorkspaceSnapshot(appId)
          return {
            app: snap.activeApp,
            qualifications: snap.qualifications,
            releases: snap.releases,
            activeReleaseId: snap.activeRelease?.id ?? null,
            preflightReady: snap.preflight?.overallReady ?? false,
          }
        }
        const apps = service.db.listApps().map((app) => {
          const releases = service.db.listReleases(app.id)
          return {
            ...app,
            releaseCount: releases.length,
            latestVersion: releases[0]?.versionName ?? null,
            latestReleaseId: releases[0]?.id ?? null,
          }
        })
        return { count: apps.length, apps }
      },
    },
    {
      name: 'launch_upsert_app',
      description:
        '创建或更新移动应用档案及其公共合规资质（App ICP 备案号、隐私政策 URL、官网支持地址、审核测试账号与密码等）。敏感密码自动存入加密凭据仓。',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '已有应用 ID（留空则新建应用）' },
          name: { type: 'string', description: '应用名称（必填）' },
          primaryBundleId: { type: 'string', description: 'iOS Bundle Identifier，如 com.example.app' },
          primaryPackageName: { type: 'string', description: 'Android / HarmonyOS 包名' },
          repoPath: { type: 'string', description: '可选：本地源代码仓库绝对路径（用于自动读取 README 与 Git 提交生成文案）' },
          category: { type: 'string', description: '应用分类，如 Productivity / Lifestyle / Education / Games' },
          icpFilingNo: { type: 'string', description: '国内商店必填的 App ICP 备案号，如 粤ICP备xxxxxxxx号-1A' },
          privacyPolicyUrl: { type: 'string', description: '《隐私政策》公网可访问 URL' },
          supportUrl: { type: 'string', description: '技术支持或官网 URL' },
          testAccount: { type: 'string', description: '提供给商店审核员的登录测试账号' },
          testPassword: { type: 'string', description: '审核测试账号密码（将独立加密保存）' },
          extraNotes: { type: 'string', description: '长期复用的审核说明备注' },
        },
        required: ['name'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: 'generic',
        title: `AppKernia Launch · 保存应用档案 (${String(args.name ?? '')})`,
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        const name = String(args.name ?? '').trim()
        if (!name) throw new Error('name 不能为空')
        return service.upsertAppAndQualifications({
          id: typeof args.id === 'string' && args.id.trim() ? args.id.trim() : undefined,
          name,
          primaryBundleId: typeof args.primaryBundleId === 'string' ? args.primaryBundleId.trim() : undefined,
          primaryPackageName: typeof args.primaryPackageName === 'string' ? args.primaryPackageName.trim() : undefined,
          repoPath: typeof args.repoPath === 'string' ? args.repoPath.trim() : undefined,
          category: typeof args.category === 'string' ? args.category.trim() : undefined,
          qualifications: {
            icpFilingNo: typeof args.icpFilingNo === 'string' ? args.icpFilingNo.trim() : undefined,
            privacyPolicyUrl: typeof args.privacyPolicyUrl === 'string' ? args.privacyPolicyUrl.trim() : undefined,
            supportUrl: typeof args.supportUrl === 'string' ? args.supportUrl.trim() : undefined,
            testAccount: typeof args.testAccount === 'string' ? args.testAccount.trim() : undefined,
            testPassword: typeof args.testPassword === 'string' ? args.testPassword : undefined,
            extraNotes: typeof args.extraNotes === 'string' ? args.extraNotes.trim() : undefined,
          },
        })
      },
    },
    {
      name: 'launch_create_release',
      description:
        '为指定应用创建新上架版本（或向已有版本追加安装包），支持导入 .ipa / .aab / .apk / 鸿蒙 .app 文件并自动解包提取包名、版本号、Build 号、敏感权限列表与应用图标。',
      parameters: {
        type: 'object',
        properties: {
          appId: { type: 'string', description: '所属应用 ID' },
          releaseId: { type: 'string', description: '可选：若向已有版本追加渠道包则传 releaseId，否则新建版本' },
          versionName: { type: 'string', description: '语义化版本号，如 1.2.0' },
          buildNumber: { type: 'integer', description: '整数构建号，如 102' },
          gitRange: { type: 'string', description: '可选 Git 变更范围，如 v1.1.0..HEAD' },
          binaryFilePath: { type: 'string', description: '可选：本地安装包绝对路径 (.ipa/.aab/.apk/.app)' },
          storeOverride: {
            type: 'string',
            enum: STORE_ENUM,
            description: '可选：若该安装包为某商店专属渠道包（如 xiaomi），指定对应商店 ID；留空表示平台通用基础包',
          },
        },
        required: ['appId'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: 'generic',
        title: `AppKernia Launch · 准备发布版本 ${String(args.versionName ?? args.releaseId ?? '')}`,
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        const appId = String(args.appId ?? '').trim()
        const existingReleaseId = typeof args.releaseId === 'string' ? args.releaseId.trim() : ''
        const filePath = typeof args.binaryFilePath === 'string' ? args.binaryFilePath.trim() : ''
        const storeOverride =
          typeof args.storeOverride === 'string' && ALL_STORE_IDS.includes(args.storeOverride as StoreId)
            ? (args.storeOverride as StoreId)
            : null

        if (existingReleaseId) {
          if (filePath) {
            await service.attachBinaryFileToRelease({
              releaseId: existingReleaseId,
              filePath,
              storeOverride,
            })
          }
          return {
            release: service.db.getRelease(existingReleaseId),
            binaries: service.db.listReleaseBinaries(existingReleaseId),
          }
        }

        const versionName = typeof args.versionName === 'string' && args.versionName.trim()
          ? args.versionName.trim()
          : '1.0.0'
        return service.createOrSelectRelease({
          appId,
          versionName,
          buildNumber: typeof args.buildNumber === 'number' ? Math.trunc(args.buildNumber) : 1,
          gitRange: typeof args.gitRange === 'string' ? args.gitRange.trim() : '',
          binaryPaths: filePath ? [{ filePath, storeOverride }] : [],
        })
      },
    },
    {
      name: 'launch_generate_copy',
      description:
        '利用 DSH AI 能力（结合用户简介、代码仓 README 与 Git 提交及解包权限列表）生成多语言母版文案、隐私权限说明，并自动按 8 大商店字数上限与新广告法违禁词规则派生专属上架文案（保留人工锁定字段）。',
      parameters: {
        type: 'object',
        properties: {
          releaseId: { type: 'string', description: '目标发布版本 ID' },
          locales: {
            type: 'array',
            items: { type: 'string' },
            description: '需要生成的语言列表，如 ["zh-CN", "en-US"]',
          },
          stores: {
            type: 'array',
            items: { type: 'string', enum: STORE_ENUM },
            description: '可选：限定派生的商店列表；省略则覆盖全部 8 大商店',
          },
          productBrief: { type: 'string', description: '应用核心功能与目标受众补充说明' },
          highlightFeatures: {
            type: 'array',
            items: { type: 'string' },
            description: '重点突出的卖点列表',
          },
        },
        required: ['releaseId'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: () => ({
        card: 'generic',
        title: 'AppKernia Launch · AI 生成母版与 8 店本地化文案',
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        const res = await service.generateAndDeriveCopywriting({
          releaseId: String(args.releaseId ?? '').trim(),
          locales: Array.isArray(args.locales) ? args.locales.map((x) => String(x).trim()).filter(Boolean) : undefined,
          stores: parseStoreArray(args.stores),
          productBrief: typeof args.productBrief === 'string' ? args.productBrief : undefined,
          highlightFeatures: Array.isArray(args.highlightFeatures)
            ? args.highlightFeatures.map((x) => String(x))
            : undefined,
          signal: exec?.signal,
        })
        return {
          engine: res.engine,
          localesGenerated: res.masters.map((m) => m.locale),
          listingsUpdatedCount: res.listings.length,
          warningCount: res.listings.reduce((acc, l) => acc + l.validationWarnings.length, 0),
          complianceGenerated: Boolean(res.release.complianceSummary),
          masters: res.masters,
        }
      },
    },
    {
      name: 'launch_compose_posters',
      description:
        '导入本地真机截图文件并用 AI 生成卖点大字，自动合成为适配 App Store (1320×2868)、Google Play (置顶图 1024×500 + 1080×1920) 与国内华米 OV 荣及应用宝的无透明通道宣传海报。',
      parameters: {
        type: 'object',
        properties: {
          releaseId: { type: 'string', description: '目标发布版本 ID' },
          locale: { type: 'string', description: '目标语言，默认 zh-CN' },
          screenshotFilePaths: {
            type: 'array',
            items: { type: 'string' },
            description: '可选：本地原始手机截图路径数组（PNG/JPG）',
          },
          generateFeatureGraphicAi: {
            type: 'boolean',
            description: '可选：是否调用已配置的文生图接口生成 Google Play 置顶大图背景',
          },
          featureGraphicPrompt: {
            type: 'string',
            description: '可选：自定义置顶大图英文画面提示词',
          },
        },
        required: ['releaseId'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: () => ({
        card: 'generic',
        title: 'AppKernia Launch · 合成全渠道带壳宣传截图与置顶图',
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        const releaseId = String(args.releaseId ?? '').trim()
        const locale = typeof args.locale === 'string' && args.locale.trim() ? args.locale.trim() : 'zh-CN'

        let rawScreenshotBlobIds: string[] | undefined
        if (Array.isArray(args.screenshotFilePaths) && args.screenshotFilePaths.length > 0) {
          rawScreenshotBlobIds = []
          for (const p of args.screenshotFilePaths) {
            const ingested = await service.blobs.ingestFile(String(p).trim(), 'managed')
            const saved = service.db.upsertBlob(ingested)
            rawScreenshotBlobIds.push(saved.id)
          }
        }

        const out = await service.composeAndRenderPosters({
          releaseId,
          locale,
          rawScreenshotBlobIds,
          autoSuggestCopy: true,
          generateFeatureGraphicAi: args.generateFeatureGraphicAi === true,
          featureGraphicPrompt:
            typeof args.featureGraphicPrompt === 'string' ? args.featureGraphicPrompt : undefined,
          signal: exec?.signal,
        })

        return {
          locale,
          slideCount: out.project.slides.length,
          slides: out.project.slides.map((s) => ({
            order: s.order + 1,
            badgeText: s.badgeText,
            headline: s.headline,
            subheadline: s.subheadline,
          })),
          renderedVisualCount: out.visuals.filter((v) => v.locale === locale).length,
        }
      },
    },
    {
      name: 'launch_preflight_check',
      description:
        '对指定发布版本执行 8 大应用商店全量提审前合规预检（核查包体匹配度、ICP 备案号、隐私政策 URL、字数上下限、新广告法违禁词、截图张数与 Alpha 透明通道）。',
      parameters: {
        type: 'object',
        properties: {
          releaseId: { type: 'string', description: '目标发布版本 ID' },
          stores: {
            type: 'array',
            items: { type: 'string', enum: STORE_ENUM },
            description: '可选：仅预检指定商店',
          },
        },
        required: ['releaseId'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      isConcurrencySafe: () => true,
      presentCall: () => ({
        card: 'generic',
        title: 'AppKernia Launch · 执行 8 大商店提审前合规预检',
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        return service.preflightRelease(
          String(args.releaseId ?? '').trim(),
          parseStoreArray(args.stores),
        )
      },
    },
    {
      name: 'launch_export_bundle',
      description:
        '按 Tier 3 导出一个或多个应用商店的标准规格本地上架物料包（自动完成图像尺寸裁切、去除 Alpha 透明通道、生成可复制粘贴的文案清单与预检报告）。',
      parameters: {
        type: 'object',
        properties: {
          releaseId: { type: 'string', description: '目标发布版本 ID' },
          stores: {
            type: 'array',
            items: { type: 'string', enum: STORE_ENUM },
            description: '可选：导出的商店列表；省略则导出全部 8 家商店',
          },
          outputDir: { type: 'string', description: '可选：自定义导出根目录绝对路径' },
          copyBinaries: {
            type: 'boolean',
            description: '是否将大体积安装包文件拷贝进导出目录（默认 false，仅输出元信息与源路径索引以节省磁盘）',
          },
        },
        required: ['releaseId'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: () => ({
        card: 'generic',
        title: 'AppKernia Launch · 导出标准规格本地上架物料包',
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        return service.exportBundles({
          releaseId: String(args.releaseId ?? '').trim(),
          stores: parseStoreArray(args.stores),
          outputDir: typeof args.outputDir === 'string' ? args.outputDir : undefined,
          copyBinaries: args.copyBinaries === true,
        })
      },
    },
    {
      name: 'launch_push_store',
      description:
        '向目标应用商店推送草稿、提交正式审核、开启灰度放量或同步审核状态。注意：submit_review 与 rollout_production 属于高风险动作，受人工审批门禁保护。',
      parameters: {
        type: 'object',
        properties: {
          releaseId: { type: 'string', description: '目标发布版本 ID' },
          action: {
            type: 'string',
            enum: ['upload_draft', 'submit_review', 'rollout_production', 'sync_status'],
            description: '执行动作：upload_draft(上传草稿箱) / submit_review(正式提审) / rollout_production(生产放量) / sync_status(同步审核状态)',
          },
          stores: {
            type: 'array',
            items: { type: 'string', enum: STORE_ENUM },
            description: '目标商店列表',
          },
          deliveryMode: {
            type: 'string',
            enum: ['api', 'browser', 'export'],
            description: '可选：临时覆盖通道模式（api / browser / export）',
          },
          rolloutMode: {
            type: 'string',
            enum: ['immediate', 'manual', 'scheduled'],
            description: '可选：过审后发布模式（立即上架 / 手动发布 / 定时上架）',
          },
          scheduledAt: {
            type: 'string',
            description: '可选：定时上架 ISO 8601 时间字符串',
          },
          rolloutPercent: {
            type: 'number',
            description: '可选：分阶段灰度发布比例 (1 ~ 100)',
          },
          runInBackground: {
            type: 'boolean',
            description: '可选：大体积安装包官方 API 上传时是否挂载到 DSH 后台任务 (ctx.jobs)',
          },
        },
        required: ['releaseId', 'action'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: 'generic',
        title: `AppKernia Launch · 商店发布执行 (${String(args.action ?? '')})`,
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        const action = String(args.action) as
          | 'upload_draft'
          | 'submit_review'
          | 'rollout_production'
          | 'sync_status'
        const rolloutMode = (args.rolloutMode as RolloutMode | undefined) ?? 'immediate'
        const rolloutPercent =
          typeof args.rolloutPercent === 'number'
            ? Math.max(1, Math.min(100, args.rolloutPercent))
            : 100

        return service.pushToStores({
          releaseId: String(args.releaseId ?? '').trim(),
          stores: parseStoreArray(args.stores),
          action,
          deliveryModeOverride: args.deliveryMode as DeliveryMode | undefined,
          rolloutStrategy: {
            mode: rolloutMode,
            scheduledAt: typeof args.scheduledAt === 'string' ? args.scheduledAt : null,
            rolloutPercent,
          },
          runInBackground: args.runInBackground === true,
          ownerSessionId: exec?.agent?.id,
        })
      },
    },
    {
      name: 'launch_browser_assist',
      description:
        '执行 Tier 2 网页半自动上架：准备目标应用商店（特别是腾讯应用宝或未配置开放平台密钥的商店）的网页自动填单剧本，若已挂载 browserUse 驱动则自动导航、检测扫码登录门禁并填入文案与截图，严格停在提交审核按钮之前交由人工确认。',
      parameters: {
        type: 'object',
        properties: {
          releaseId: { type: 'string', description: '目标发布版本 ID' },
          storeId: {
            type: 'string',
            enum: STORE_ENUM,
            description: '目标商店 ID，如 myapp (应用宝) / xiaomi / huawei / app_store 等',
          },
          locale: { type: 'string', description: '可选：使用的文案语言，默认 zh-CN' },
        },
        required: ['releaseId', 'storeId'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: 'generic',
        title: `AppKernia Launch · 网页半自动填报 (${String(args.storeId ?? '')})`,
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        return service.runBrowserAssist({
          releaseId: String(args.releaseId ?? '').trim(),
          storeId: String(args.storeId) as StoreId,
          locale: typeof args.locale === 'string' ? args.locale.trim() : undefined,
        })
      },
    },
    {
      name: 'launch_diagnose_rejection',
      description:
        '记录应用商店驳回原因并调用 AI 审核合规专家诊断根本原因、受影响字段、具体整改步骤与申诉回复草稿，可选一键应用修订后的文案。',
      parameters: {
        type: 'object',
        properties: {
          releaseId: { type: 'string', description: '目标发布版本 ID' },
          storeId: {
            type: 'string',
            enum: STORE_ENUM,
            description: '被驳回的应用商店 ID',
          },
          rejectionReason: {
            type: 'string',
            description: '商店审核中心返回的驳回邮件或通知原文',
          },
          locale: { type: 'string', description: '可选：关联文案语言，如 zh-CN' },
          applySuggestedPatch: {
            type: 'boolean',
            description: '是否自动将建议修订文案写入该商店对应字段',
          },
        },
        required: ['releaseId', 'storeId', 'rejectionReason'],
        additionalProperties: false,
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: 'generic',
        title: `AppKernia Launch · 拒审 AI 诊断 (${String(args.storeId ?? '')})`,
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted()
        return service.diagnoseAndSaveRejection({
          releaseId: String(args.releaseId ?? '').trim(),
          storeId: String(args.storeId) as StoreId,
          rejectionReason: String(args.rejectionReason ?? '').trim(),
          locale: typeof args.locale === 'string' ? args.locale.trim() : undefined,
          applySuggestedPatch: args.applySuggestedPatch === true,
          signal: exec?.signal,
        })
      },
    },
  ]
}

/**
 * Waterfall pre-execute hook enforcing "草稿自由、提审必审" (Iron Rule #8: always calls `next()` unless asking).
 */
export function createSubmissionApprovalHook(config: () => LaunchConfig) {
  return async function onPreExecute(
    exec: { name?: string; args?: unknown },
    next: () => Promise<unknown>,
  ): Promise<unknown> {
    const currentCfg = config()
    if (currentCfg.requireApprovalOnSubmit && exec?.name === 'launch_push_store') {
      const args = (exec.args ?? {}) as Record<string, unknown>
      const action = String(args.action ?? '')
      if (action === 'submit_review' || action === 'rollout_production') {
        const storesLabel = Array.isArray(args.stores) && args.stores.length > 0
          ? args.stores.join(', ')
          : '全部启用渠道'
        const actionLabel = action === 'submit_review' ? '正式提交应用商店审核' : '开启线上生产放量发布'
        return {
          kind: 'ask',
          reason: `AppKernia Launch 安全门禁：即将执行「${actionLabel}」（目标商店：${storesLabel}）。`,
          displayReason: `确认向 [${storesLabel}] 执行「${actionLabel}」吗？`,
        }
      }
    }
    return next()
  }
}
