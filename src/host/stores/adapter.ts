import type {
  AppQualifications,
  AppRecord,
  DeliveryMode,
  MediaBlob,
  ReleaseBinary,
  ReleaseRecord,
  RemoteReviewStatus,
  RolloutStrategy,
  StoreId,
  StoreListing,
  StoreProfile,
  StoreVisual,
} from '../../shared/types.js'
import type { CordisLikeContext } from '../ai/llm.js'
import { STORE_SPECS } from '../specs/stores.js'
import {
  executeHonorStoreApi,
  executeHuaweiAgcApi,
  executeOppoStoreApi,
  executeVivoStoreApi,
  executeXiaomiStoreApi,
} from './api-cn.js'
import {
  executeAppStoreConnectApi,
  executeGooglePlayApi,
  type StoreApiContext,
  type StoreApiExecutionOutcome,
} from './api-global.js'
import {
  buildStoreBrowserPlaybook,
  executeBrowserSemiAutoFlow,
  type BrowserAutomationResult,
} from './browser-engine.js'
import { runStoreTransferTask, type FetchLike } from './crypto-jobs.js'

export interface StorePushActionInput {
  ctx: CordisLikeContext | null | undefined
  storeId: StoreId
  action: 'upload_draft' | 'submit_review' | 'rollout_production' | 'sync_status'
  deliveryMode: DeliveryMode
  profile: StoreProfile | null
  credentialSecret: string | null
  rolloutStrategy: RolloutStrategy
  app: AppRecord
  qualifications: AppQualifications
  testPasswordPlaintext: string | null
  release: ReleaseRecord
  binary: ReleaseBinary | null
  binaryBlob: MediaBlob | null
  listings: StoreListing[]
  visuals: StoreVisual[]
  getBlob: (id: string | null | undefined) => MediaBlob | null
  exportBundleFn: () => string
  fetchImpl?: FetchLike
  runAltool?: boolean
  runInBackground?: boolean
  ownerSessionId?: string
}

export interface StorePushActionResult {
  storeId: StoreId
  deliveryMode: DeliveryMode
  executedTier: 'api' | 'browser' | 'export'
  remoteStatus: RemoteReviewStatus
  remoteSubmissionId?: string
  jobId?: string
  browserResult?: BrowserAutomationResult
  exportPath?: string
  consoleUrl: string
  steps?: string[]
  message: string
}

async function dispatchOfficialStoreApi(
  storeId: StoreId,
  apiCtx: StoreApiContext,
): Promise<StoreApiExecutionOutcome> {
  switch (storeId) {
    case 'app_store':
      return executeAppStoreConnectApi(apiCtx)
    case 'google_play':
      return executeGooglePlayApi(apiCtx)
    case 'huawei':
      return executeHuaweiAgcApi(apiCtx)
    case 'xiaomi':
      return executeXiaomiStoreApi(apiCtx)
    case 'oppo':
      return executeOppoStoreApi(apiCtx)
    case 'vivo':
      return executeVivoStoreApi(apiCtx)
    case 'honor':
      return executeHonorStoreApi(apiCtx)
    default:
      throw new Error(`${STORE_SPECS[storeId].name} 暂未提供公开直连上架 API，请使用网页半自动或导出模式`)
  }
}

/**
 * Full M1 + M2 + M3 Three-Tier Store Delivery Dispatcher:
 * - Tier 1 (`api`): Executes real cryptographic OAuth2/JWT/HMAC official publishing APIs across 7 stores (supports `ctx.jobs` backgrounding).
 * - Tier 2 (`browser`): Executes `ctx.browserUse` semi-automated web portal filling + generates Playwright script & relay playbook.
 * - Tier 3 (`export`): Exports exact-spec local bundle directory.
 */
export async function executeStoreDeliveryAction(
  input: StorePushActionInput,
): Promise<StorePushActionResult> {
  const spec = STORE_SPECS[input.storeId]
  const consoleUrl = input.profile?.consoleUrl || spec.consoleUrl

  // --- Tier 1: Official Open Platform API ---
  if (input.deliveryMode === 'api' && spec.supportedModes.includes('api')) {
    if (!input.credentialSecret) {
      if (input.action === 'sync_status') {
        return {
          storeId: input.storeId,
          deliveryMode: 'api',
          executedTier: 'export',
          remoteStatus: 'not_submitted',
          consoleUrl,
          message: `${spec.name} 尚未配置开放平台 API 凭据，跳过远端状态轮询`,
        }
      }
      const stagedDir = input.exportBundleFn()
      return {
        storeId: input.storeId,
        deliveryMode: 'api',
        executedTier: 'export',
        remoteStatus: 'not_submitted',
        exportPath: stagedDir,
        consoleUrl,
        message: `${spec.name} 尚未配置开放平台 API 凭据，已自动降级导出标准合规物料包至 ${stagedDir}`,
      }
    }

    const stagedDir = input.action === 'sync_status' ? undefined : input.exportBundleFn()
    const taskRes = await runStoreTransferTask({
      ctx: input.ctx,
      label: `AppKernia Launch · ${spec.name} (${input.action})`,
      ownerSessionId: input.ownerSessionId,
      runInBackground: input.runInBackground && input.action !== 'sync_status',
      work: (progress, signal) =>
        dispatchOfficialStoreApi(input.storeId, {
          app: input.app,
          qualifications: input.qualifications,
          testPasswordPlaintext: input.testPasswordPlaintext,
          release: input.release,
          binary: input.binary,
          binaryBlob: input.binaryBlob,
          listings: input.listings,
          visuals: input.visuals,
          getBlob: input.getBlob,
          rolloutStrategy: input.rolloutStrategy,
          action: input.action,
          remoteAppId: input.profile?.remoteAppId || undefined,
          credentialSecret: input.credentialSecret!,
          fetchImpl: input.fetchImpl,
          runAltool: input.runAltool,
          progress,
          signal,
        }),
    })

    if (taskRes.mode === 'background') {
      return {
        storeId: input.storeId,
        deliveryMode: 'api',
        executedTier: 'api',
        remoteStatus: input.action === 'upload_draft' ? 'draft_uploaded' : 'in_review',
        jobId: taskRes.jobId,
        exportPath: stagedDir,
        consoleUrl,
        message: `${spec.name} 官方 API 传输任务已转入后台运行 (jobId=${taskRes.jobId})`,
      }
    }

    const outcome = taskRes.result!
    return {
      storeId: input.storeId,
      deliveryMode: 'api',
      executedTier: 'api',
      remoteStatus: outcome.remoteStatus,
      remoteSubmissionId: outcome.remoteSubmissionId,
      exportPath: stagedDir,
      consoleUrl,
      steps: outcome.steps,
      message: outcome.message,
    }
  }

  if (input.action === 'sync_status') {
    return {
      storeId: input.storeId,
      deliveryMode: input.deliveryMode,
      executedTier: input.deliveryMode,
      remoteStatus: 'not_submitted',
      consoleUrl,
      message: `${spec.name} 当前使用 ${input.deliveryMode === 'browser' ? '网页半自动' : '本地导出'} 模式，请在开发者后台核对状态并在工作台标记。`,
    }
  }

  // --- Tier 2: Browser Semi-Automated Form Filling (`ctx.browserUse` + Playbook) ---
  const stagedDir = input.exportBundleFn()
  if (input.deliveryMode === 'browser' && spec.supportedModes.includes('browser')) {
    const primaryListing =
      input.listings.find((l) => l.locale.startsWith('zh')) ?? input.listings[0] ?? null
    const playbook = buildStoreBrowserPlaybook({
      storeId: input.storeId,
      consoleUrlOverride: input.profile?.consoleUrl,
      app: input.app,
      qualifications: input.qualifications,
      release: input.release,
      binary: input.binary,
      binaryBlob: input.binaryBlob,
      listing: primaryListing,
      visuals: input.visuals,
      getBlob: input.getBlob,
      stagedExportDir: stagedDir,
    })

    const browserResult = await executeBrowserSemiAutoFlow({
      ctx: input.ctx,
      playbook,
      stagedExportDir: stagedDir,
    })

    return {
      storeId: input.storeId,
      deliveryMode: 'browser',
      executedTier: 'browser',
      remoteStatus:
        browserResult.status === 'filled_awaiting_human_submit'
          ? 'draft_uploaded'
          : 'not_submitted',
      browserResult,
      exportPath: stagedDir,
      consoleUrl: browserResult.portalUrl,
      message: browserResult.message,
    }
  }

  // --- Tier 3: Standard Local Bundle Export ---
  return {
    storeId: input.storeId,
    deliveryMode: 'export',
    executedTier: 'export',
    remoteStatus: 'not_submitted',
    exportPath: stagedDir,
    consoleUrl,
    message: `已成功导出 ${spec.name} 标准规格物料包至 ${stagedDir}`,
  }
}
