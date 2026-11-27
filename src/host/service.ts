import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import type {
  AppQualifications,
  AppRecord,
  DeliveryMode,
  LaunchPluginSettings,
  ListingFieldKey,
  MasterCopywriting,
  MediaBlob,
  PosterProject,
  PosterSlide,
  PreflightReport,
  ReleaseBinary,
  ReleaseRecord,
  RemoteReviewStatus,
  RolloutStrategy,
  StoreId,
  StoreListing,
  StoreProfile,
  StoreSubmission,
  StoreVisual,
  VisualSlotKind,
} from '../shared/types.js'
import {
  adaptMasterToStoreListings,
  diagnoseStoreRejection,
  generateComplianceSummary,
  generateMasterCopy,
  generatePosterCopySuggestions,
} from './ai/copywriting.js'
import { resolveActiveModel, type CordisLikeContext } from './ai/llm.js'
import type { LaunchConfig } from './config.js'
import { ContentAddressedBlobStore } from './db/blobs.js'
import { LaunchDatabase } from './db/database.js'
import { inspectAppPackage } from './parsers/inspector.js'
import { ALL_STORE_IDS, STORE_SPECS, validateListingAgainstSpec } from './specs/stores.js'
import { executeStoreDeliveryAction, type StorePushActionResult } from './stores/adapter.js'
import {
  buildStoreBrowserPlaybook,
  executeBrowserSemiAutoFlow,
  type BrowserAutomationResult,
  type StoreBrowserPlaybook,
} from './stores/browser-engine.js'
import type { FetchLike } from './stores/crypto-jobs.js'
import {
  exportStandardStoreBundles,
  resolveDefaultExportBaseDir,
  type ExportBundleResult,
} from './stores/exporter.js'
import { runReleasePreflight, selectBinaryForStore } from './stores/preflight.js'
import { maskSecret, SecretVault } from './vault/vault.js'
import { requestExternalImageGeneration } from './visual/image-gen.js'
import {
  renderPosterSlidePng,
  renderSolidOrResizedAssetPng,
} from './visual/poster-renderer.js'

const IMAGE_GEN_VAULT_REF = 'settings:image_gen_api_key'

export function resolvePluginDataDir(configDataDir: string): string {
  if (configDataDir.trim()) return resolve(configDataDir.trim())
  const dshHome = process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
  return join(dshHome, 'appkernia-launch')
}

export class AppKerniaLaunchService {
  readonly dataDir: string
  readonly db: LaunchDatabase
  readonly blobs: ContentAddressedBlobStore
  readonly vault: SecretVault
  private ctx: CordisLikeContext | null
  private config: LaunchConfig

  constructor(ctx: CordisLikeContext | null, config: LaunchConfig) {
    this.ctx = ctx
    this.config = config
    this.dataDir = resolvePluginDataDir(config.dataDir)
    mkdirSync(this.dataDir, { recursive: true })
    this.db = new LaunchDatabase(join(this.dataDir, 'launch.sqlite'))
    this.blobs = new ContentAddressedBlobStore(this.dataDir)
    this.vault = new SecretVault(this.dataDir)
  }

  updateContextAndConfig(ctx: CordisLikeContext | null, config: LaunchConfig): void {
    this.ctx = ctx
    this.config = config
  }

  close(): void {
    this.db.close()
  }

  // --- Settings & Model Status ---
  getSettings(): LaunchPluginSettings {
    const stored = this.db.getKv<{
      imageGenBaseUrl?: string
      imageGenModel?: string
      imageGenSize?: string
      exportRootDir?: string
      binaryStorageMode?: 'reference' | 'archive'
      defaultLocales?: string[]
    }>('settings', {})

    const envKey = this.config.imageGenApiKeyEnv
      ? (process.env[this.config.imageGenApiKeyEnv] ?? '').trim()
      : ''
    const vaultKey = this.vault.getSecret(IMAGE_GEN_VAULT_REF) ?? ''
    const effectiveKey = vaultKey || envKey

    return {
      imageGen: {
        baseUrl: stored.imageGenBaseUrl ?? this.config.imageGenBaseUrl,
        model: stored.imageGenModel ?? this.config.imageGenModel,
        hasApiKey: Boolean(effectiveKey),
        apiKeyMasked: maskSecret(effectiveKey),
        size: stored.imageGenSize ?? '1024x1024',
      },
      exportRootDir:
        stored.exportRootDir ||
        resolveDefaultExportBaseDir(this.config.exportRootDir, this.dataDir),
      binaryStorageMode: stored.binaryStorageMode ?? this.config.binaryStorageMode,
      defaultLocales: stored.defaultLocales ?? this.config.defaultLocales,
    }
  }

  updateSettings(patch: {
    imageGenBaseUrl?: string
    imageGenModel?: string
    imageGenApiKey?: string
    imageGenSize?: string
    exportRootDir?: string
    binaryStorageMode?: 'reference' | 'archive'
    defaultLocales?: string[]
  }): LaunchPluginSettings {
    const current = this.db.getKv<Record<string, unknown>>('settings', {})
    const next = { ...current }
    if (patch.imageGenBaseUrl !== undefined) next.imageGenBaseUrl = patch.imageGenBaseUrl.trim()
    if (patch.imageGenModel !== undefined) next.imageGenModel = patch.imageGenModel.trim()
    if (patch.imageGenSize !== undefined) next.imageGenSize = patch.imageGenSize.trim()
    if (patch.exportRootDir !== undefined) next.exportRootDir = patch.exportRootDir.trim()
    if (patch.binaryStorageMode !== undefined) next.binaryStorageMode = patch.binaryStorageMode
    if (Array.isArray(patch.defaultLocales) && patch.defaultLocales.length > 0) {
      next.defaultLocales = patch.defaultLocales
    }
    if (patch.imageGenApiKey !== undefined) {
      const trimmed = patch.imageGenApiKey.trim()
      if (trimmed) {
        this.vault.setSecret(IMAGE_GEN_VAULT_REF, trimmed)
      } else {
        this.vault.deleteSecret(IMAGE_GEN_VAULT_REF)
      }
    }
    this.db.setKv('settings', next)
    return this.getSettings()
  }

  private getEffectiveImageGenCredentials(): {
    baseUrl: string
    model: string
    apiKey: string
    size: string
  } {
    const s = this.getSettings()
    const envKey = this.config.imageGenApiKeyEnv
      ? (process.env[this.config.imageGenApiKeyEnv] ?? '').trim()
      : ''
    const apiKey = this.vault.getSecret(IMAGE_GEN_VAULT_REF) || envKey
    return {
      baseUrl: s.imageGen.baseUrl,
      model: s.imageGen.model,
      apiKey,
      size: s.imageGen.size,
    }
  }

  // --- Full Snapshot for Web UI ---
  getWorkspaceSnapshot(selectedAppId?: string, selectedReleaseId?: string) {
    const apps = this.db.listApps()
    const activeApp =
      (selectedAppId ? apps.find((a) => a.id === selectedAppId) : null) ?? apps[0] ?? null
    const releases = activeApp ? this.db.listReleases(activeApp.id) : []
    const activeRelease =
      (selectedReleaseId ? releases.find((r) => r.id === selectedReleaseId) : null) ??
      releases[0] ??
      null

    const qualifications = activeApp ? this.db.getQualifications(activeApp.id) : null
    const storeProfiles = activeApp ? this.db.listStoreProfiles(activeApp.id) : []
    const binaries = activeRelease ? this.db.listReleaseBinaries(activeRelease.id) : []
    const masterCopy = activeRelease ? this.db.listMasterCopywriting(activeRelease.id) : []
    const listings = activeRelease ? this.db.listStoreListings(activeRelease.id) : []
    const posterProjects = activeRelease ? this.db.listPosterProjects(activeRelease.id) : []
    const visuals = activeRelease ? this.db.listStoreVisuals(activeRelease.id) : []
    const submissions = activeRelease ? this.db.listStoreSubmissions(activeRelease.id) : []
    const preflight =
      activeApp && activeRelease && qualifications
        ? this.preflightRelease(activeRelease.id)
        : null

    const blobIds = new Set<string>()
    if (activeApp?.iconBlobId) blobIds.add(activeApp.iconBlobId)
    if (qualifications?.copyrightBlobId) blobIds.add(qualifications.copyrightBlobId)
    for (const id of qualifications?.licenseBlobIds ?? []) blobIds.add(id)
    for (const b of binaries) {
      blobIds.add(b.blobId)
      if (b.iconBlobId) blobIds.add(b.iconBlobId)
    }
    for (const p of posterProjects) {
      if (p.featureGraphicBgBlobId) blobIds.add(p.featureGraphicBgBlobId)
      for (const s of p.slides) {
        if (s.rawScreenshotBlobId) blobIds.add(s.rawScreenshotBlobId)
        if (s.backgroundBlobId) blobIds.add(s.backgroundBlobId)
      }
    }
    for (const v of visuals) blobIds.add(v.blobId)

    const blobs: Record<string, MediaBlob> = {}
    for (const id of blobIds) {
      const b = this.db.getBlob(id)
      if (b) blobs[id] = b
    }

    const activeModel = resolveActiveModel(this.ctx)
    return {
      model: activeModel,
      settings: this.getSettings(),
      storeSpecs: STORE_SPECS,
      apps,
      activeApp,
      qualifications,
      storeProfiles,
      releases,
      activeRelease,
      binaries,
      masterCopy,
      listings,
      posterProjects,
      visuals,
      submissions,
      preflight,
      blobs,
    }
  }

  // --- App & Qualifications Management ---
  upsertAppAndQualifications(input: {
    id?: string
    name: string
    primaryBundleId?: string
    primaryPackageName?: string
    repoPath?: string
    category?: string
    iconBlobId?: string | null
    qualifications?: Partial<{
      icpFilingNo: string
      copyrightBlobId: string | null
      licenseBlobIds: string[]
      privacyPolicyUrl: string
      supportUrl: string
      marketingUrl: string
      testAccount: string
      testPassword: string
      extraNotes: string
    }>
  }): { app: AppRecord; qualifications: AppQualifications } {
    const app = this.db.upsertApp(input)
    let qualifications = this.db.getQualifications(app.id)
    if (input.qualifications) {
      const { testPassword, ...rest } = input.qualifications
      let testPasswordRef: string | null | undefined
      if (testPassword !== undefined) {
        if (testPassword.trim()) {
          const ref = `qual_pwd:${app.id}`
          this.vault.setSecret(ref, testPassword.trim())
          testPasswordRef = ref
        } else {
          this.vault.deleteSecret(`qual_pwd:${app.id}`)
          testPasswordRef = null
        }
      }
      qualifications = this.db.upsertQualifications(app.id, {
        ...rest,
        ...(testPasswordRef !== undefined ? { testPasswordRef } : {}),
      })
    }
    return { app, qualifications }
  }

  upsertStoreProfileWithCredential(input: {
    appId: string
    storeId: StoreId
    enabled?: boolean
    preferredMode?: DeliveryMode
    remoteAppId?: string
    credentialSecret?: string
    consoleUrl?: string
  }): StoreProfile {
    let credentialRef: string | null | undefined
    let credentialMasked: string | undefined
    if (input.credentialSecret !== undefined) {
      const refId = `store_cred:${input.appId}:${input.storeId}`
      if (input.credentialSecret.trim()) {
        const stored = this.vault.setSecret(refId, input.credentialSecret.trim())
        credentialRef = stored.refId
        credentialMasked = stored.masked
      } else {
        this.vault.deleteSecret(refId)
        credentialRef = null
        credentialMasked = ''
      }
    }
    return this.db.upsertStoreProfile({
      appId: input.appId,
      storeId: input.storeId,
      enabled: input.enabled,
      preferredMode: input.preferredMode,
      remoteAppId: input.remoteAppId,
      credentialRef,
      credentialMasked,
      consoleUrl: input.consoleUrl,
    })
  }

  // --- Release & Binary Ingestion ---
  async createOrSelectRelease(input: {
    appId: string
    versionName: string
    buildNumber?: number
    gitRange?: string
    binaryPaths?: Array<{ filePath: string; storeOverride?: StoreId | null }>
  }): Promise<{ release: ReleaseRecord; binaries: ReleaseBinary[] }> {
    let release = this.db.createRelease({
      appId: input.appId,
      versionName: input.versionName,
      buildNumber: input.buildNumber ?? 1,
      gitRange: input.gitRange ?? '',
    })

    if (Array.isArray(input.binaryPaths)) {
      for (const item of input.binaryPaths) {
        await this.attachBinaryFileToRelease({
          releaseId: release.id,
          filePath: item.filePath,
          storeOverride: item.storeOverride ?? null,
        })
      }
      release = this.db.getRelease(release.id)!
    }

    return {
      release,
      binaries: this.db.listReleaseBinaries(release.id),
    }
  }

  async attachBinaryFileToRelease(params: {
    releaseId: string
    filePath: string
    storeOverride?: StoreId | null
  }): Promise<ReleaseBinary> {
    const release = this.db.getRelease(params.releaseId)
    if (!release) throw new Error(`版本不存在: ${params.releaseId}`)
    const app = this.db.getApp(release.appId)
    if (!app) throw new Error(`应用不存在: ${release.appId}`)

    const settings = this.getSettings()
    const storageMode = settings.binaryStorageMode === 'archive' ? 'managed' : 'reference'
    const blobInput = await this.blobs.ingestFile(params.filePath, storageMode)
    const binBlob = this.db.upsertBlob(blobInput)

    const inspected = inspectAppPackage(binBlob.filePath)

    let iconBlobId: string | null = null
    if (inspected.iconBuffer) {
      const iconBlob = this.db.upsertBlob(
        this.blobs.ingestBuffer(inspected.iconBuffer, `${app.name}-icon.png`, 'image/png'),
      )
      iconBlobId = iconBlob.id
      if (!app.iconBlobId) {
        this.db.upsertApp({ id: app.id, name: app.name, iconBlobId })
      }
    }

    // Backfill bundleId / packageName on AppRecord if still blank
    if (inspected.platform === 'ios' && !app.primaryBundleId && inspected.packageIdentifier) {
      this.db.upsertApp({
        id: app.id,
        name: app.name,
        primaryBundleId: inspected.packageIdentifier,
      })
    } else if (
      inspected.platform !== 'ios' &&
      !app.primaryPackageName &&
      inspected.packageIdentifier
    ) {
      this.db.upsertApp({
        id: app.id,
        name: app.name,
        primaryPackageName: inspected.packageIdentifier,
      })
    }

    const binaryRecord = this.db.upsertReleaseBinary({
      releaseId: release.id,
      platform: inspected.platform,
      storeOverride: params.storeOverride ?? null,
      blobId: binBlob.id,
      packageIdentifier: inspected.packageIdentifier,
      versionName: inspected.versionName,
      versionCode: inspected.versionCode,
      minSdk: inspected.minSdk,
      iconBlobId,
      metadata: {
        appName: inspected.appName || undefined,
        permissions: inspected.permissions.map((p) => p.name),
        abis: inspected.abis,
        usageDescriptions: inspected.usageDescriptions,
      },
    })

    // Merge permissions across all binaries attached to this release
    const allBinaries = this.db.listReleaseBinaries(release.id)
    const mergedPerms = [...release.parsedPermissions]
    for (const perm of inspected.permissions) {
      if (!mergedPerms.some((p) => p.name === perm.name && p.platform === perm.platform)) {
        mergedPerms.push(perm)
      }
    }
    const parsedBuild = Number.parseInt(inspected.versionCode, 10)
    this.db.updateRelease(release.id, {
      versionName:
        allBinaries.length === 1 && inspected.versionName
          ? inspected.versionName
          : release.versionName,
      buildNumber:
        allBinaries.length === 1 && Number.isFinite(parsedBuild) && parsedBuild > 0
          ? parsedBuild
          : release.buildNumber,
      parsedPermissions: mergedPerms,
    })

    return binaryRecord
  }

  ingestUploadedBuffer(buffer: Buffer, originalName: string, mimeOverride?: string): MediaBlob {
    const item = this.blobs.ingestBuffer(buffer, originalName, mimeOverride)
    return this.db.upsertBlob(item)
  }

  // --- AI Copywriting & Store Adaptation ---
  async generateAndDeriveCopywriting(params: {
    releaseId: string
    locales?: string[]
    stores?: StoreId[]
    productBrief?: string
    highlightFeatures?: string[]
    runComplianceCheck?: boolean
    signal?: AbortSignal
  }): Promise<{
    engine: string
    masters: MasterCopywriting[]
    listings: StoreListing[]
    release: ReleaseRecord
  }> {
    const release = this.db.getRelease(params.releaseId)
    if (!release) throw new Error(`发布版本不存在: ${params.releaseId}`)
    const app = this.db.getApp(release.appId)
    if (!app) throw new Error(`应用不存在: ${release.appId}`)
    const qualifications = this.db.getQualifications(app.id)

    const settings = this.getSettings()
    const targetLocales =
      params.locales && params.locales.length > 0 ? params.locales : settings.defaultLocales

    let updatedRelease = release
    if (params.runComplianceCheck !== false) {
      const compliance = await generateComplianceSummary(this.ctx, {
        app,
        release,
        qualifications,
        signal: params.signal,
      })
      updatedRelease = this.db.updateRelease(release.id, { complianceSummary: compliance })
    }

    const masters: MasterCopywriting[] = []
    const existingListings = this.db.listStoreListings(release.id)
    const updatedListings: StoreListing[] = []
    let usedEngine = 'local-template'

    for (const locale of targetLocales) {
      const { copy, engine } = await generateMasterCopy(this.ctx, {
        app,
        release: updatedRelease,
        locale,
        productBrief: params.productBrief,
        highlightFeatures: params.highlightFeatures,
        signal: params.signal,
      })
      usedEngine = engine
      const savedMaster = this.db.upsertMasterCopywriting(copy)
      masters.push(savedMaster)

      const derived = adaptMasterToStoreListings({
        master: savedMaster,
        stores: params.stores,
        existingListings,
        complianceReviewerNotes: updatedRelease.complianceSummary?.reviewerNotesDraft,
      })
      for (const row of derived) {
        updatedListings.push(this.db.upsertStoreListing(row))
      }
    }

    return {
      engine: usedEngine,
      masters,
      listings: updatedListings,
      release: updatedRelease,
    }
  }

  saveMasterAndReAdapt(
    input: Omit<MasterCopywriting, 'id' | 'updatedAt'>,
    stores?: StoreId[],
  ): { master: MasterCopywriting; listings: StoreListing[] } {
    const master = this.db.upsertMasterCopywriting(input)
    const release = this.db.getRelease(input.releaseId)
    const existingListings = this.db.listStoreListings(input.releaseId)
    const derived = adaptMasterToStoreListings({
      master,
      stores,
      existingListings,
      complianceReviewerNotes: release?.complianceSummary?.reviewerNotesDraft,
    })
    const listings = derived.map((d) => this.db.upsertStoreListing(d))
    return { master, listings }
  }

  updateStoreListingManual(input: {
    releaseId: string
    storeId: StoreId
    locale: string
    patch: Partial<
      Pick<
        StoreListing,
        | 'appTitle'
        | 'subtitleOrShortDesc'
        | 'promotionalText'
        | 'fullDescription'
        | 'releaseNotes'
        | 'keywords'
        | 'reviewNotes'
      >
    >
    toggleLockField?: ListingFieldKey
    autoLockEditedFields?: boolean
  }): StoreListing {
    const existing =
      this.db
        .listStoreListings(input.releaseId)
        .find((l) => l.storeId === input.storeId && l.locale === input.locale) ?? {
        releaseId: input.releaseId,
        storeId: input.storeId,
        locale: input.locale,
        appTitle: '',
        subtitleOrShortDesc: '',
        promotionalText: '',
        fullDescription: '',
        releaseNotes: '',
        keywords: '',
        reviewNotes: '',
        lockedFields: [] as ListingFieldKey[],
        validationWarnings: [],
      }

    const lockedSet = new Set<ListingFieldKey>(existing.lockedFields)
    if (input.autoLockEditedFields !== false) {
      for (const key of Object.keys(input.patch) as ListingFieldKey[]) {
        lockedSet.add(key)
      }
    }
    if (input.toggleLockField) {
      if (lockedSet.has(input.toggleLockField)) lockedSet.delete(input.toggleLockField)
      else lockedSet.add(input.toggleLockField)
    }

    const merged = {
      releaseId: input.releaseId,
      storeId: input.storeId,
      locale: input.locale,
      appTitle: input.patch.appTitle ?? existing.appTitle,
      subtitleOrShortDesc: input.patch.subtitleOrShortDesc ?? existing.subtitleOrShortDesc,
      promotionalText: input.patch.promotionalText ?? existing.promotionalText,
      fullDescription: input.patch.fullDescription ?? existing.fullDescription,
      releaseNotes: input.patch.releaseNotes ?? existing.releaseNotes,
      keywords: input.patch.keywords ?? existing.keywords,
      reviewNotes: input.patch.reviewNotes ?? existing.reviewNotes,
      lockedFields: [...lockedSet],
    }
    const validationWarnings = validateListingAgainstSpec(merged)
    return this.db.upsertStoreListing({
      ...merged,
      validationWarnings,
    })
  }

  // --- Poster Studio & Visual Generation ---
  async composeAndRenderPosters(params: {
    releaseId: string
    locale: string
    rawScreenshotBlobIds?: string[]
    slidesOverride?: PosterSlide[]
    autoSuggestCopy?: boolean
    generateFeatureGraphicAi?: boolean
    featureGraphicPrompt?: string
    signal?: AbortSignal
  }): Promise<{ project: PosterProject; visuals: StoreVisual[] }> {
    const release = this.db.getRelease(params.releaseId)
    if (!release) throw new Error(`版本不存在: ${params.releaseId}`)
    const app = this.db.getApp(release.appId)
    if (!app) throw new Error(`应用不存在: ${release.appId}`)

    const existingProj = this.db
      .listPosterProjects(release.id)
      .find((p) => p.locale === params.locale)

    const paletteBank = [
      { bgStartColor: '#0f172a', bgEndColor: '#2563eb', accentColor: '#60a5fa' },
      { bgStartColor: '#1e1b4b', bgEndColor: '#4f46e5', accentColor: '#818cf8' },
      { bgStartColor: '#042f2e', bgEndColor: '#0d9488', accentColor: '#2dd4bf' },
      { bgStartColor: '#172554', bgEndColor: '#0284c7', accentColor: '#38bdf8' },
      { bgStartColor: '#27272a', bgEndColor: '#3f3f46', accentColor: '#a1a1aa' },
    ]

    let slides: PosterSlide[] = params.slidesOverride ?? existingProj?.slides ?? []
    if (params.rawScreenshotBlobIds && params.rawScreenshotBlobIds.length > 0) {
      slides = params.rawScreenshotBlobIds.map((blobId, idx) => {
        const prev = slides[idx]
        const pal = paletteBank[idx % paletteBank.length]
        return {
          id: prev?.id ?? `slide_${randomUUID().slice(0, 6)}`,
          order: idx,
          rawScreenshotBlobId: blobId,
          headline: prev?.headline ?? '',
          subheadline: prev?.subheadline ?? '',
          badgeText: prev?.badgeText ?? '',
          layout: prev?.layout ?? 'center-device',
          accentColor: prev?.accentColor ?? pal.accentColor,
          bgStartColor: prev?.bgStartColor ?? pal.bgStartColor,
          bgEndColor: prev?.bgEndColor ?? pal.bgEndColor,
          backgroundBlobId: prev?.backgroundBlobId ?? null,
          deviceFrame: prev?.deviceFrame ?? 'iphone',
        }
      })
    }
    if (slides.length === 0) {
      slides = Array.from({ length: 4 }, (_, idx) => {
        const pal = paletteBank[idx % paletteBank.length]
        return {
          id: `slide_${randomUUID().slice(0, 6)}`,
          order: idx,
          rawScreenshotBlobId: null,
          headline: '',
          subheadline: '',
          badgeText: '',
          layout: 'center-device',
          accentColor: pal.accentColor,
          bgStartColor: pal.bgStartColor,
          bgEndColor: pal.bgEndColor,
          backgroundBlobId: null,
          deviceFrame: 'iphone',
        }
      })
    }

    if (params.autoSuggestCopy !== false || slides.some((s) => !s.headline)) {
      const master =
        this.db.listMasterCopywriting(release.id).find((m) => m.locale === params.locale) ?? null
      const suggestions = await generatePosterCopySuggestions(this.ctx, {
        app,
        master,
        slideCount: slides.length,
        locale: params.locale,
        signal: params.signal,
      })
      slides = slides.map((s, idx) => ({
        ...s,
        headline: params.autoSuggestCopy ? suggestions[idx].headline : s.headline || suggestions[idx].headline,
        subheadline: params.autoSuggestCopy
          ? suggestions[idx].subheadline
          : s.subheadline || suggestions[idx].subheadline,
        badgeText: params.autoSuggestCopy
          ? suggestions[idx].badgeText
          : s.badgeText || suggestions[idx].badgeText,
      }))
    }

    let featureGraphicBgBlobId = existingProj?.featureGraphicBgBlobId ?? null
    const fgPrompt =
      params.featureGraphicPrompt ??
      existingProj?.featureGraphicPrompt ??
      `Modern minimalist abstract tech banner background for mobile app "${app.name}", smooth gradient lighting, clean composition, no text, no letters, high aesthetic quality.`

    if (params.generateFeatureGraphicAi) {
      const imgCreds = this.getEffectiveImageGenCredentials()
      const { buffer } = await requestExternalImageGeneration(imgCreds, fgPrompt, params.signal)
      const bgBlob = this.db.upsertBlob(
        this.blobs.ingestBuffer(buffer, `feature-bg-${params.locale}.png`),
      )
      featureGraphicBgBlobId = bgBlob.id
    }

    const master =
      this.db.listMasterCopywriting(release.id).find((m) => m.locale === params.locale) ?? null
    const project = this.db.upsertPosterProject({
      releaseId: release.id,
      locale: params.locale,
      slides,
      featureGraphicPrompt: fgPrompt,
      featureGraphicTitle: existingProj?.featureGraphicTitle || master?.appTitle || app.name,
      featureGraphicSubtitle: existingProj?.featureGraphicSubtitle || master?.subtitle || '',
      featureGraphicBgBlobId,
    })

    // Render standard shared visual slots on Host (iPhone 6.9" 1320x2868 + Android 1080x1920 + Feature Graphic 1024x500 + Icons)
    const targetSlots: Array<{ slotKind: VisualSlotKind; width: number; height: number }> = [
      { slotKind: 'iphone_69', width: 1320, height: 2868 },
      { slotKind: 'phone_1080x1920', width: 1080, height: 1920 },
    ]

    for (const slot of targetSlots) {
      this.db.deleteStoreVisualsBySlot(release.id, params.locale, slot.slotKind)
      for (let i = 0; i < project.slides.length; i++) {
        const slide = project.slides[i]
        const rawBlob = this.db.getBlob(slide.rawScreenshotBlobId)
        const bgBlob = this.db.getBlob(slide.backgroundBlobId)
        const screenshotBuf =
          rawBlob && existsSync(rawBlob.filePath) ? readFileSync(rawBlob.filePath) : null
        const backgroundBuf =
          bgBlob && existsSync(bgBlob.filePath) ? readFileSync(bgBlob.filePath) : null

        const pngBuf = renderPosterSlidePng({
          width: slot.width,
          height: slot.height,
          slide: {
            ...slide,
            deviceFrame:
              slot.slotKind === 'phone_1080x1920' && slide.deviceFrame === 'iphone'
                ? 'android'
                : slide.deviceFrame,
          },
          screenshotBuf,
          backgroundBuf,
        })
        const outBlob = this.db.upsertBlob(
          this.blobs.ingestBuffer(
            pngBuf,
            `${slot.slotKind}-${params.locale}-${i + 1}.png`,
            'image/png',
          ),
        )
        this.db.upsertStoreVisual({
          releaseId: release.id,
          storeId: 'shared',
          locale: params.locale,
          slotKind: slot.slotKind,
          slideOrder: i,
          blobId: outBlob.id,
          width: slot.width,
          height: slot.height,
        })
      }
    }

    // Feature Graphic 1024x500
    const fgSourceBlob = this.db.getBlob(project.featureGraphicBgBlobId)
    const fgSourceBuf =
      fgSourceBlob && existsSync(fgSourceBlob.filePath) ? readFileSync(fgSourceBlob.filePath) : null
    const fgPng = renderSolidOrResizedAssetPng({
      sourceBuf: fgSourceBuf,
      width: 1024,
      height: 500,
      bgStartHex: project.slides[0]?.bgStartColor || '#1e293b',
      bgEndHex: project.slides[0]?.bgEndColor || '#2563eb',
    })
    const fgOutBlob = this.db.upsertBlob(
      this.blobs.ingestBuffer(fgPng, `feature-graphic-${params.locale}.png`, 'image/png'),
    )
    this.db.upsertStoreVisual({
      releaseId: release.id,
      storeId: 'shared',
      locale: params.locale,
      slotKind: 'feature_graphic',
      slideOrder: 0,
      blobId: fgOutBlob.id,
      width: 1024,
      height: 500,
    })

    // Normalize 1024x1024 alpha-free App Icon if app has an icon
    if (app.iconBlobId) {
      const rawIcon = this.db.getBlob(app.iconBlobId)
      if (rawIcon && existsSync(rawIcon.filePath)) {
        const opaqueIcon = renderSolidOrResizedAssetPng({
          sourceBuf: readFileSync(rawIcon.filePath),
          width: 1024,
          height: 1024,
        })
        const iconBlob = this.db.upsertBlob(
          this.blobs.ingestBuffer(opaqueIcon, 'icon-1024-opaque.png', 'image/png'),
        )
        this.db.upsertStoreVisual({
          releaseId: release.id,
          storeId: 'shared',
          locale: params.locale,
          slotKind: 'icon',
          slideOrder: 0,
          blobId: iconBlob.id,
          width: 1024,
          height: 1024,
        })
      }
    }

    return {
      project,
      visuals: this.db.listStoreVisuals(release.id),
    }
  }

  async generateAiImageAsset(params: {
    prompt: string
    targetKind: 'icon' | 'feature_graphic' | 'poster_bg'
    releaseId?: string
    locale?: string
    slideIndex?: number
    signal?: AbortSignal
  }): Promise<MediaBlob> {
    const creds = this.getEffectiveImageGenCredentials()
    const styledPrompt =
      params.targetKind === 'icon'
        ? `Minimalist modern iOS/Android mobile app icon, centered geometric emblem, clean vibrant gradient, rounded aesthetic, no text, no letters: ${params.prompt}`
        : params.targetKind === 'feature_graphic'
          ? `Wide 2:1 Google Play feature graphic banner illustration, modern tech aesthetic, clean composition, no text, no letters: ${params.prompt}`
          : `Subtle abstract gradient background texture for mobile app showcase poster, calm lighting, no text, no letters: ${params.prompt}`

    const { buffer } = await requestExternalImageGeneration(creds, styledPrompt, params.signal)
    const targetDims =
      params.targetKind === 'icon'
        ? { w: 1024, h: 1024 }
        : params.targetKind === 'feature_graphic'
          ? { w: 1024, h: 500 }
          : { w: 1320, h: 2868 }

    const normalized = renderSolidOrResizedAssetPng({
      sourceBuf: buffer,
      width: targetDims.w,
      height: targetDims.h,
    })
    const blob = this.db.upsertBlob(
      this.blobs.ingestBuffer(normalized, `ai-${params.targetKind}.png`, 'image/png'),
    )

    if (params.releaseId) {
      const release = this.db.getRelease(params.releaseId)
      if (release) {
        const loc = params.locale || 'zh-CN'
        if (params.targetKind === 'icon') {
          const app = this.db.getApp(release.appId)
          if (app) this.db.upsertApp({ id: app.id, name: app.name, iconBlobId: blob.id })
          this.db.upsertStoreVisual({
            releaseId: release.id,
            storeId: 'shared',
            locale: loc,
            slotKind: 'icon',
            slideOrder: 0,
            blobId: blob.id,
            width: 1024,
            height: 1024,
          })
        } else if (params.targetKind === 'feature_graphic') {
          this.db.upsertStoreVisual({
            releaseId: release.id,
            storeId: 'shared',
            locale: loc,
            slotKind: 'feature_graphic',
            slideOrder: 0,
            blobId: blob.id,
            width: 1024,
            height: 500,
          })
        } else if (params.targetKind === 'poster_bg' && params.slideIndex !== undefined) {
          const proj = this.db.listPosterProjects(release.id).find((p) => p.locale === loc)
          if (proj && proj.slides[params.slideIndex]) {
            proj.slides[params.slideIndex].backgroundBlobId = blob.id
            this.db.upsertPosterProject(proj)
          }
        }
      }
    }

    return blob
  }

  // --- Preflight, Export & Store Push ---
  preflightRelease(releaseId: string, stores?: StoreId[]): PreflightReport {
    const release = this.db.getRelease(releaseId)
    if (!release) throw new Error(`发布版本不存在: ${releaseId}`)
    const app = this.db.getApp(release.appId)
    if (!app) throw new Error(`应用不存在: ${release.appId}`)
    const qualifications = this.db.getQualifications(app.id)

    return runReleasePreflight({
      app,
      qualifications,
      release,
      binaries: this.db.listReleaseBinaries(releaseId),
      listings: this.db.listStoreListings(releaseId),
      visuals: this.db.listStoreVisuals(releaseId),
      getBlob: (id) => this.db.getBlob(id),
      stores,
    })
  }

  exportBundles(params: {
    releaseId: string
    stores?: StoreId[]
    outputDir?: string
    copyBinaries?: boolean
  }): ExportBundleResult {
    const release = this.db.getRelease(params.releaseId)
    if (!release) throw new Error(`发布版本不存在: ${params.releaseId}`)
    const app = this.db.getApp(release.appId)
    if (!app) throw new Error(`应用不存在: ${release.appId}`)
    const qualifications = this.db.getQualifications(app.id)
    const preflight = this.preflightRelease(params.releaseId, params.stores)
    const settings = this.getSettings()
    const baseExportDir = params.outputDir?.trim()
      ? resolve(params.outputDir.trim())
      : settings.exportRootDir

    const exported = exportStandardStoreBundles({
      baseExportDir,
      copyBinaries: params.copyBinaries ?? false,
      app,
      qualifications,
      release,
      binaries: this.db.listReleaseBinaries(params.releaseId),
      listings: this.db.listStoreListings(params.releaseId),
      visuals: this.db.listStoreVisuals(params.releaseId),
      preflight,
      getBlob: (id) => this.db.getBlob(id),
      stores: params.stores,
    })

    for (const item of exported.exportedStores) {
      this.db.upsertStoreSubmission({
        releaseId: params.releaseId,
        storeId: item.storeId,
        exportPath: item.dir,
        appendLog: {
          level: 'info',
          message: `已导出标准合规物料包 (${item.filesWritten} 个文件) 至 ${item.dir}`,
        },
      })
    }

    return exported
  }

  async pushToStores(params: {
    releaseId: string
    stores?: StoreId[]
    action: 'upload_draft' | 'submit_review' | 'rollout_production' | 'sync_status'
    deliveryModeOverride?: DeliveryMode
    rolloutStrategy?: RolloutStrategy
    fetchImpl?: FetchLike
    runAltool?: boolean
    runInBackground?: boolean
    ownerSessionId?: string
  }): Promise<{ results: StorePushActionResult[]; submissions: StoreSubmission[] }> {
    const release = this.db.getRelease(params.releaseId)
    if (!release) throw new Error(`发布版本不存在: ${params.releaseId}`)
    const app = this.db.getApp(release.appId)
    if (!app) throw new Error(`应用不存在: ${release.appId}`)
    const qualifications = this.db.getQualifications(app.id)
    const pwdRef = this.db.getQualificationPasswordRef(app.id)
    const testPasswordPlaintext = pwdRef ? this.vault.getSecret(pwdRef) : null

    const allBinaries = this.db.listReleaseBinaries(release.id)
    const allListings = this.db.listStoreListings(release.id)
    const allVisuals = this.db.listStoreVisuals(release.id)
    const profiles = this.db.listStoreProfiles(release.appId)
    const targetStores = params.stores && params.stores.length > 0 ? params.stores : ALL_STORE_IDS
    const results: StorePushActionResult[] = []

    for (const storeId of targetStores) {
      const profile = profiles.find((p) => p.storeId === storeId) ?? null
      const existingSub =
        this.db.listStoreSubmissions(release.id).find((s) => s.storeId === storeId) ?? null
      const mode =
        params.deliveryModeOverride ??
        profile?.preferredMode ??
        existingSub?.deliveryMode ??
        'export'
      const rollout =
        params.rolloutStrategy ??
        existingSub?.rolloutStrategy ?? { mode: 'immediate', rolloutPercent: 100 }
      const secret = profile?.credentialRef ? this.vault.getSecret(profile.credentialRef) : null

      const matchedBin = selectBinaryForStore(allBinaries, storeId)
      const matchedBinBlob = matchedBin ? this.db.getBlob(matchedBin.blobId) : null
      const storeListings = allListings.filter((l) => l.storeId === storeId)

      const res = await executeStoreDeliveryAction({
        ctx: this.ctx,
        storeId,
        action: params.action,
        deliveryMode: mode,
        profile,
        credentialSecret: secret,
        rolloutStrategy: rollout,
        app,
        qualifications,
        testPasswordPlaintext,
        release,
        binary: matchedBin,
        binaryBlob: matchedBinBlob,
        listings: storeListings,
        visuals: allVisuals,
        getBlob: (id) => this.db.getBlob(id),
        exportBundleFn: () => {
          const out = this.exportBundles({ releaseId: release.id, stores: [storeId] })
          return out.exportedStores[0]?.dir ?? out.exportRoot
        },
        fetchImpl: params.fetchImpl,
        runAltool: params.runAltool,
        runInBackground: params.runInBackground,
        ownerSessionId: params.ownerSessionId,
      })

      this.db.upsertStoreSubmission({
        releaseId: release.id,
        storeId,
        deliveryMode: mode,
        rolloutStrategy: rollout,
        remoteStatus:
          params.action === 'sync_status' && res.executedTier !== 'api' && existingSub
            ? existingSub.remoteStatus
            : res.remoteStatus,
        remoteSubmissionId: res.remoteSubmissionId ?? existingSub?.remoteSubmissionId ?? '',
        exportPath: res.exportPath ?? existingSub?.exportPath ?? '',
        appendLog: { level: 'info', message: res.message },
        syncedNow: true,
      })

      results.push(res)
    }

    return {
      results,
      submissions: this.db.listStoreSubmissions(release.id),
    }
  }

  async runBrowserAssist(params: {
    releaseId: string
    storeId: StoreId
    locale?: string
  }): Promise<{ playbook: StoreBrowserPlaybook; automation: BrowserAutomationResult }> {
    const release = this.db.getRelease(params.releaseId)
    if (!release) throw new Error(`发布版本不存在: ${params.releaseId}`)
    const app = this.db.getApp(release.appId)
    if (!app) throw new Error(`应用不存在: ${release.appId}`)
    const qualifications = this.db.getQualifications(app.id)
    const profile =
      this.db.listStoreProfiles(app.id).find((p) => p.storeId === params.storeId) ?? null
    const allBinaries = this.db.listReleaseBinaries(release.id)
    const matchedBin = selectBinaryForStore(allBinaries, params.storeId)
    const matchedBinBlob = matchedBin ? this.db.getBlob(matchedBin.blobId) : null

    const storeListings = this.db
      .listStoreListings(release.id)
      .filter((l) => l.storeId === params.storeId)
    const listing =
      (params.locale ? storeListings.find((l) => l.locale === params.locale) : null) ??
      storeListings.find((l) => l.locale.startsWith('zh')) ??
      storeListings[0] ??
      null

    const exported = this.exportBundles({ releaseId: release.id, stores: [params.storeId] })
    const stagedDir = exported.exportedStores[0]?.dir ?? exported.exportRoot

    const playbook = buildStoreBrowserPlaybook({
      storeId: params.storeId,
      consoleUrlOverride: profile?.consoleUrl,
      app,
      qualifications,
      release,
      binary: matchedBin,
      binaryBlob: matchedBinBlob,
      listing,
      visuals: this.db.listStoreVisuals(release.id),
      getBlob: (id) => this.db.getBlob(id),
      stagedExportDir: stagedDir,
    })

    const automation = await executeBrowserSemiAutoFlow({
      ctx: this.ctx,
      playbook,
      stagedExportDir: stagedDir,
    })

    this.db.upsertStoreSubmission({
      releaseId: release.id,
      storeId: params.storeId,
      deliveryMode: 'browser',
      remoteStatus:
        automation.status === 'filled_awaiting_human_submit' ? 'draft_uploaded' : undefined,
      exportPath: stagedDir,
      appendLog: { level: 'info', message: automation.message },
      syncedNow: true,
    })

    return { playbook, automation }
  }

  updateSubmissionStatusManual(params: {
    releaseId: string
    storeId: StoreId
    remoteStatus?: RemoteReviewStatus
    rejectionReason?: string
    deliveryMode?: DeliveryMode
    rolloutStrategy?: RolloutStrategy
  }): StoreSubmission {
    return this.db.upsertStoreSubmission({
      releaseId: params.releaseId,
      storeId: params.storeId,
      remoteStatus: params.remoteStatus,
      rejectionReason: params.rejectionReason,
      deliveryMode: params.deliveryMode,
      rolloutStrategy: params.rolloutStrategy,
      appendLog: {
        level: params.remoteStatus === 'rejected' ? 'warn' : 'info',
        message: `状态更新为 ${params.remoteStatus ?? '已修改配置'}${params.rejectionReason ? `：${params.rejectionReason.slice(0, 80)}` : ''}`,
      },
      syncedNow: true,
    })
  }

  async diagnoseAndSaveRejection(params: {
    releaseId: string
    storeId: StoreId
    rejectionReason: string
    locale?: string
    applySuggestedPatch?: boolean
    signal?: AbortSignal
  }): Promise<{ submission: StoreSubmission; updatedListing?: StoreListing }> {
    const release = this.db.getRelease(params.releaseId)
    if (!release) throw new Error(`发布版本不存在: ${params.releaseId}`)
    const app = this.db.getApp(release.appId)
    if (!app) throw new Error(`应用不存在: ${release.appId}`)
    const qualifications = this.db.getQualifications(app.id)
    const listings = this.db.listStoreListings(release.id).filter((l) => l.storeId === params.storeId)
    const targetListing =
      (params.locale ? listings.find((l) => l.locale === params.locale) : listings[0]) ?? null

    const diagnosis = await diagnoseStoreRejection(this.ctx, {
      app,
      storeId: params.storeId,
      rejectionReason: params.rejectionReason,
      listing: targetListing,
      qualifications,
      signal: params.signal,
    })

    const submission = this.db.upsertStoreSubmission({
      releaseId: release.id,
      storeId: params.storeId,
      remoteStatus: 'rejected',
      rejectionReason: params.rejectionReason,
      aiDiagnosis: diagnosis,
      appendLog: {
        level: 'warn',
        message: `已完成拒审 AI 诊断：${diagnosis.summary}`,
      },
      syncedNow: true,
    })

    let updatedListing: StoreListing | undefined
    if (params.applySuggestedPatch && diagnosis.suggestedListingPatch && targetListing) {
      updatedListing = this.updateStoreListingManual({
        releaseId: release.id,
        storeId: params.storeId,
        locale: targetListing.locale,
        patch: diagnosis.suggestedListingPatch,
      })
    }

    return { submission, updatedListing }
  }
}
