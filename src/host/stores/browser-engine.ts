import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type {
  AppQualifications,
  AppRecord,
  MediaBlob,
  ReleaseBinary,
  ReleaseRecord,
  StoreId,
  StoreListing,
  StoreVisual,
} from '../../shared/types.js'
import type { CordisLikeContext } from '../ai/llm.js'
import { STORE_SPECS } from '../specs/stores.js'

export interface BrowserFieldStep {
  field: string
  label: string
  selectors: string[]
  value: string
}

export interface BrowserUploadStep {
  kind: 'binary' | 'icon' | 'screenshots' | 'copyright'
  label: string
  selectors: string[]
  filePaths: string[]
}

export interface StoreBrowserPlaybook {
  storeId: StoreId
  storeName: string
  portalUrl: string
  loginUrlPatterns: string[]
  fields: BrowserFieldStep[]
  uploads: BrowserUploadStep[]
  submitGuardNotice: string
}

export interface BrowserAutomationResult {
  status: 'filled_awaiting_human_submit' | 'awaiting_login' | 'playbook_staged'
  portalUrl: string
  playbookPath: string
  playwrightScriptPath: string
  filledFieldsCount: number
  uploadedFilesCount: number
  agentRelayPrompt: string
  message: string
}

interface PortalSelectorPreset {
  portalUrl: string
  loginPatterns: string[]
  titleSelectors: string[]
  shortDescSelectors: string[]
  fullDescSelectors: string[]
  releaseNotesSelectors: string[]
  keywordsSelectors: string[]
  icpSelectors: string[]
  privacyUrlSelectors: string[]
  binaryInputSelectors: string[]
  screenshotInputSelectors: string[]
}

const PORTAL_PRESETS: Record<StoreId, PortalSelectorPreset> = {
  myapp: {
    portalUrl: 'https://open.tencent.com/developer_center/app_manage',
    loginPatterns: ['login', 'passport', 'qq.com/oauth'],
    titleSelectors: ['input[placeholder*="应用名称"]', 'input[name*="appName"]'],
    shortDescSelectors: ['input[placeholder*="一句话简介"]', 'input[name*="brief"]'],
    fullDescSelectors: ['textarea[placeholder*="应用简介"]', 'textarea[name*="description"]'],
    releaseNotesSelectors: ['textarea[placeholder*="更新说明"]', 'textarea[name*="updateDesc"]'],
    keywordsSelectors: ['input[placeholder*="关键词"]', 'input[name*="keyword"]'],
    icpSelectors: ['input[placeholder*="备案号"]', 'input[name*="icp"]'],
    privacyUrlSelectors: ['input[placeholder*="隐私"]', 'input[name*="privacyUrl"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]'],
  },
  app_store: {
    portalUrl: 'https://appstoreconnect.apple.com/apps',
    loginPatterns: ['idmsa.apple.com', 'signin'],
    titleSelectors: ['input[name="name"]'],
    shortDescSelectors: ['input[name="subtitle"]'],
    fullDescSelectors: ['div[aria-label*="Description"]', 'textarea[name="description"]'],
    releaseNotesSelectors: ['div[aria-label*="What\'s New"]', 'textarea[name="whatsNew"]'],
    keywordsSelectors: ['input[name="keywords"]'],
    icpSelectors: ['input[name*="icp"]'],
    privacyUrlSelectors: ['input[name="privacyPolicyUrl"]'],
    binaryInputSelectors: [],
    screenshotInputSelectors: ['input[type="file"][accept*="image/png"]'],
  },
  google_play: {
    portalUrl: 'https://play.google.com/console',
    loginPatterns: ['accounts.google.com'],
    titleSelectors: ['input[aria-label*="App name"]', 'input[aria-label*="应用名称"]'],
    shortDescSelectors: ['input[aria-label*="Short description"]', 'input[aria-label*="简短描述"]'],
    fullDescSelectors: ['textarea[aria-label*="Full description"]', 'textarea[aria-label*="完整描述"]'],
    releaseNotesSelectors: ['textarea[aria-label*="Release notes"]'],
    keywordsSelectors: [],
    icpSelectors: [],
    privacyUrlSelectors: ['input[aria-label*="Privacy policy"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".aab"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]'],
  },
  huawei: {
    portalUrl: 'https://developer.huawei.com/consumer/cn/service/josp/agc/index.html',
    loginPatterns: ['id1.cloud.huawei.com', 'uniportal'],
    titleSelectors: ['input[placeholder*="应用名称"]'],
    shortDescSelectors: ['input[placeholder*="简短介绍"]', 'textarea[placeholder*="简短介绍"]'],
    fullDescSelectors: ['textarea[placeholder*="详细介绍"]'],
    releaseNotesSelectors: ['textarea[placeholder*="新功能"]'],
    keywordsSelectors: ['input[placeholder*="搜索关键词"]'],
    icpSelectors: ['input[placeholder*="备案"]'],
    privacyUrlSelectors: ['input[placeholder*="隐私声明"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"],input[type="file"][accept*=".app"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]'],
  },
  xiaomi: {
    portalUrl: 'https://dev.mi.com/console/appservice/',
    loginPatterns: ['account.xiaomi.com'],
    titleSelectors: ['input[placeholder*="应用名称"]'],
    shortDescSelectors: ['input[placeholder*="一句话简介"]'],
    fullDescSelectors: ['textarea[placeholder*="应用介绍"]'],
    releaseNotesSelectors: ['textarea[placeholder*="新版特性"]'],
    keywordsSelectors: ['input[placeholder*="关键词"]'],
    icpSelectors: ['input[placeholder*="ICP备案"]'],
    privacyUrlSelectors: ['input[placeholder*="隐私政策"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]'],
  },
  oppo: {
    portalUrl: 'https://open.oppomobile.com/',
    loginPatterns: ['id.heytap.com', 'login'],
    titleSelectors: ['input[placeholder*="应用名称"]'],
    shortDescSelectors: ['input[placeholder*="一句话简介"]'],
    fullDescSelectors: ['textarea[placeholder*="软件介绍"]'],
    releaseNotesSelectors: ['textarea[placeholder*="更新说明"]'],
    keywordsSelectors: ['input[placeholder*="搜索词"]'],
    icpSelectors: ['input[placeholder*="备案号"]'],
    privacyUrlSelectors: ['input[placeholder*="隐私政策网址"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]'],
  },
  vivo: {
    portalUrl: 'https://dev.vivo.com.cn/',
    loginPatterns: ['passport.vivo.com.cn'],
    titleSelectors: ['input[placeholder*="应用名称"]'],
    shortDescSelectors: ['input[placeholder*="一句话简介"]'],
    fullDescSelectors: ['textarea[placeholder*="应用简介"]'],
    releaseNotesSelectors: ['textarea[placeholder*="更新说明"]'],
    keywordsSelectors: ['input[placeholder*="关键词"]'],
    icpSelectors: ['input[placeholder*="备案"]'],
    privacyUrlSelectors: ['input[placeholder*="隐私权政策"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]'],
  },
  honor: {
    portalUrl: 'https://developer.honor.com/cn/',
    loginPatterns: ['hihonor.com', 'login'],
    titleSelectors: ['input[placeholder*="应用名称"]'],
    shortDescSelectors: ['input[placeholder*="一句话简介"]'],
    fullDescSelectors: ['textarea[placeholder*="应用介绍"]'],
    releaseNotesSelectors: ['textarea[placeholder*="版本更新说明"]'],
    keywordsSelectors: ['input[placeholder*="标签"]'],
    icpSelectors: ['input[placeholder*="备案"]'],
    privacyUrlSelectors: ['input[placeholder*="隐私声明链接"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]'],
  },
}

export function buildStoreBrowserPlaybook(params: {
  storeId: StoreId
  consoleUrlOverride?: string
  app: AppRecord
  qualifications: AppQualifications
  release: ReleaseRecord
  binary: ReleaseBinary | null
  binaryBlob: MediaBlob | null
  listing: StoreListing | null
  visuals: StoreVisual[]
  getBlob: (id: string | null | undefined) => MediaBlob | null
  stagedExportDir: string
}): StoreBrowserPlaybook {
  const spec = STORE_SPECS[params.storeId]
  const preset = PORTAL_PRESETS[params.storeId]
  const portalUrl = params.consoleUrlOverride?.trim() || preset.portalUrl
  const listing = params.listing

  const fields: BrowserFieldStep[] = []
  if (listing?.appTitle) {
    fields.push({
      field: 'appTitle',
      label: '应用名称',
      selectors: preset.titleSelectors,
      value: listing.appTitle,
    })
  }
  if (listing?.subtitleOrShortDesc) {
    fields.push({
      field: 'subtitleOrShortDesc',
      label: spec.subtitleLabel,
      selectors: preset.shortDescSelectors,
      value: listing.subtitleOrShortDesc,
    })
  }
  if (listing?.fullDescription) {
    fields.push({
      field: 'fullDescription',
      label: '完整应用描述',
      selectors: preset.fullDescSelectors,
      value: listing.fullDescription,
    })
  }
  if (listing?.releaseNotes) {
    fields.push({
      field: 'releaseNotes',
      label: '版本更新说明',
      selectors: preset.releaseNotesSelectors,
      value: listing.releaseNotes,
    })
  }
  if (spec.keywordsRule.supported && listing?.keywords && preset.keywordsSelectors.length > 0) {
    fields.push({
      field: 'keywords',
      label: '搜索关键词',
      selectors: preset.keywordsSelectors,
      value: listing.keywords,
    })
  }
  if (spec.requiresIcpFiling && params.qualifications.icpFilingNo && preset.icpSelectors.length > 0) {
    fields.push({
      field: 'icpFilingNo',
      label: 'App ICP 备案号',
      selectors: preset.icpSelectors,
      value: params.qualifications.icpFilingNo,
    })
  }
  if (params.qualifications.privacyPolicyUrl && preset.privacyUrlSelectors.length > 0) {
    fields.push({
      field: 'privacyPolicyUrl',
      label: '隐私政策 URL',
      selectors: preset.privacyUrlSelectors,
      value: params.qualifications.privacyPolicyUrl,
    })
  }

  const uploads: BrowserUploadStep[] = []
  if (
    params.binaryBlob &&
    existsSync(params.binaryBlob.filePath) &&
    preset.binaryInputSelectors.length > 0
  ) {
    uploads.push({
      kind: 'binary',
      label: '安装包文件',
      selectors: preset.binaryInputSelectors,
      filePaths: [params.binaryBlob.filePath],
    })
  }

  const targetSlot = params.storeId === 'app_store' ? 'iphone_69' : 'phone_1080x1920'
  const shotPaths = params.visuals
    .filter((v) => v.slotKind === targetSlot)
    .sort((a, b) => a.slideOrder - b.slideOrder)
    .map((v) => params.getBlob(v.blobId)?.filePath)
    .filter((p): p is string => Boolean(p && existsSync(p)))

  if (shotPaths.length > 0 && preset.screenshotInputSelectors.length > 0) {
    uploads.push({
      kind: 'screenshots',
      label: '宣传截图集合',
      selectors: preset.screenshotInputSelectors,
      filePaths: shotPaths,
    })
  }

  return {
    storeId: params.storeId,
    storeName: spec.name,
    portalUrl,
    loginUrlPatterns: preset.loginPatterns,
    fields,
    uploads,
    submitGuardNotice:
      '安全红线：自动填报在完成所有文本与图片挂载后必须立即暂停，严禁自动点击「提交审核 / 发布上线」按钮，须交由开发者人工核验点击。',
  }
}

interface BrowserUseDriverLike {
  navigate?: (url: string) => Promise<{ url?: string }>
  currentUrl?: () => Promise<string>
  fill?: (selector: string, value: string) => Promise<boolean>
  uploadFiles?: (selector: string, paths: string[]) => Promise<boolean>
}

/**
 * Execute M3 Browser Semi-Auto Workflow:
 * 1. Persists `browser-playbook.json` + standalone `autofill-playwright.mjs` into the staged store export directory.
 * 2. If DSH `ctx.get('browserUse')` exposes a programmatic session/driver, drives navigation, login-gate check,
 *    form filling, and screenshot attachment, halting strictly prior to submission.
 * 3. Produces a structured `agentRelayPrompt` so DSH chat/browser subagents can also execute the exact playbook.
 */
export async function executeBrowserSemiAutoFlow(params: {
  ctx: CordisLikeContext | null | undefined
  playbook: StoreBrowserPlaybook
  stagedExportDir: string
}): Promise<BrowserAutomationResult> {
  mkdirSync(params.stagedExportDir, { recursive: true })
  const playbookPath = join(params.stagedExportDir, 'browser-playbook.json')
  const playwrightScriptPath = join(params.stagedExportDir, 'autofill-playwright.mjs')

  writeFileSync(playbookPath, JSON.stringify(params.playbook, null, 2), 'utf8')
  writeFileSync(playwrightScriptPath, generatePlaywrightScript(params.playbook), 'utf8')

  const agentRelayPrompt = buildAgentBrowserRelayInstruction(params.playbook, params.stagedExportDir)

  const rawBrowserSvc = params.ctx?.get('browserUse') as
    | (BrowserUseDriverLike & { activeDriver?: () => BrowserUseDriverLike | undefined })
    | undefined
  const driver: BrowserUseDriverLike | undefined =
    typeof rawBrowserSvc?.activeDriver === 'function'
      ? rawBrowserSvc.activeDriver()
      : rawBrowserSvc

  if (driver && typeof driver.navigate === 'function') {
    const nav = await driver.navigate(params.playbook.portalUrl)
    const landedUrl = nav?.url || (await driver.currentUrl?.()) || params.playbook.portalUrl
    const hitLoginGate = params.playbook.loginUrlPatterns.some((pat) =>
      landedUrl.toLowerCase().includes(pat.toLowerCase()),
    )

    if (hitLoginGate) {
      return {
        status: 'awaiting_login',
        portalUrl: params.playbook.portalUrl,
        playbookPath,
        playwrightScriptPath,
        filledFieldsCount: 0,
        uploadedFilesCount: 0,
        agentRelayPrompt,
        message: `已在浏览器打开 ${params.playbook.storeName} 后台 (${landedUrl})，检测到需要扫码/登录开发者账号。请完成登录后再次点击「网页半自动填表」继续自动填充。`,
      }
    }

    let filledFieldsCount = 0
    if (typeof driver.fill === 'function') {
      for (const field of params.playbook.fields) {
        for (const sel of field.selectors) {
          try {
            const ok = await driver.fill(sel, field.value)
            if (ok) {
              filledFieldsCount++
              break
            }
          } catch {
            // Try fallback selector
          }
        }
      }
    }

    let uploadedFilesCount = 0
    if (typeof driver.uploadFiles === 'function') {
      for (const up of params.playbook.uploads) {
        for (const sel of up.selectors) {
          try {
            const ok = await driver.uploadFiles(sel, up.filePaths)
            if (ok) {
              uploadedFilesCount += up.filePaths.length
              break
            }
          } catch {
            // Try next selector
          }
        }
      }
    }

    return {
      status: 'filled_awaiting_human_submit',
      portalUrl: params.playbook.portalUrl,
      playbookPath,
      playwrightScriptPath,
      filledFieldsCount,
      uploadedFilesCount,
      agentRelayPrompt,
      message: `${params.playbook.storeName} 网页后台已半自动填入 ${filledFieldsCount} 项文案、挂载 ${uploadedFilesCount} 个文件，并已按安全门禁停在「提交审核」按钮之前，请人工核对无误后点击提交。`,
    }
  }

  return {
    status: 'playbook_staged',
    portalUrl: params.playbook.portalUrl,
    playbookPath,
    playwrightScriptPath,
    filledFieldsCount: 0,
    uploadedFilesCount: 0,
    agentRelayPrompt,
    message: `已生成 ${params.playbook.storeName} 网页半自动填表剧本 (${playbookPath}) 与独立可执行脚本 (${playwrightScriptPath})；也可在 DSH 对话中调用 launch_browser_assist 驱动浏览器代理自动填表。`,
  }
}

function buildAgentBrowserRelayInstruction(
  playbook: StoreBrowserPlaybook,
  stagedDir: string,
): string {
  const lines: string[] = [
    `请使用浏览器工具打开「${playbook.storeName}」开发者后台：${playbook.portalUrl}`,
    `1. 若当前页面跳转至登录页（包含 ${playbook.loginUrlPatterns.join(' / ')}），请先暂停并提醒用户完成扫码/账号登录，切勿自行输入密码。`,
    `2. 登录进入对应应用版本编辑页后，按以下已校验数据逐项填入表单：`,
  ]
  for (const f of playbook.fields) {
    lines.push(
      `   - 【${f.label}】（候选选择器: ${f.selectors.join(', ')}）：\n     ${JSON.stringify(f.value)}`,
    )
  }
  for (const u of playbook.uploads) {
    lines.push(
      `   - 【上传 ${u.label}】：${u.filePaths.join(', ')}`,
    )
  }
  lines.push(`3. 备用标准导出物料目录：${stagedDir}`)
  lines.push(`4. ${playbook.submitGuardNotice}`)
  return lines.join('\n')
}

function generatePlaywrightScript(playbook: StoreBrowserPlaybook): string {
  return `#!/usr/bin/env node
// Auto-generated by AppKernia Launch (M3 Browser Semi-Auto Engine)
// Usage: npx playwright install chromium && node autofill-playwright.mjs
import { chromium } from 'playwright';

const PLAYBOOK = ${JSON.stringify(playbook, null, 2)};

async function main() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1440, height: 920 } });
  const page = await context.newPage();
  console.log('[AppKernia Launch] 正在打开 ' + PLAYBOOK.storeName + ' 后台:', PLAYBOOK.portalUrl);
  await page.goto(PLAYBOOK.portalUrl, { waitUntil: 'domcontentloaded' });

  console.log('[AppKernia Launch] 请在打开的浏览器窗口中登录开发者后台并进入应用版本编辑页面...');
  console.log('[AppKernia Launch] 准备好后，在终端按回车键开始自动填表与传图！');
  await new Promise((resolve) => process.stdin.once('data', resolve));

  for (const field of PLAYBOOK.fields) {
    let filled = false;
    for (const selector of field.selectors) {
      const loc = page.locator(selector).first();
      if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
        await loc.fill(field.value);
        console.log('  ✓ 已填入:', field.label);
        filled = true;
        break;
      }
    }
    if (!filled) {
      console.log('  △ 未匹配到输入框，请手动粘贴:', field.label);
    }
  }

  for (const up of PLAYBOOK.uploads) {
    for (const selector of up.selectors) {
      const loc = page.locator(selector).first();
      if ((await loc.count()) > 0) {
        await loc.setInputFiles(up.filePaths);
        console.log('  ✓ 已挂载文件:', up.label, '(' + up.filePaths.length + ' 个)');
        break;
      }
    }
  }

  console.log('\\n[AppKernia Launch] ' + PLAYBOOK.submitGuardNotice);
  console.log('[AppKernia Launch] 浏览器保持打开状态供您人工核对与点击提交。');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
`
}
