import { execFile } from 'node:child_process'
import { createReadStream, existsSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type {
  DeliveryMode,
  ListingFieldKey,
  PosterSlide,
  RemoteReviewStatus,
  RolloutStrategy,
  StoreId,
  VisualSlotKind,
} from '../../shared/types.js'
import type { CordisLikeContext } from '../ai/llm.js'
import type { AppKerniaLaunchService } from '../service.js'
import { renderSolidOrResizedAssetPng } from '../visual/poster-renderer.js'

const MAX_JSON_BYTES = 15_000_000
const MAX_UPLOAD_BYTES = 80_000_000

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

async function readBodyBuffer(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buf.length
    if (total > maxBytes) {
      throw Object.assign(new Error('请求体超出大小上限'), { status: 413 })
    }
    chunks.push(buf)
  }
  return Buffer.concat(chunks)
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const raw = await readBodyBuffer(req, MAX_JSON_BYTES)
  if (raw.length === 0) return {}
  try {
    const parsed = JSON.parse(raw.toString('utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    throw Object.assign(new Error('请求体不是有效的 JSON 对象'), { status: 400 })
  }
}

/**
 * Enforce DSH WebServer Host/Origin + session token authentication on every route.
 */
export function checkRequestRejection(
  ctx: CordisLikeContext,
  req: IncomingMessage,
): number | undefined {
  const conn = ctx.get('connection') as
    | { requestRejection?: (arg: { headers: IncomingMessage['headers'] }) => number | undefined }
    | undefined
  if (typeof conn?.requestRejection !== 'function') {
    return 403
  }
  return conn.requestRejection({ headers: req.headers })
}

export function createHttpHandler(ctx: CordisLikeContext, service: AppKerniaLaunchService) {
  return async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const rejection = checkRequestRejection(ctx, req)
      if (rejection) {
        sendJson(res, rejection, { error: '未授权访问 AppKernia Launch 接口' })
        return
      }

      const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1')
      const subPath = parsedUrl.pathname.replace(/^\/appkernia-launch\/?/, '')
      const method = (req.method || 'GET').toUpperCase()

      // 1. Serve content-addressed media blobs safely by ID (never arbitrary file path!)
      if ((method === 'GET' || method === 'HEAD') && subPath.startsWith('blobs/')) {
        const blobId = decodeURIComponent(subPath.slice('blobs/'.length))
        const blob = service.db.getBlob(blobId)
        if (!blob || !existsSync(blob.filePath)) {
          sendJson(res, 404, { error: '资产文件不存在' })
          return
        }
        const stat = statSync(blob.filePath)
        res.statusCode = 200
        res.setHeader('content-type', blob.mimeType || 'application/octet-stream')
        res.setHeader('content-length', stat.size)
        res.setHeader('cache-control', 'private, max-age=3600')
        res.setHeader('x-content-type-options', 'nosniff')
        if (method === 'HEAD') {
          res.end()
          return
        }
        createReadStream(blob.filePath).pipe(res)
        return
      }

      // 2. Workspace snapshot
      if (method === 'GET' && subPath === 'snapshot') {
        const appId = parsedUrl.searchParams.get('appId') || undefined
        const releaseId = parsedUrl.searchParams.get('releaseId') || undefined
        sendJson(res, 200, service.getWorkspaceSnapshot(appId, releaseId))
        return
      }

      if (method !== 'POST') {
        sendJson(res, 405, { error: `不支持的 HTTP 方法: ${method}` })
        return
      }

      // 3. Binary stream upload for drag-and-drop images / PDFs
      if (subPath === 'upload-raw') {
        const rawName = decodeURIComponent(req.headers['x-file-name'] ? String(req.headers['x-file-name']) : 'upload.png')
        const mime = req.headers['content-type'] ? String(req.headers['content-type']) : undefined
        const buf = await readBodyBuffer(req, MAX_UPLOAD_BYTES)
        if (buf.length === 0) {
          sendJson(res, 400, { error: '上传文件内容为空' })
          return
        }
        const blob = service.ingestUploadedBuffer(buf, rawName, mime)
        sendJson(res, 200, { blob })
        return
      }

      const body = await readJsonBody(req)

      switch (subPath) {
        case 'apps/upsert': {
          const out = service.upsertAppAndQualifications({
            id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined,
            name: String(body.name ?? '').trim() || '未命名应用',
            primaryBundleId: typeof body.primaryBundleId === 'string' ? body.primaryBundleId : undefined,
            primaryPackageName: typeof body.primaryPackageName === 'string' ? body.primaryPackageName : undefined,
            repoPath: typeof body.repoPath === 'string' ? body.repoPath : undefined,
            category: typeof body.category === 'string' ? body.category : undefined,
            iconBlobId: body.iconBlobId !== undefined ? (body.iconBlobId as string | null) : undefined,
            qualifications: (body.qualifications as Record<string, unknown> | undefined) as never,
          })
          sendJson(res, 200, {
            ...out,
            snapshot: service.getWorkspaceSnapshot(out.app.id),
          })
          return
        }

        case 'apps/delete': {
          const appId = String(body.appId ?? '').trim()
          if (!appId) throw Object.assign(new Error('缺少 appId'), { status: 400 })
          service.db.deleteApp(appId)
          sendJson(res, 200, { snapshot: service.getWorkspaceSnapshot() })
          return
        }

        case 'stores/profile': {
          const appId = String(body.appId ?? '').trim()
          const storeId = String(body.storeId ?? '') as StoreId
          const profile = service.upsertStoreProfileWithCredential({
            appId,
            storeId,
            enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
            preferredMode: body.preferredMode as DeliveryMode | undefined,
            remoteAppId: typeof body.remoteAppId === 'string' ? body.remoteAppId : undefined,
            credentialSecret: typeof body.credentialSecret === 'string' ? body.credentialSecret : undefined,
            consoleUrl: typeof body.consoleUrl === 'string' ? body.consoleUrl : undefined,
          })
          sendJson(res, 200, {
            profile,
            snapshot: service.getWorkspaceSnapshot(appId, body.releaseId as string | undefined),
          })
          return
        }

        case 'releases/create': {
          const appId = String(body.appId ?? '').trim()
          const versionName = String(body.versionName ?? '1.0.0').trim()
          const buildNumber = Number(body.buildNumber ?? 1) || 1
          const gitRange = String(body.gitRange ?? '').trim()
          const created = await service.createOrSelectRelease({
            appId,
            versionName,
            buildNumber,
            gitRange,
          })
          sendJson(res, 200, {
            ...created,
            snapshot: service.getWorkspaceSnapshot(appId, created.release.id),
          })
          return
        }

        case 'binaries/attach-path': {
          const releaseId = String(body.releaseId ?? '').trim()
          const filePath = String(body.filePath ?? '').trim()
          const storeOverride =
            typeof body.storeOverride === 'string' && body.storeOverride
              ? (body.storeOverride as StoreId)
              : null
          const binary = await service.attachBinaryFileToRelease({
            releaseId,
            filePath,
            storeOverride,
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            binary,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'binaries/delete': {
          const binaryId = String(body.binaryId ?? '').trim()
          const releaseId = String(body.releaseId ?? '').trim()
          service.db.deleteReleaseBinary(binaryId)
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'ai/generate-copy': {
          const releaseId = String(body.releaseId ?? '').trim()
          const result = await service.generateAndDeriveCopywriting({
            releaseId,
            locales: Array.isArray(body.locales) ? body.locales.map(String) : undefined,
            stores: Array.isArray(body.stores) ? (body.stores as StoreId[]) : undefined,
            productBrief: typeof body.productBrief === 'string' ? body.productBrief : undefined,
            highlightFeatures: Array.isArray(body.highlightFeatures)
              ? body.highlightFeatures.map(String)
              : undefined,
            runComplianceCheck: body.runComplianceCheck !== false,
          })
          sendJson(res, 200, {
            engine: result.engine,
            snapshot: service.getWorkspaceSnapshot(result.release.appId, releaseId),
          })
          return
        }

        case 'ai/compliance': {
          const releaseId = String(body.releaseId ?? '').trim()
          const release = service.db.getRelease(releaseId)
          if (!release) throw Object.assign(new Error('版本不存在'), { status: 404 })
          const app = service.db.getApp(release.appId)!
          const qualifications = service.db.getQualifications(app.id)
          const { generateComplianceSummary } = await import('../ai/copywriting.js')
          const summary = await generateComplianceSummary(ctx, { app, release, qualifications })
          service.db.updateRelease(releaseId, { complianceSummary: summary })
          sendJson(res, 200, {
            summary,
            snapshot: service.getWorkspaceSnapshot(app.id, releaseId),
          })
          return
        }

        case 'copy/save-master': {
          const releaseId = String(body.releaseId ?? '').trim()
          const locale = String(body.locale ?? 'zh-CN').trim()
          service.saveMasterAndReAdapt({
            releaseId,
            locale,
            appTitle: String(body.appTitle ?? ''),
            subtitle: String(body.subtitle ?? ''),
            shortHook: String(body.shortHook ?? ''),
            fullDescription: String(body.fullDescription ?? ''),
            releaseNotes: String(body.releaseNotes ?? ''),
            keywords: Array.isArray(body.keywords)
              ? body.keywords.map((k) => String(k).trim()).filter(Boolean)
              : String(body.keywords ?? '')
                  .split(/[,，\s]+/)
                  .map((k) => k.trim())
                  .filter(Boolean),
            sourceSummary: '人工编辑母版并自动派生至未锁定渠道',
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'copy/update-listing': {
          const releaseId = String(body.releaseId ?? '').trim()
          const storeId = String(body.storeId ?? '') as StoreId
          const locale = String(body.locale ?? 'zh-CN').trim()
          service.updateStoreListingManual({
            releaseId,
            storeId,
            locale,
            patch: (body.patch ?? {}) as Record<string, string>,
            toggleLockField: body.toggleLockField as ListingFieldKey | undefined,
            autoLockEditedFields: body.autoLockEditedFields !== false,
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'posters/compose': {
          const releaseId = String(body.releaseId ?? '').trim()
          const locale = String(body.locale ?? 'zh-CN').trim()
          await service.composeAndRenderPosters({
            releaseId,
            locale,
            rawScreenshotBlobIds: Array.isArray(body.rawScreenshotBlobIds)
              ? body.rawScreenshotBlobIds.map(String)
              : undefined,
            slidesOverride: Array.isArray(body.slides) ? (body.slides as PosterSlide[]) : undefined,
            autoSuggestCopy: body.autoSuggestCopy === true,
            generateFeatureGraphicAi: body.generateFeatureGraphicAi === true,
            featureGraphicPrompt:
              typeof body.featureGraphicPrompt === 'string' ? body.featureGraphicPrompt : undefined,
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'posters/save-rendered': {
          // Receives high-DPI Canvas rendered PNG dataUrls from Web Workbench and stores them as guaranteed opaque RGB PNGs!
          const releaseId = String(body.releaseId ?? '').trim()
          const locale = String(body.locale ?? 'zh-CN').trim()
          const items = Array.isArray(body.items)
            ? (body.items as Array<{
                slotKind: VisualSlotKind
                slideOrder: number
                width: number
                height: number
                dataUrl: string
              }>)
            : []

          for (const item of items) {
            const m = /^data:image\/png;base64,(.+)$/.exec(item.dataUrl || '')
            if (!m) continue
            const rawBuf = Buffer.from(m[1], 'base64')
            const opaqueBuf = renderSolidOrResizedAssetPng({
              sourceBuf: rawBuf,
              width: item.width,
              height: item.height,
            })
            const blob = service.ingestUploadedBuffer(
              opaqueBuf,
              `canvas-${item.slotKind}-${locale}-${item.slideOrder + 1}.png`,
              'image/png',
            )
            service.db.upsertStoreVisual({
              releaseId,
              storeId: 'shared',
              locale,
              slotKind: item.slotKind,
              slideOrder: item.slideOrder,
              blobId: blob.id,
              width: item.width,
              height: item.height,
            })
          }
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            saved: items.length,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'ai/generate-image': {
          const blob = await service.generateAiImageAsset({
            prompt: String(body.prompt ?? '').trim(),
            targetKind: (body.targetKind as 'icon' | 'feature_graphic' | 'poster_bg') ?? 'feature_graphic',
            releaseId: typeof body.releaseId === 'string' ? body.releaseId : undefined,
            locale: typeof body.locale === 'string' ? body.locale : undefined,
            slideIndex: typeof body.slideIndex === 'number' ? body.slideIndex : undefined,
          })
          const rel = typeof body.releaseId === 'string' ? service.db.getRelease(body.releaseId) : null
          sendJson(res, 200, {
            blob,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, rel?.id),
          })
          return
        }

        case 'delivery/export': {
          const releaseId = String(body.releaseId ?? '').trim()
          const result = service.exportBundles({
            releaseId,
            stores: Array.isArray(body.stores) ? (body.stores as StoreId[]) : undefined,
            outputDir: typeof body.outputDir === 'string' ? body.outputDir : undefined,
            copyBinaries: body.copyBinaries === true,
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            exportResult: result,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'delivery/reveal': {
          // Only reveal paths previously saved in SQLite store_submissions or settings!
          const releaseId = String(body.releaseId ?? '').trim()
          const storeId = typeof body.storeId === 'string' ? body.storeId : ''
          const subs = service.db.listStoreSubmissions(releaseId)
          const targetPath = storeId
            ? subs.find((s) => s.storeId === storeId)?.exportPath
            : subs.find((s) => s.exportPath)?.exportPath || service.getSettings().exportRootDir
          if (!targetPath || !existsSync(targetPath)) {
            throw Object.assign(new Error('尚未导出该目录或目录已被清理'), { status: 400 })
          }
          const cmd =
            process.platform === 'darwin'
              ? 'open'
              : process.platform === 'win32'
                ? 'explorer'
                : 'xdg-open'
          execFile(cmd, [targetPath], () => {})
          sendJson(res, 200, { opened: targetPath })
          return
        }

        case 'delivery/push': {
          const releaseId = String(body.releaseId ?? '').trim()
          const action = String(body.action ?? 'upload_draft') as
            | 'upload_draft'
            | 'submit_review'
            | 'rollout_production'
            | 'sync_status'
          const out = await service.pushToStores({
            releaseId,
            stores: Array.isArray(body.stores) ? (body.stores as StoreId[]) : undefined,
            action,
            deliveryModeOverride: body.deliveryMode as DeliveryMode | undefined,
            rolloutStrategy: body.rolloutStrategy as RolloutStrategy | undefined,
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            ...out,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'delivery/browser-assist': {
          const releaseId = String(body.releaseId ?? '').trim()
          const storeId = String(body.storeId ?? '') as StoreId
          const out = await service.runBrowserAssist({
            releaseId,
            storeId,
            locale: typeof body.locale === 'string' ? body.locale : undefined,
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            ...out,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'delivery/update-status': {
          const releaseId = String(body.releaseId ?? '').trim()
          const storeId = String(body.storeId ?? '') as StoreId
          service.updateSubmissionStatusManual({
            releaseId,
            storeId,
            remoteStatus: body.remoteStatus as RemoteReviewStatus | undefined,
            rejectionReason: typeof body.rejectionReason === 'string' ? body.rejectionReason : undefined,
            deliveryMode: body.deliveryMode as DeliveryMode | undefined,
            rolloutStrategy: body.rolloutStrategy as RolloutStrategy | undefined,
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'delivery/diagnose-rejection': {
          const releaseId = String(body.releaseId ?? '').trim()
          const storeId = String(body.storeId ?? '') as StoreId
          const rejectionReason = String(body.rejectionReason ?? '').trim()
          const out = await service.diagnoseAndSaveRejection({
            releaseId,
            storeId,
            rejectionReason,
            locale: typeof body.locale === 'string' ? body.locale : undefined,
            applySuggestedPatch: body.applySuggestedPatch === true,
          })
          const rel = service.db.getRelease(releaseId)
          sendJson(res, 200, {
            ...out,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId),
          })
          return
        }

        case 'settings/update': {
          const settings = service.updateSettings(body as never)
          sendJson(res, 200, { settings })
          return
        }

        default:
          sendJson(res, 404, { error: `未知的 AppKernia Launch 接口: ${subPath}` })
      }
    } catch (err) {
      if (res.headersSent) {
        res.end()
        return
      }
      const status =
        err && typeof err === 'object' && typeof (err as { status?: number }).status === 'number'
          ? (err as { status: number }).status
          : 500
      const message = err instanceof Error ? err.message : String(err)
      sendJson(res, status, { error: message })
    }
  }
}
