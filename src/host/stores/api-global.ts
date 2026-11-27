import { execFile } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { promisify } from 'node:util'
import type {
  AppQualifications,
  AppRecord,
  MediaBlob,
  ReleaseBinary,
  ReleaseRecord,
  RemoteReviewStatus,
  RolloutStrategy,
  StoreListing,
  StoreVisual,
} from '../../shared/types.js'
import {
  md5Hex,
  parseCredentialJson,
  signEs256Jwt,
  signRs256Jwt,
  type FetchLike,
  type ProgressReporter,
} from './crypto-jobs.js'

const execFileAsync = promisify(execFile)

export interface StoreApiContext {
  app: AppRecord
  qualifications: AppQualifications
  testPasswordPlaintext: string | null
  release: ReleaseRecord
  binary: ReleaseBinary | null
  binaryBlob: MediaBlob | null
  listings: StoreListing[]
  visuals: StoreVisual[]
  getBlob: (id: string | null | undefined) => MediaBlob | null
  rolloutStrategy: RolloutStrategy
  action: 'upload_draft' | 'submit_review' | 'rollout_production' | 'sync_status'
  remoteAppId?: string
  credentialSecret: string
  fetchImpl?: FetchLike
  runAltool?: boolean
  progress: ProgressReporter
  signal: AbortSignal
}

export interface StoreApiExecutionOutcome {
  remoteStatus: RemoteReviewStatus
  remoteSubmissionId: string
  message: string
  steps: string[]
}

// ============================================================================
// 1. Apple App Store Connect API v1 Adapter
// ============================================================================

export interface AppStoreCredential {
  issuerId: string
  keyId: string
  privateKey: string
  appAppleId?: string
  baseUrl?: string
}

function mapAscLocale(locale: string): string {
  const norm = locale.trim()
  if (norm === 'zh-CN') return 'zh-Hans'
  if (norm === 'zh-TW') return 'zh-Hant'
  return norm
}

function mapAscStateToStatus(state: string): RemoteReviewStatus {
  switch (state) {
    case 'READY_FOR_SALE':
    case 'PROCESSING_FOR_APP_STORE':
      return 'live'
    case 'PENDING_DEVELOPER_RELEASE':
    case 'PENDING_APPLE_RELEASE':
      return 'approved'
    case 'WAITING_FOR_REVIEW':
    case 'IN_REVIEW':
      return 'in_review'
    case 'REJECTED':
    case 'METADATA_REJECTED':
    case 'DEVELOPER_REJECTED':
      return 'rejected'
    case 'PREPARE_FOR_SUBMISSION':
    default:
      return 'draft_uploaded'
  }
}

export async function executeAppStoreConnectApi(
  ctx: StoreApiContext,
): Promise<StoreApiExecutionOutcome> {
  const cred = parseCredentialJson<AppStoreCredential>(
    ctx.credentialSecret,
    ['issuerId', 'keyId', 'privateKey'],
    'Apple App Store Connect',
  )
  const fetchFn = ctx.fetchImpl ?? fetch
  const baseUrl = (cred.baseUrl || 'https://api.appstoreconnect.apple.com/v1').replace(/\/+$/, '')
  const privateKeyPem = cred.privateKey.includes('BEGIN PRIVATE KEY')
    ? cred.privateKey.replace(/\\n/g, '\n')
    : `-----BEGIN PRIVATE KEY-----\n${cred.privateKey.trim()}\n-----END PRIVATE KEY-----`

  const nowSec = Math.floor(Date.now() / 1000)
  const token = signEs256Jwt(
    { alg: 'ES256', kid: cred.keyId.trim(), typ: 'JWT' },
    {
      iss: cred.issuerId.trim(),
      iat: nowSec - 10,
      exp: nowSec + 1100,
      aud: 'appstoreconnect-v1',
    },
    privateKeyPem,
  )

  const steps: string[] = []
  const recordStep = (s: string) => {
    steps.push(s)
    ctx.progress.step(s)
  }

  async function ascJson(path: string, init?: RequestInit): Promise<any> {
    const url = path.startsWith('http') ? path : `${baseUrl}${path}`
    const res = await fetchFn(url, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: ctx.signal,
    })
    const text = await res.text()
    const body = text ? JSON.parse(text) : {}
    if (!res.ok) {
      const detail = body?.errors?.[0]?.detail || body?.errors?.[0]?.title || res.statusText
      throw new Error(`App Store Connect API (${res.status}): ${detail}`)
    }
    return body
  }

  // 1. Resolve App ID
  let appId = (ctx.remoteAppId || cred.appAppleId || '').trim()
  if (!appId) {
    const bundleId = ctx.binary?.packageIdentifier || ctx.app.primaryBundleId
    if (!bundleId) {
      throw new Error('未指定 App Store Apple ID 且缺少 iOS Bundle ID')
    }
    recordStep(`通过 Bundle ID (${bundleId}) 查询 App Store 应用记录`)
    const appsRes = await ascJson(`/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&limit=1`)
    appId = appsRes?.data?.[0]?.id ?? ''
    if (!appId) {
      throw new Error(
        `App Store Connect 中未找到 Bundle ID "${bundleId}"，请先在网页后台新建一次空白 App 条目`,
      )
    }
  }

  // 2. Query versions
  recordStep(`读取 App Store 版本状态 (appId=${appId})`)
  const versionsRes = await ascJson(
    `/apps/${encodeURIComponent(appId)}/appStoreVersions?filter[platform]=IOS&limit=5`,
  )
  const versions: Array<any> = versionsRes?.data ?? []

  if (ctx.action === 'sync_status') {
    const latest =
      versions.find((v) => v?.attributes?.versionString === ctx.release.versionName) ?? versions[0]
    if (!latest) {
      return {
        remoteStatus: 'not_submitted',
        remoteSubmissionId: appId,
        message: 'App Store 尚无对应 iOS 版本记录',
        steps,
      }
    }
    const state = String(latest.attributes?.appStoreState ?? 'PREPARE_FOR_SUBMISSION')
    return {
      remoteStatus: mapAscStateToStatus(state),
      remoteSubmissionId: String(latest.id),
      message: `已同步 App Store 状态: ${state} (v${latest.attributes?.versionString})`,
      steps,
    }
  }

  // 3. Find or create target AppStoreVersion
  const releaseType =
    ctx.rolloutStrategy.mode === 'manual'
      ? 'MANUAL'
      : ctx.rolloutStrategy.mode === 'scheduled'
        ? 'SCHEDULED'
        : 'AFTER_APPROVAL'

  let versionNode = versions.find(
    (v) => v?.attributes?.versionString === ctx.release.versionName,
  )
  if (!versionNode) {
    recordStep(`创建 App Store 新版本 v${ctx.release.versionName}`)
    const created = await ascJson('/appStoreVersions', {
      method: 'POST',
      body: JSON.stringify({
        data: {
          type: 'appStoreVersions',
          attributes: {
            platform: 'IOS',
            versionString: ctx.release.versionName,
            releaseType,
            ...(releaseType === 'SCHEDULED' && ctx.rolloutStrategy.scheduledAt
              ? { earliestReleaseDate: ctx.rolloutStrategy.scheduledAt }
              : {}),
          },
          relationships: {
            app: { data: { type: 'apps', id: appId } },
          },
        },
      }),
    })
    versionNode = created.data
  } else {
    recordStep(`更新 App Store 版本发布策略 (${releaseType})`)
    await ascJson(`/appStoreVersions/${encodeURIComponent(versionNode.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        data: {
          type: 'appStoreVersions',
          id: versionNode.id,
          attributes: {
            releaseType,
            ...(releaseType === 'SCHEDULED' && ctx.rolloutStrategy.scheduledAt
              ? { earliestReleaseDate: ctx.rolloutStrategy.scheduledAt }
              : {}),
          },
        },
      }),
    })
  }

  const versionId = String(versionNode.id)

  // 4. Sync localized metadata (`appStoreVersionLocalizations`)
  const locListRes = await ascJson(
    `/appStoreVersions/${encodeURIComponent(versionId)}/appStoreVersionLocalizations?limit=50`,
  )
  const existingLocs: Array<any> = locListRes?.data ?? []

  for (const listing of ctx.listings) {
    const ascLocale = mapAscLocale(listing.locale)
    const matched = existingLocs.find((l) => l?.attributes?.locale === ascLocale)
    const attrs = {
      description: listing.fullDescription,
      keywords: listing.keywords,
      promotionalText: listing.promotionalText || undefined,
      whatsNew: listing.releaseNotes || undefined,
      supportUrl: ctx.qualifications.supportUrl || undefined,
      marketingUrl: ctx.qualifications.marketingUrl || undefined,
    }

    let locId = matched?.id as string | undefined
    if (locId) {
      recordStep(`更新 App Store 本地化文案 (${ascLocale})`)
      await ascJson(`/appStoreVersionLocalizations/${encodeURIComponent(locId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          data: {
            type: 'appStoreVersionLocalizations',
            id: locId,
            attributes: attrs,
          },
        }),
      })
    } else {
      recordStep(`新建 App Store 本地化文案 (${ascLocale})`)
      const createdLoc = await ascJson('/appStoreVersionLocalizations', {
        method: 'POST',
        body: JSON.stringify({
          data: {
            type: 'appStoreVersionLocalizations',
            attributes: { locale: ascLocale, ...attrs },
            relationships: {
              appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
            },
          },
        }),
      })
      locId = createdLoc?.data?.id
    }

    // Upload iPhone 6.9" screenshots (`APP_IPHONE_67` / `APP_IPHONE_69` displayType)
    const shots = ctx.visuals
      .filter((v) => v.locale === listing.locale && v.slotKind === 'iphone_69')
      .sort((a, b) => a.slideOrder - b.slideOrder)
    if (locId && shots.length > 0) {
      await uploadAscScreenshots({
        ascJson,
        fetchFn,
        localizationId: locId,
        shots,
        getBlob: ctx.getBlob,
        signal: ctx.signal,
        recordStep,
      })
    }
  }

  // 5. Upload .ipa via macOS `xcrun altool` if running on macOS and requested
  if (
    ctx.runAltool !== false &&
    process.platform === 'darwin' &&
    ctx.binaryBlob &&
    existsSync(ctx.binaryBlob.filePath)
  ) {
    await uploadIpaViaAltool({
      ipaPath: ctx.binaryBlob.filePath,
      keyId: cred.keyId.trim(),
      issuerId: cred.issuerId.trim(),
      privateKeyPem,
      recordStep,
    })
  }

  // 6. Sync Review Details (test account & reviewer notes)
  const reviewNoteText =
    ctx.listings[0]?.reviewNotes || ctx.release.complianceSummary?.reviewerNotesDraft || ''
  if (ctx.qualifications.testAccount || reviewNoteText) {
    recordStep('同步 App Store 审核测试账号与备注')
    try {
      await ascJson('/appStoreReviewDetails', {
        method: 'POST',
        body: JSON.stringify({
          data: {
            type: 'appStoreReviewDetails',
            attributes: {
              demoAccountRequired: Boolean(ctx.qualifications.testAccount),
              demoAccountName: ctx.qualifications.testAccount || undefined,
              demoAccountPassword: ctx.testPasswordPlaintext || undefined,
              notes: reviewNoteText || undefined,
            },
            relationships: {
              appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
            },
          },
        }),
      })
    } catch {
      // Already exists on this version; non-fatal
    }
  }

  if (ctx.action === 'upload_draft') {
    return {
      remoteStatus: 'draft_uploaded',
      remoteSubmissionId: versionId,
      message: `App Store Connect 草稿文案与截图已同步完成 (versionId=${versionId})`,
      steps,
    }
  }

  if (ctx.action === 'rollout_production') {
    if ((ctx.rolloutStrategy.rolloutPercent ?? 100) < 100) {
      recordStep('开启 App Store 7 天分阶段灰度发布 (Phased Release)')
      await ascJson('/appStoreVersionPhasedReleases', {
        method: 'POST',
        body: JSON.stringify({
          data: {
            type: 'appStoreVersionPhasedReleases',
            attributes: { phasedReleaseState: 'ACTIVE' },
            relationships: {
              appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
            },
          },
        }),
      })
    } else {
      recordStep('触发 App Store 过审版本正式全量上架')
      await ascJson('/appStoreVersionReleaseRequests', {
        method: 'POST',
        body: JSON.stringify({
          data: {
            type: 'appStoreVersionReleaseRequests',
            relationships: {
              appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
            },
          },
        }),
      })
    }
    return {
      remoteStatus: 'live',
      remoteSubmissionId: versionId,
      message: '已向 App Store Connect 发送生产发布指令',
      steps,
    }
  }

  // Submit for Review (App Store Connect Review Submissions API)
  recordStep('创建并提交 App Store Review Submission 审核单')
  const subCreated = await ascJson('/reviewSubmissions', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        type: 'reviewSubmissions',
        attributes: { platform: 'IOS' },
        relationships: { app: { data: { type: 'apps', id: appId } } },
      },
    }),
  })
  const reviewSubId = String(subCreated.data.id)
  await ascJson('/reviewSubmissionItems', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        type: 'reviewSubmissionItems',
        relationships: {
          reviewSubmission: { data: { type: 'reviewSubmissions', id: reviewSubId } },
          appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
        },
      },
    }),
  })
  await ascJson(`/reviewSubmissions/${encodeURIComponent(reviewSubId)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      data: {
        type: 'reviewSubmissions',
        id: reviewSubId,
        attributes: { submitted: true },
      },
    }),
  })

  return {
    remoteStatus: 'in_review',
    remoteSubmissionId: reviewSubId,
    message: `已正式提交 App Store 审核队列 (submissionId=${reviewSubId})`,
    steps,
  }
}

async function uploadAscScreenshots(params: {
  ascJson: (path: string, init?: RequestInit) => Promise<any>
  fetchFn: FetchLike
  localizationId: string
  shots: StoreVisual[]
  getBlob: (id: string | null | undefined) => MediaBlob | null
  signal: AbortSignal
  recordStep: (msg: string) => void
}): Promise<void> {
  const setsRes = await params.ascJson(
    `/appStoreVersionLocalizations/${encodeURIComponent(params.localizationId)}/appScreenshotSets?limit=20`,
  )
  let setNode = (setsRes?.data ?? []).find(
    (s: any) =>
      s?.attributes?.screenshotDisplayType === 'APP_IPHONE_67' ||
      s?.attributes?.screenshotDisplayType === 'APP_IPHONE_69',
  )
  if (!setNode) {
    const createdSet = await params.ascJson('/appScreenshotSets', {
      method: 'POST',
      body: JSON.stringify({
        data: {
          type: 'appScreenshotSets',
          attributes: { screenshotDisplayType: 'APP_IPHONE_67' },
          relationships: {
            appStoreVersionLocalization: {
              data: { type: 'appStoreVersionLocalizations', id: params.localizationId },
            },
          },
        },
      }),
    })
    setNode = createdSet.data
  }

  params.recordStep(`上传 ${params.shots.length} 张 iPhone 宣传截图至 App Store Connect`)
  for (const shot of params.shots.slice(0, 10)) {
    const blob = params.getBlob(shot.blobId)
    if (!blob || !existsSync(blob.filePath)) continue
    const bytes = readFileSync(blob.filePath)
    const checksum = md5Hex(bytes)

    const reserved = await params.ascJson('/appScreenshots', {
      method: 'POST',
      body: JSON.stringify({
        data: {
          type: 'appScreenshots',
          attributes: {
            fileSize: bytes.length,
            fileName: basename(blob.originalName || `shot-${shot.slideOrder + 1}.png`),
          },
          relationships: {
            appScreenshotSet: { data: { type: 'appScreenshotSets', id: setNode.id } },
          },
        },
      }),
    })
    const screenshotId = String(reserved.data.id)
    const uploadOps: Array<{
      method: string
      url: string
      offset: number
      length: number
      requestHeaders?: Array<{ name: string; value: string }>
    }> = reserved.data?.attributes?.uploadOperations ?? []

    for (const op of uploadOps) {
      const headers: Record<string, string> = {}
      for (const h of op.requestHeaders ?? []) headers[h.name] = h.value
      const chunk = bytes.subarray(op.offset, op.offset + op.length)
      const upRes = await params.fetchFn(op.url, {
        method: op.method || 'PUT',
        headers,
        body: new Uint8Array(chunk),
        signal: params.signal,
      })
      if (!upRes.ok) {
        throw new Error(`上传 App Store 截图分片失败 (${upRes.status})`)
      }
    }

    await params.ascJson(`/appScreenshots/${encodeURIComponent(screenshotId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        data: {
          type: 'appScreenshots',
          id: screenshotId,
          attributes: {
            uploaded: true,
            sourceFileChecksum: checksum,
          },
        },
      }),
    })
  }
}

async function uploadIpaViaAltool(params: {
  ipaPath: string
  keyId: string
  issuerId: string
  privateKeyPem: string
  recordStep: (msg: string) => void
}): Promise<void> {
  const keyDir = join(tmpdir(), `akl-asc-keys-${Date.now()}`)
  mkdirSync(keyDir, { recursive: true, mode: 0o700 })
  const p8Path = join(keyDir, `AuthKey_${params.keyId}.p8`)
  writeFileSync(p8Path, params.privateKeyPem, { mode: 0o600 })
  try {
    chmodSync(p8Path, 0o600)
  } catch {
    // Ignore
  }
  params.recordStep(`调用 macOS xcrun altool 上传 IPA 二进制包 (${basename(params.ipaPath)})`)
  try {
    await execFileAsync(
      'xcrun',
      [
        'altool',
        '--upload-app',
        '-f',
        params.ipaPath,
        '-t',
        'ios',
        '--apiKey',
        params.keyId,
        '--apiIssuer',
        params.issuerId,
      ],
      {
        env: { ...process.env, API_PRIVATE_KEYS_DIR: keyDir },
        timeout: 600_000,
      },
    )
  } finally {
    rmSync(keyDir, { recursive: true, force: true })
  }
}

// ============================================================================
// 2. Google Play Android Developer API v3 (`edits` transactional workflow)
// ============================================================================

export interface GoogleServiceAccountCredential {
  client_email: string
  private_key: string
  token_uri?: string
  apiBaseUrl?: string
  uploadBaseUrl?: string
}

export async function executeGooglePlayApi(
  ctx: StoreApiContext,
): Promise<StoreApiExecutionOutcome> {
  const cred = parseCredentialJson<GoogleServiceAccountCredential>(
    ctx.credentialSecret,
    ['client_email', 'private_key'],
    'Google Play Service Account',
  )
  const fetchFn = ctx.fetchImpl ?? fetch
  const tokenUri = cred.token_uri || 'https://oauth2.googleapis.com/token'
  const apiBase = (
    cred.apiBaseUrl || 'https://androidpublisher.googleapis.com/androidpublisher/v3'
  ).replace(/\/+$/, '')
  const uploadBase = (
    cred.uploadBaseUrl || 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3'
  ).replace(/\/+$/, '')

  const packageName = (
    ctx.remoteAppId ||
    ctx.binary?.packageIdentifier ||
    ctx.app.primaryPackageName
  ).trim()
  if (!packageName) {
    throw new Error('缺少 Android 包名 (packageName)，无法调用 Google Play Developer API')
  }

  const steps: string[] = []
  const recordStep = (s: string) => {
    steps.push(s)
    ctx.progress.step(s)
  }

  // 1. Exchange Service Account RS256 JWT for OAuth2 Bearer access token
  recordStep(`向 Google OAuth2 申请 androidpublisher 访问令牌 (${cred.client_email})`)
  const nowSec = Math.floor(Date.now() / 1000)
  const privateKeyPem = cred.private_key.replace(/\\n/g, '\n')
  const assertion = signRs256Jwt(
    { alg: 'RS256', typ: 'JWT' },
    {
      iss: cred.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: tokenUri,
      iat: nowSec - 10,
      exp: nowSec + 3500,
    },
    privateKeyPem,
  )

  const tokenRes = await fetchFn(tokenUri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
    signal: ctx.signal,
  })
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>
  if (!tokenRes.ok || typeof tokenJson.access_token !== 'string') {
    throw new Error(
      `Google OAuth2 鉴权失败 (${tokenRes.status}): ${String(tokenJson.error_description ?? tokenJson.error ?? tokenRes.statusText)}`,
    )
  }
  const accessToken = tokenJson.access_token

  async function playJson(url: string, init?: RequestInit): Promise<any> {
    const res = await fetchFn(url, {
      ...init,
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: ctx.signal,
    })
    const text = await res.text()
    const body = text ? JSON.parse(text) : {}
    if (!res.ok) {
      const msg = body?.error?.message || res.statusText
      throw new Error(`Google Play API (${res.status}): ${msg}`)
    }
    return body
  }

  // 2. Create AppEdit transaction
  const pkgEnc = encodeURIComponent(packageName)
  recordStep(`开启 Google Play Edit 事务 (${packageName})`)
  const editObj = await playJson(`${apiBase}/applications/${pkgEnc}/edits`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
  const editId = encodeURIComponent(String(editObj.id))

  if (ctx.action === 'sync_status') {
    const tracksObj = await playJson(`${apiBase}/applications/${pkgEnc}/edits/${editId}/tracks`)
    await fetchFn(`${apiBase}/applications/${pkgEnc}/edits/${editId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${accessToken}` },
      signal: ctx.signal,
    }).catch(() => {})

    const tracks: Array<any> = tracksObj?.tracks ?? []
    const prodTrack = tracks.find((t) => t.track === 'production') ?? tracks[0]
    const latestRel = prodTrack?.releases?.[0]
    const gStatus = String(latestRel?.status ?? '')
    const mapped: RemoteReviewStatus =
      gStatus === 'completed' || gStatus === 'inProgress'
        ? 'live'
        : gStatus === 'draft'
          ? 'draft_uploaded'
          : 'not_submitted'
    return {
      remoteStatus: mapped,
      remoteSubmissionId: String(editObj.id),
      message: `Google Play 当前轨道 (${prodTrack?.track ?? 'none'}) 状态: ${gStatus || '无发布记录'}`,
      steps,
    }
  }

  // 3. Upload .aab or .apk binary
  let uploadedVersionCode = ctx.release.buildNumber
  if (ctx.binary && ctx.binaryBlob && existsSync(ctx.binaryBlob.filePath)) {
    const binBytes = readFileSync(ctx.binaryBlob.filePath)
    const isAab = ctx.binary.platform === 'android_aab'
    const endpoint = isAab
      ? `${uploadBase}/applications/${pkgEnc}/edits/${editId}/bundles?uploadType=media`
      : `${uploadBase}/applications/${pkgEnc}/edits/${editId}/apks?uploadType=media`
    recordStep(`上传 ${isAab ? 'Android App Bundle (.aab)' : 'APK'} 至 Google Play`)
    const upRes = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/octet-stream',
      },
      body: new Uint8Array(binBytes),
      signal: ctx.signal,
    })
    const upJson = (await upRes.json().catch(() => ({}))) as Record<string, unknown>
    if (!upRes.ok) {
      throw new Error(
        `Google Play 上传包体失败 (${upRes.status}): ${String((upJson.error as any)?.message ?? upRes.statusText)}`,
      )
    }
    if (typeof upJson.versionCode === 'number') {
      uploadedVersionCode = upJson.versionCode
    }
  }

  // 4. Update localized store listings & upload images
  for (const listing of ctx.listings) {
    const lang = encodeURIComponent(listing.locale)
    recordStep(`同步 Google Play 多语言商品详情 (${listing.locale})`)
    await playJson(`${apiBase}/applications/${pkgEnc}/edits/${editId}/listings/${lang}`, {
      method: 'PUT',
      body: JSON.stringify({
        language: listing.locale,
        title: listing.appTitle,
        shortDescription: listing.subtitleOrShortDesc,
        fullDescription: listing.fullDescription,
      }),
    })

    // Upload featureGraphic & phoneScreenshots
    const fgVis = ctx.visuals.find(
      (v) => v.locale === listing.locale && v.slotKind === 'feature_graphic',
    )
    const fgBlob = ctx.getBlob(fgVis?.blobId)
    if (fgBlob && existsSync(fgBlob.filePath)) {
      recordStep(`上传 Google Play 置顶大图 Feature Graphic (${listing.locale})`)
      await uploadPlayImage({
        fetchFn,
        uploadBase,
        pkgEnc,
        editId,
        lang,
        imageType: 'featureGraphic',
        bytes: readFileSync(fgBlob.filePath),
        accessToken,
        signal: ctx.signal,
      })
    }

    const shots = ctx.visuals
      .filter((v) => v.locale === listing.locale && v.slotKind === 'phone_1080x1920')
      .sort((a, b) => a.slideOrder - b.slideOrder)
      .slice(0, 8)
    if (shots.length > 0) {
      recordStep(`上传 ${shots.length} 张 Google Play 手机截图 (${listing.locale})`)
      for (const s of shots) {
        const b = ctx.getBlob(s.blobId)
        if (!b || !existsSync(b.filePath)) continue
        await uploadPlayImage({
          fetchFn,
          uploadBase,
          pkgEnc,
          editId,
          lang,
          imageType: 'phoneScreenshots',
          bytes: readFileSync(b.filePath),
          accessToken,
          signal: ctx.signal,
        })
      }
    }
  }

  // 5. Assign release track (`draft` vs `inProgress` staged rollout vs `completed`)
  const isDraftOnly = ctx.action === 'upload_draft'
  const pct = ctx.rolloutStrategy.rolloutPercent ?? 100
  const releaseStatus = isDraftOnly
    ? 'draft'
    : pct < 100
      ? 'inProgress'
      : 'completed'

  const releaseNotes = ctx.listings
    .filter((l) => l.releaseNotes.trim())
    .map((l) => ({
      language: l.locale,
      text: l.releaseNotes.slice(0, 500),
    }))

  recordStep(`配置 Google Play production 轨道状态 (${releaseStatus}, versionCode=${uploadedVersionCode})`)
  await playJson(`${apiBase}/applications/${pkgEnc}/edits/${editId}/tracks/production`, {
    method: 'PUT',
    body: JSON.stringify({
      track: 'production',
      releases: [
        {
          name: ctx.release.versionName,
          versionCodes: [String(uploadedVersionCode)],
          status: releaseStatus,
          ...(releaseStatus === 'inProgress' ? { userFraction: pct / 100 } : {}),
          ...(releaseNotes.length > 0 ? { releaseNotes } : {}),
        },
      ],
    }),
  })

  // 6. Commit Edit transaction
  recordStep('提交 Google Play Edit 事务生效 (:commit)')
  await playJson(`${apiBase}/applications/${pkgEnc}/edits/${editId}:commit`, {
    method: 'POST',
  })

  return {
    remoteStatus: isDraftOnly ? 'draft_uploaded' : 'in_review',
    remoteSubmissionId: decodeURIComponent(editId),
    message: isDraftOnly
      ? `已上传草稿至 Google Play Console (editId=${decodeURIComponent(editId)})`
      : `已提交 Google Play 生产轨道发布审核 (${pct < 100 ? `灰度 ${pct}%` : '全量发布'})`,
    steps,
  }
}

async function uploadPlayImage(params: {
  fetchFn: FetchLike
  uploadBase: string
  pkgEnc: string
  editId: string
  lang: string
  imageType: 'icon' | 'featureGraphic' | 'phoneScreenshots'
  bytes: Buffer
  accessToken: string
  signal: AbortSignal
}): Promise<void> {
  const res = await params.fetchFn(
    `${params.uploadBase}/applications/${params.pkgEnc}/edits/${params.editId}/listings/${params.lang}/${params.imageType}?uploadType=media`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${params.accessToken}`,
        'content-type': 'image/png',
      },
      body: new Uint8Array(params.bytes),
      signal: params.signal,
    },
  )
  if (!res.ok) {
    throw new Error(`Google Play 上传图片 (${params.imageType}) 失败 (${res.status})`)
  }
}
