import { existsSync, readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import type { RemoteReviewStatus } from '../../shared/types.js'
import type { StoreApiContext, StoreApiExecutionOutcome } from './api-global.js'
import { hmacSha256Hex, parseCredentialJson, sha256Hex } from './crypto-jobs.js'

// ============================================================================
// 1. 华为 AppGallery Connect Publishing API v2 (`huawei`)
// ============================================================================

export interface HuaweiAgcCredential {
  clientId: string
  clientSecret: string
  appId?: string
  baseUrl?: string
}

export async function executeHuaweiAgcApi(
  ctx: StoreApiContext,
): Promise<StoreApiExecutionOutcome> {
  const cred = parseCredentialJson<HuaweiAgcCredential>(
    ctx.credentialSecret,
    ['clientId', 'clientSecret'],
    '华为 AppGallery Connect',
  )
  const fetchFn = ctx.fetchImpl ?? fetch
  const baseUrl = (cred.baseUrl || 'https://connect-api.cloud.huawei.com/api').replace(/\/+$/, '')
  const appId = (ctx.remoteAppId || cred.appId || '').trim()
  if (!appId) {
    throw new Error('华为 AGC 需要提供应用 App ID（可在工作台商店配置或凭据 JSON 的 appId 字段填写）')
  }

  const steps: string[] = []
  const recordStep = (s: string) => {
    steps.push(s)
    ctx.progress.step(s)
  }

  // 1. OAuth2 Token
  recordStep('获取华为 AppGallery Connect OAuth2 Bearer Token')
  const tokenRes = await fetchFn(`${baseUrl}/oauth2/v1/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: cred.clientId.trim(),
      client_secret: cred.clientSecret.trim(),
    }),
    signal: ctx.signal,
  })
  const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>
  if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
    throw new Error(`华为 AGC OAuth2 鉴权失败 (${tokenRes.status}): ${String(tokenData.ret ?? resStatus(tokenRes))}`)
  }
  const headers = {
    client_id: cred.clientId.trim(),
    authorization: `Bearer ${tokenData.access_token}`,
    'content-type': 'application/json',
  }

  // 2. Sync status
  if (ctx.action === 'sync_status') {
    recordStep(`查询华为 AGC 应用线上审核状态 (appId=${appId})`)
    const infoRes = await fetchFn(
      `${baseUrl}/publish/v2/app-info?appId=${encodeURIComponent(appId)}`,
      { headers, signal: ctx.signal },
    )
    const infoJson = (await infoRes.json().catch(() => ({}))) as any
    if (!infoRes.ok) {
      throw new Error(`查询华为应用信息失败 (${infoRes.status})`)
    }
    const releaseState = Number(infoJson?.appInfo?.releaseState ?? -1)
    // Huawei releaseState: 0=已上架, 1=上架审核不通过, 3=正在审核, 6=草稿/待提交
    const mapped: RemoteReviewStatus =
      releaseState === 0
        ? 'live'
        : releaseState === 1
          ? 'rejected'
          : releaseState === 3
            ? 'in_review'
            : 'draft_uploaded'
    return {
      remoteStatus: mapped,
      remoteSubmissionId: appId,
      message: `已同步华为 AGC 状态 (releaseState=${releaseState})`,
      steps,
    }
  }

  // 3. Update localized listing info
  const listing = ctx.listings.find((l) => l.locale.startsWith('zh')) ?? ctx.listings[0]
  if (listing) {
    recordStep(`更新华为 AGC 多语言商品文案 (${listing.locale})`)
    const langRes = await fetchFn(
      `${baseUrl}/publish/v2/app-language-info?appId=${encodeURIComponent(appId)}`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          lang: listing.locale === 'zh-CN' ? 'zh-CN' : listing.locale,
          appName: listing.appTitle,
          briefInfo: listing.subtitleOrShortDesc,
          appDesc: listing.fullDescription,
          newFeatures: listing.releaseNotes,
        }),
        signal: ctx.signal,
      },
    )
    if (!langRes.ok) {
      throw new Error(`更新华为 AGC 文案失败 (${langRes.status})`)
    }
  }

  // 4. Upload package (.app / .apk / .aab) via OBS URL v2
  if (ctx.binary && ctx.binaryBlob && existsSync(ctx.binaryBlob.filePath)) {
    const fileBytes = readFileSync(ctx.binaryBlob.filePath)
    const suffix = extname(ctx.binaryBlob.filePath).replace(/^\./, '') || 'apk'
    recordStep(`申请华为 AGC OBS 上传凭证 (${suffix}, ${(fileBytes.length / 1024 / 1024).toFixed(2)} MB)`)
    const urlRes = await fetchFn(
      `${baseUrl}/publish/v2/upload-url/for-obs?appId=${encodeURIComponent(appId)}&fileName=${encodeURIComponent(basename(ctx.binaryBlob.filePath))}&contentLength=${fileBytes.length}&sha256=${sha256Hex(fileBytes)}`,
      { headers, signal: ctx.signal },
    )
    const urlJson = (await urlRes.json().catch(() => ({}))) as any
    const uploadUrl = urlJson?.urlInfo?.url
    if (uploadUrl) {
      recordStep('上传安装包字节流至华为云 OBS')
      const obsHeaders: Record<string, string> = {
        'content-type': 'application/octet-stream',
        ...(urlJson?.urlInfo?.headers ?? {}),
      }
      const putRes = await fetchFn(uploadUrl, {
        method: 'PUT',
        headers: obsHeaders,
        body: new Uint8Array(fileBytes),
        signal: ctx.signal,
      })
      if (!putRes.ok) throw new Error(`上传华为 OBS 失败 (${putRes.status})`)

      recordStep('绑定华为 AGC 安装包文件记录')
      await fetchFn(`${baseUrl}/publish/v2/app-file-info?appId=${encodeURIComponent(appId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          fileType: 5,
          files: [
            {
              fileName: basename(ctx.binaryBlob.filePath),
              fileDestUrl: urlJson?.urlInfo?.objectId || uploadUrl,
            },
          ],
        }),
        signal: ctx.signal,
      })
    }
  }

  if (ctx.action === 'upload_draft') {
    return {
      remoteStatus: 'draft_uploaded',
      remoteSubmissionId: appId,
      message: `华为 AppGallery Connect 草稿与包体已上传完成 (appId=${appId})`,
      steps,
    }
  }

  // 5. Submit for review (supports timed release & phased release)
  recordStep('提交华为 AppGallery Connect 正式上架审核')
  const query = new URLSearchParams({ appId })
  if (ctx.rolloutStrategy.mode === 'scheduled' && ctx.rolloutStrategy.scheduledAt) {
    query.set('releaseTime', ctx.rolloutStrategy.scheduledAt)
  }
  if ((ctx.rolloutStrategy.rolloutPercent ?? 100) < 100) {
    query.set('releaseType', '3') // 3 = 分阶段发布
  }
  const subRes = await fetchFn(`${baseUrl}/publish/v2/app-submit?${query.toString()}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      remark:
        listing?.reviewNotes ||
        ctx.release.complianceSummary?.reviewerNotesDraft ||
        `ICP备案: ${ctx.qualifications.icpFilingNo}`,
    }),
    signal: ctx.signal,
  })
  if (!subRes.ok) {
    throw new Error(`华为 AGC 提审失败 (${subRes.status})`)
  }

  return {
    remoteStatus: 'in_review',
    remoteSubmissionId: appId,
    message: `已提交华为 AppGallery Connect 审核队列 (appId=${appId})`,
    steps,
  }
}

// ============================================================================
// 2. 荣耀应用市场开放平台 Publishing API (`honor`)
// ============================================================================

export interface HonorStoreCredential {
  clientId: string
  clientSecret: string
  appId?: string
  tokenUrl?: string
  apiBaseUrl?: string
}

export async function executeHonorStoreApi(
  ctx: StoreApiContext,
): Promise<StoreApiExecutionOutcome> {
  const cred = parseCredentialJson<HonorStoreCredential>(
    ctx.credentialSecret,
    ['clientId', 'clientSecret'],
    '荣耀开放平台',
  )
  const fetchFn = ctx.fetchImpl ?? fetch
  const tokenUrl =
    cred.tokenUrl ||
    'https://iam.developer.honor.com/auth/realms/developer/protocol/openid-connect/token'
  const apiBase = (cred.apiBaseUrl || 'https://connect-api.cloud.honor.com/api/publish/v1').replace(
    /\/+$/,
    '',
  )
  const appId = (ctx.remoteAppId || cred.appId || '').trim()
  if (!appId) {
    throw new Error('荣耀应用市场 API 需要提供 appId')
  }

  const steps: string[] = []
  const recordStep = (s: string) => {
    steps.push(s)
    ctx.progress.step(s)
  }

  recordStep('获取荣耀开发者平台 OpenID Connect 访问令牌')
  const tokRes = await fetchFn(tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: cred.clientId.trim(),
      client_secret: cred.clientSecret.trim(),
    }).toString(),
    signal: ctx.signal,
  })
  const tokJson = (await tokRes.json().catch(() => ({}))) as Record<string, unknown>
  if (!tokRes.ok || typeof tokJson.access_token !== 'string') {
    throw new Error(`荣耀开放平台鉴权失败 (${tokRes.status})`)
  }

  const headers = {
    authorization: `Bearer ${tokJson.access_token}`,
    'content-type': 'application/json',
  }

  if (ctx.action === 'sync_status') {
    recordStep(`查询荣耀应用市场审核状态 (appId=${appId})`)
    const r = await fetchFn(`${apiBase}/app-info?appId=${encodeURIComponent(appId)}`, {
      headers,
      signal: ctx.signal,
    })
    const j = (await r.json().catch(() => ({}))) as any
    if (!r.ok) throw new Error(`查询荣耀应用状态失败 (${r.status})`)
    const st = Number(j?.data?.releaseState ?? -1)
    const mapped: RemoteReviewStatus =
      st === 0 ? 'live' : st === 2 ? 'rejected' : st === 1 ? 'in_review' : 'draft_uploaded'
    return {
      remoteStatus: mapped,
      remoteSubmissionId: appId,
      message: `已同步荣耀应用市场状态 (state=${st})`,
      steps,
    }
  }

  const listing = ctx.listings.find((l) => l.locale.startsWith('zh')) ?? ctx.listings[0]
  if (listing) {
    recordStep('同步荣耀应用市场多语言文本与备案信息')
    const upRes = await fetchFn(`${apiBase}/app-language-info?appId=${encodeURIComponent(appId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        language: 'zh-CN',
        appName: listing.appTitle,
        intro: listing.subtitleOrShortDesc,
        description: listing.fullDescription,
        newFeature: listing.releaseNotes,
        icpNumber: ctx.qualifications.icpFilingNo,
        privacyPolicyUrl: ctx.qualifications.privacyPolicyUrl,
      }),
      signal: ctx.signal,
    })
    if (!upRes.ok) throw new Error(`更新荣耀应用市场文案失败 (${upRes.status})`)
  }

  if (ctx.action === 'upload_draft') {
    return {
      remoteStatus: 'draft_uploaded',
      remoteSubmissionId: appId,
      message: `荣耀应用市场草稿信息已同步 (appId=${appId})`,
      steps,
    }
  }

  recordStep('提交荣耀应用市场版本审核')
  const subRes = await fetchFn(`${apiBase}/app-submit?appId=${encodeURIComponent(appId)}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      releaseType: ctx.rolloutStrategy.mode === 'scheduled' ? 2 : 1,
      releaseTime: ctx.rolloutStrategy.scheduledAt || undefined,
    }),
    signal: ctx.signal,
  })
  if (!subRes.ok) throw new Error(`提交荣耀审核失败 (${subRes.status})`)

  return {
    remoteStatus: 'in_review',
    remoteSubmissionId: appId,
    message: `已提交荣耀应用市场审核队列 (appId=${appId})`,
    steps,
  }
}

// ============================================================================
// 3. 小米应用商店开放平台自动发布 API (`xiaomi`)
// ============================================================================

export interface XiaomiStoreCredential {
  userName: string
  secret: string
  apiBaseUrl?: string
}

export async function executeXiaomiStoreApi(
  ctx: StoreApiContext,
): Promise<StoreApiExecutionOutcome> {
  const cred = parseCredentialJson<XiaomiStoreCredential>(
    ctx.credentialSecret,
    ['userName', 'secret'],
    '小米开放平台',
  )
  const fetchFn = ctx.fetchImpl ?? fetch
  const apiBase = (cred.apiBaseUrl || 'https://api.developer.xiaomi.com/devupload').replace(
    /\/+$/,
    '',
  )
  const packageName = (
    ctx.remoteAppId ||
    ctx.binary?.packageIdentifier ||
    ctx.app.primaryPackageName
  ).trim()
  if (!packageName) throw new Error('小米应用商店 API 需要 Android packageName')

  const steps: string[] = []
  const recordStep = (s: string) => {
    steps.push(s)
    ctx.progress.step(s)
  }

  if (ctx.action === 'sync_status') {
    recordStep(`查询小米开放平台包体审核状态 (${packageName})`)
    const reqJson = JSON.stringify({ userName: cred.userName.trim(), packageName })
    const sig = hmacSha256Hex(cred.secret.trim(), reqJson)
    const res = await fetchFn(`${apiBase}/dev/query`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ RequestData: reqJson, SIG: sig }).toString(),
      signal: ctx.signal,
    })
    const data = (await res.json().catch(() => ({}))) as any
    if (!res.ok || (data.result !== undefined && data.result !== 0)) {
      throw new Error(`小米状态查询失败: ${String(data.message ?? res.statusText)}`)
    }
    const status = data?.packageInfo?.status
    const mapped: RemoteReviewStatus =
      status === 'ONLINE'
        ? 'live'
        : status === 'REJECTED'
          ? 'rejected'
          : status === 'REVIEWING'
            ? 'in_review'
            : 'draft_uploaded'
    return {
      remoteStatus: mapped,
      remoteSubmissionId: packageName,
      message: `已同步小米应用商店状态 (${status ?? 'UNKNOWN'})`,
      steps,
    }
  }

  const listing = ctx.listings.find((l) => l.locale.startsWith('zh')) ?? ctx.listings[0]
  const synchroType =
    ctx.action === 'upload_draft'
      ? -1
      : ctx.rolloutStrategy.mode === 'scheduled'
        ? 2
        : ctx.rolloutStrategy.mode === 'manual'
          ? 1
          : 0

  const appInfo = {
    appName: listing?.appTitle ?? ctx.app.name,
    packageName,
    brief: listing?.subtitleOrShortDesc ?? '',
    desc: listing?.fullDescription ?? '',
    updateDesc: listing?.releaseNotes ?? '',
    keyWords: listing?.keywords ?? '',
    privacyUrl: ctx.qualifications.privacyPolicyUrl,
    icpNumber: ctx.qualifications.icpFilingNo,
    testAccount: ctx.qualifications.testAccount
      ? { account: ctx.qualifications.testAccount, password: ctx.testPasswordPlaintext ?? '' }
      : undefined,
  }
  const requestData = JSON.stringify({
    userName: cred.userName.trim(),
    synchroType,
    appInfo,
  })
  const sig = hmacSha256Hex(cred.secret.trim(), requestData)

  const form = new FormData()
  form.set('RequestData', requestData)
  form.set('SIG', sig)
  if (ctx.binaryBlob && existsSync(ctx.binaryBlob.filePath)) {
    const apkBytes = readFileSync(ctx.binaryBlob.filePath)
    form.set(
      'apk',
      new Blob([new Uint8Array(apkBytes)], { type: 'application/vnd.android.package-archive' }),
      basename(ctx.binaryBlob.filePath),
    )
  }

  recordStep(`向小米开放平台推送包体与版本元数据 (${packageName})`)
  const pushRes = await fetchFn(`${apiBase}/dev/push`, {
    method: 'POST',
    body: form,
    signal: ctx.signal,
  })
  const pushJson = (await pushRes.json().catch(() => ({}))) as any
  if (!pushRes.ok || (pushJson.result !== undefined && pushJson.result !== 0)) {
    throw new Error(`小米开放平台推送失败: ${String(pushJson.message ?? pushRes.statusText)}`)
  }

  return {
    remoteStatus: ctx.action === 'upload_draft' ? 'draft_uploaded' : 'in_review',
    remoteSubmissionId: String(pushJson.taskId ?? packageName),
    message:
      ctx.action === 'upload_draft'
        ? '已同步草稿至小米开放平台'
        : '已正式提交小米应用商店审核队列',
    steps,
  }
}

// ============================================================================
// 4. OPPO 开放平台软件商店发布 API (`oppo`)
// ============================================================================

export interface OppoStoreCredential {
  clientId: string
  clientSecret: string
  apiBaseUrl?: string
}

export async function executeOppoStoreApi(
  ctx: StoreApiContext,
): Promise<StoreApiExecutionOutcome> {
  const cred = parseCredentialJson<OppoStoreCredential>(
    ctx.credentialSecret,
    ['clientId', 'clientSecret'],
    'OPPO 开放平台',
  )
  const fetchFn = ctx.fetchImpl ?? fetch
  const apiBase = (cred.apiBaseUrl || 'https://oop-openapi-cn.heytapmobi.com').replace(/\/+$/, '')
  const pkgName = (
    ctx.remoteAppId ||
    ctx.binary?.packageIdentifier ||
    ctx.app.primaryPackageName
  ).trim()
  if (!pkgName) throw new Error('OPPO 开放平台 API 需要 Android 包名')

  const steps: string[] = []
  const recordStep = (s: string) => {
    steps.push(s)
    ctx.progress.step(s)
  }

  recordStep('获取 OPPO 开放平台 Access Token')
  const tokRes = await fetchFn(
    `${apiBase}/developer/v1/token?client_id=${encodeURIComponent(cred.clientId.trim())}&client_secret=${encodeURIComponent(cred.clientSecret.trim())}`,
    { signal: ctx.signal },
  )
  const tokJson = (await tokRes.json().catch(() => ({}))) as any
  const accessToken = tokJson?.data?.access_token
  if (!tokRes.ok || typeof accessToken !== 'string') {
    throw new Error(`OPPO 开放平台获取 Token 失败 (${tokRes.status})`)
  }

  function signOppoParams(params: Record<string, string>): URLSearchParams {
    const timestamp = String(Math.floor(Date.now() / 1000))
    const all: Record<string, string> = {
      ...params,
      access_token: accessToken,
      timestamp,
    }
    const sorted = Object.keys(all)
      .sort()
      .map((k) => `${k}=${all[k]}`)
      .join('&')
    const apiSign = hmacSha256Hex(cred.clientSecret.trim(), sorted)
    return new URLSearchParams({ ...all, api_sign: apiSign })
  }

  if (ctx.action === 'sync_status') {
    recordStep(`查询 OPPO 软件商店线上审核状态 (${pkgName})`)
    const qs = signOppoParams({ pkg_name: pkgName })
    const r = await fetchFn(`${apiBase}/resource/v1/app/upd/info?${qs.toString()}`, {
      signal: ctx.signal,
    })
    const j = (await r.json().catch(() => ({}))) as any
    if (!r.ok) throw new Error(`查询 OPPO 状态失败 (${r.status})`)
    const auditState = String(j?.data?.audit_status ?? '')
    const mapped: RemoteReviewStatus =
      auditState === 'PASS'
        ? 'live'
        : auditState === 'REJECT'
          ? 'rejected'
          : auditState === 'AUDITING'
            ? 'in_review'
            : 'draft_uploaded'
    return {
      remoteStatus: mapped,
      remoteSubmissionId: pkgName,
      message: `已同步 OPPO 软件商店审核状态 (${auditState || 'DRAFT'})`,
      steps,
    }
  }

  let apkUrl = ''
  if (ctx.binaryBlob && existsSync(ctx.binaryBlob.filePath)) {
    recordStep('上传 APK 安装包至 OPPO 资源服务器')
    const qs = signOppoParams({ type: 'apk' })
    const form = new FormData()
    form.set(
      'file',
      new Blob([new Uint8Array(readFileSync(ctx.binaryBlob.filePath))]),
      basename(ctx.binaryBlob.filePath),
    )
    const upRes = await fetchFn(`${apiBase}/resource/v1/upload?${qs.toString()}`, {
      method: 'POST',
      body: form,
      signal: ctx.signal,
    })
    const upJson = (await upRes.json().catch(() => ({}))) as any
    if (!upRes.ok) throw new Error(`OPPO 上传 APK 失败 (${upRes.status})`)
    apkUrl = String(upJson?.data?.url ?? '')
  }

  const listing = ctx.listings.find((l) => l.locale.startsWith('zh')) ?? ctx.listings[0]
  const payloadParams: Record<string, string> = {
    pkg_name: pkgName,
    version_code: String(ctx.release.buildNumber),
    app_name: listing?.appTitle ?? ctx.app.name,
    summary: listing?.subtitleOrShortDesc ?? '',
    detail_desc: listing?.fullDescription ?? '',
    update_desc: listing?.releaseNotes ?? '',
    privacy_source_url: ctx.qualifications.privacyPolicyUrl,
    icp_number: ctx.qualifications.icpFilingNo,
    online_type: ctx.rolloutStrategy.mode === 'scheduled' ? '2' : '1',
    ...(apkUrl ? { apk_url: JSON.stringify([{ url: apkUrl, md5: '' }]) } : {}),
  }

  if (ctx.action === 'upload_draft') {
    return {
      remoteStatus: 'draft_uploaded',
      remoteSubmissionId: pkgName,
      message: `已完成 OPPO 软件商店 APK 上传与参数签名准备 (${pkgName})`,
      steps,
    }
  }

  recordStep('提交 OPPO 软件商店版本发布审核')
  const pubQs = signOppoParams(payloadParams)
  const pubRes = await fetchFn(`${apiBase}/resource/v1/app/upd`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: pubQs.toString(),
    signal: ctx.signal,
  })
  if (!pubRes.ok) throw new Error(`OPPO 提审接口返回错误 (${pubRes.status})`)

  return {
    remoteStatus: 'in_review',
    remoteSubmissionId: pkgName,
    message: `已提交 OPPO 软件商店审核队列 (${pkgName})`,
    steps,
  }
}

// ============================================================================
// 5. vivo 开放平台应用商店发布 API (`vivo`)
// ============================================================================

export interface VivoStoreCredential {
  accessKey: string
  accessSecret: string
  apiBaseUrl?: string
}

export async function executeVivoStoreApi(
  ctx: StoreApiContext,
): Promise<StoreApiExecutionOutcome> {
  const cred = parseCredentialJson<VivoStoreCredential>(
    ctx.credentialSecret,
    ['accessKey', 'accessSecret'],
    'vivo 开放平台',
  )
  const fetchFn = ctx.fetchImpl ?? fetch
  const routerUrl = (cred.apiBaseUrl || 'https://developer-api.vivo.com.cn/router/rest').replace(
    /\/+$/,
    '',
  )
  const pkgName = (
    ctx.remoteAppId ||
    ctx.binary?.packageIdentifier ||
    ctx.app.primaryPackageName
  ).trim()
  if (!pkgName) throw new Error('vivo 开放平台 API 需要 Android 包名')

  const steps: string[] = []
  const recordStep = (s: string) => {
    steps.push(s)
    ctx.progress.step(s)
  }

  function buildVivoSignedParams(
    method: string,
    bizParams: Record<string, string>,
  ): URLSearchParams {
    const base: Record<string, string> = {
      method,
      access_key: cred.accessKey.trim(),
      timestamp: String(Date.now()),
      format: 'json',
      v: '1.0',
      sign_method: 'hmac',
      target_app_key: 'developer',
      ...bizParams,
    }
    const sorted = Object.keys(base)
      .sort()
      .map((k) => `${k}=${base[k]}`)
      .join('&')
    const sign = hmacSha256Hex(cred.accessSecret.trim(), sorted)
    return new URLSearchParams({ ...base, sign })
  }

  if (ctx.action === 'sync_status') {
    recordStep(`查询 vivo 应用商店版本审核状态 (${pkgName})`)
    const body = buildVivoSignedParams('app.query.details', { packageName: pkgName })
    const res = await fetchFn(routerUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: ctx.signal,
    })
    const data = (await res.json().catch(() => ({}))) as any
    if (!res.ok || (data.code !== undefined && data.code !== 0)) {
      throw new Error(`vivo 状态查询失败: ${String(data.msg ?? res.statusText)}`)
    }
    const status = Number(data?.data?.status ?? 0)
    // vivo: 1=草稿, 2=审核中, 3=审核驳回, 4=已上架
    const mapped: RemoteReviewStatus =
      status === 4
        ? 'live'
        : status === 3
          ? 'rejected'
          : status === 2
            ? 'in_review'
            : 'draft_uploaded'
    return {
      remoteStatus: mapped,
      remoteSubmissionId: pkgName,
      message: `已同步 vivo 应用商店状态 (code=${status})`,
      steps,
    }
  }

  let apkSerialnumber = ''
  if (ctx.binaryBlob && existsSync(ctx.binaryBlob.filePath)) {
    recordStep('上传 APK 安装包至 vivo 开放平台网关')
    const fileBytes = readFileSync(ctx.binaryBlob.filePath)
    const upParams = buildVivoSignedParams('app.upload.apk.app', {
      packageName: pkgName,
      fileMd5: sha256Hex(fileBytes).slice(0, 32),
    })
    const form = new FormData()
    for (const [k, v] of upParams.entries()) form.set(k, v)
    form.set('file', new Blob([new Uint8Array(fileBytes)]), basename(ctx.binaryBlob.filePath))
    const upRes = await fetchFn(routerUrl, {
      method: 'POST',
      body: form,
      signal: ctx.signal,
    })
    const upData = (await upRes.json().catch(() => ({}))) as any
    if (!upRes.ok || (upData.code !== undefined && upData.code !== 0)) {
      throw new Error(`vivo 上传 APK 失败: ${String(upData.msg ?? upRes.statusText)}`)
    }
    apkSerialnumber = String(upData?.data?.serialnumber ?? '')
  }

  if (ctx.action === 'upload_draft') {
    return {
      remoteStatus: 'draft_uploaded',
      remoteSubmissionId: apkSerialnumber || pkgName,
      message: `已完成 vivo 应用商店包体上传 (serial=${apkSerialnumber || 'staged'})`,
      steps,
    }
  }

  const listing = ctx.listings.find((l) => l.locale.startsWith('zh')) ?? ctx.listings[0]
  recordStep('同步 vivo 商品文案并正式提交审核')
  const submitParams = buildVivoSignedParams('app.sync.update.app', {
    packageName: pkgName,
    versionCode: String(ctx.release.buildNumber),
    ...(apkSerialnumber ? { apk: apkSerialnumber } : {}),
    onlineType: ctx.rolloutStrategy.mode === 'scheduled' ? '2' : '1',
    ...(ctx.rolloutStrategy.scheduledAt ? { scheOnlineTime: ctx.rolloutStrategy.scheduledAt } : {}),
    simpleDesc: listing?.subtitleOrShortDesc ?? '',
    detailDesc: listing?.fullDescription ?? '',
    updateDesc: listing?.releaseNotes ?? '',
    privacyUrl: ctx.qualifications.privacyPolicyUrl,
    icpNumber: ctx.qualifications.icpFilingNo,
  })
  const subRes = await fetchFn(routerUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: submitParams.toString(),
    signal: ctx.signal,
  })
  const subData = (await subRes.json().catch(() => ({}))) as any
  if (!subRes.ok || (subData.code !== undefined && subData.code !== 0)) {
    throw new Error(`vivo 提审失败: ${String(subData.msg ?? subRes.statusText)}`)
  }

  return {
    remoteStatus: 'in_review',
    remoteSubmissionId: apkSerialnumber || pkgName,
    message: `已提交 vivo 应用商店审核队列 (${pkgName})`,
    steps,
  }
}

function resStatus(r: Response): string {
  return r.statusText || String(r.status)
}
