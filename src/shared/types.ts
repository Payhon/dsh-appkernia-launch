export type StoreId =
  | 'app_store'
  | 'google_play'
  | 'huawei'
  | 'xiaomi'
  | 'oppo'
  | 'vivo'
  | 'honor'
  | 'myapp'

export type BinaryPlatform = 'ios' | 'android_aab' | 'android_apk' | 'harmony_app'

export type DeliveryMode = 'api' | 'browser' | 'export'

export type ReleaseStatus =
  | 'draft'
  | 'ready'
  | 'submitting'
  | 'reviewing'
  | 'live'
  | 'partial_rejected'

export type RemoteReviewStatus =
  | 'not_submitted'
  | 'draft_uploaded'
  | 'in_review'
  | 'rejected'
  | 'approved'
  | 'live'

export type RolloutMode = 'immediate' | 'manual' | 'scheduled'

export interface RolloutStrategy {
  mode: RolloutMode
  scheduledAt?: string | null
  rolloutPercent?: number
}

export interface MediaBlob {
  id: string
  sha256: string
  mimeType: string
  ext: string
  byteSize: number
  width?: number | null
  height?: number | null
  hasAlpha?: boolean | null
  storageKind: 'managed' | 'reference'
  filePath: string
  originalName: string
  createdAt: string
}

export interface AppRecord {
  id: string
  name: string
  primaryBundleId: string
  primaryPackageName: string
  repoPath: string
  category: string
  iconBlobId: string | null
  createdAt: string
  updatedAt: string
}

export interface AppQualifications {
  appId: string
  icpFilingNo: string
  copyrightBlobId: string | null
  licenseBlobIds: string[]
  privacyPolicyUrl: string
  supportUrl: string
  marketingUrl: string
  testAccount: string
  hasTestPassword: boolean
  extraNotes: string
  updatedAt: string
}

export interface StoreProfile {
  id: string
  appId: string
  storeId: StoreId
  enabled: boolean
  preferredMode: DeliveryMode
  remoteAppId: string
  credentialRef: string | null
  credentialMasked: string
  consoleUrl: string
  updatedAt: string
}

export interface ParsedPermissionItem {
  name: string
  platform: BinaryPlatform
  sensitive: boolean
  declaredPurpose?: string
}

export interface ComplianceSummary {
  permissionJustifications: Array<{
    permission: string
    label: string
    reason: string
  }>
  privacyHighlight: string
  reviewerNotesDraft: string
  generatedAt: string
  model?: string
}

export interface ReleaseRecord {
  id: string
  appId: string
  versionName: string
  buildNumber: number
  gitRange: string
  parsedPermissions: ParsedPermissionItem[]
  complianceSummary: ComplianceSummary | null
  status: ReleaseStatus
  createdAt: string
  updatedAt: string
}

export interface ReleaseBinary {
  id: string
  releaseId: string
  platform: BinaryPlatform
  storeOverride: StoreId | null
  blobId: string
  packageIdentifier: string
  versionName: string
  versionCode: string
  minSdk: string
  iconBlobId: string | null
  metadata: {
    appName?: string
    permissions: string[]
    abis?: string[]
    urlSchemes?: string[]
    usageDescriptions?: Record<string, string>
  }
  createdAt: string
}

export interface MasterCopywriting {
  id: string
  releaseId: string
  locale: string
  appTitle: string
  subtitle: string
  shortHook: string
  fullDescription: string
  releaseNotes: string
  keywords: string[]
  sourceSummary: string
  updatedAt: string
}

export type ListingFieldKey =
  | 'appTitle'
  | 'subtitleOrShortDesc'
  | 'promotionalText'
  | 'fullDescription'
  | 'releaseNotes'
  | 'keywords'
  | 'reviewNotes'

export interface ValidationWarning {
  field: string
  severity: 'error' | 'warning'
  code: 'TOO_LONG' | 'TOO_SHORT' | 'PROHIBITED_WORD' | 'MISSING_REQUIRED' | 'FORMAT_INVALID'
  message: string
  matchedWord?: string
  suggestion?: string
}

export interface StoreListing {
  id: string
  releaseId: string
  storeId: StoreId
  locale: string
  appTitle: string
  subtitleOrShortDesc: string
  promotionalText: string
  fullDescription: string
  releaseNotes: string
  keywords: string
  reviewNotes: string
  lockedFields: ListingFieldKey[]
  validationWarnings: ValidationWarning[]
  updatedAt: string
}

export type PosterLayoutStyle = 'center-device' | 'tilted-hero' | 'minimal-top' | 'glass-dark'

export interface PosterSlide {
  id: string
  order: number
  rawScreenshotBlobId: string | null
  headline: string
  subheadline: string
  badgeText: string
  layout: PosterLayoutStyle
  accentColor: string
  bgStartColor: string
  bgEndColor: string
  backgroundBlobId: string | null
  deviceFrame: 'iphone' | 'android' | 'frameless'
}

export interface PosterProject {
  id: string
  releaseId: string
  locale: string
  slides: PosterSlide[]
  featureGraphicPrompt: string
  featureGraphicTitle: string
  featureGraphicSubtitle: string
  featureGraphicBgBlobId: string | null
  updatedAt: string
}

export type VisualSlotKind =
  | 'icon'
  | 'iphone_69'
  | 'iphone_65'
  | 'ipad_13'
  | 'phone_1080x1920'
  | 'phone_1080x2400'
  | 'feature_graphic'

export interface StoreVisual {
  id: string
  releaseId: string
  storeId: StoreId | 'shared'
  locale: string
  slotKind: VisualSlotKind
  slideOrder: number
  blobId: string
  width: number
  height: number
  createdAt: string
}

export interface AiDiagnosis {
  summary: string
  rootCauses: string[]
  affectedFields: string[]
  remediationSteps: string[]
  appealDraft: string
  suggestedListingPatch?: Partial<Pick<StoreListing, 'appTitle' | 'subtitleOrShortDesc' | 'fullDescription' | 'releaseNotes' | 'reviewNotes'>>
  diagnosedAt: string
  model?: string
}

export interface StoreSubmission {
  id: string
  releaseId: string
  storeId: StoreId
  deliveryMode: DeliveryMode
  rolloutStrategy: RolloutStrategy
  remoteStatus: RemoteReviewStatus
  remoteSubmissionId: string
  rejectionReason: string
  aiDiagnosis: AiDiagnosis | null
  exportPath: string
  logs: Array<{ at: string; level: 'info' | 'warn' | 'error'; message: string }>
  lastSyncedAt: string | null
  updatedAt: string
}

export interface StoreImageRequirement {
  slotKind: VisualSlotKind
  label: string
  width: number
  height: number
  minCount: number
  maxCount: number
  disallowAlpha: boolean
  formats: Array<'png' | 'jpg'>
}

export interface StoreSpec {
  id: StoreId
  name: string
  region: 'global' | 'cn'
  supportedPlatforms: BinaryPlatform[]
  supportedModes: DeliveryMode[]
  consoleUrl: string
  titleMaxLen: number
  subtitleLabel: string
  subtitleMaxLen: number
  hasPromotionalText: boolean
  promoMaxLen: number
  descMinLen: number
  descMaxLen: number
  releaseNotesMaxLen: number
  keywordsRule: {
    supported: boolean
    maxChars: number
    maxCount: number
    separator: ',' | ' '
    hint: string
  }
  strictAdLawCheck: boolean
  requiresIcpFiling: boolean
  requiresCopyright: boolean
  imageSpecs: StoreImageRequirement[]
}

export interface PreflightStoreReport {
  storeId: StoreId
  storeName: string
  ready: boolean
  blockers: string[]
  warnings: string[]
  binaryReady: boolean
  qualificationReady: boolean
  localesChecked: string[]
  visualsReady: boolean
}

export interface PreflightReport {
  releaseId: string
  checkedAt: string
  overallReady: boolean
  stores: PreflightStoreReport[]
}

export interface LaunchPluginSettings {
  imageGen: {
    baseUrl: string
    model: string
    hasApiKey: boolean
    apiKeyMasked: string
    size: string
  }
  exportRootDir: string
  binaryStorageMode: 'reference' | 'archive'
  defaultLocales: string[]
}
