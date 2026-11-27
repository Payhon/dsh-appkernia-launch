export const PLUGIN_NAME = 'dsh-appkernia-launch'
export const PLUGIN_VERSION = '0.1.0'

export interface LaunchConfig {
  dataDir: string
  binaryStorageMode: 'reference' | 'archive'
  defaultLocales: string[]
  requireApprovalOnSubmit: boolean
  exportRootDir: string
  imageGenBaseUrl: string
  imageGenModel: string
  imageGenApiKeyEnv: string
}

export const DEFAULT_CONFIG: LaunchConfig = {
  dataDir: '',
  binaryStorageMode: 'reference',
  defaultLocales: ['zh-CN', 'en-US'],
  requireApprovalOnSubmit: true,
  exportRootDir: '',
  imageGenBaseUrl: '',
  imageGenModel: '',
  imageGenApiKeyEnv: 'OPENAI_API_KEY',
}

const LOCALE_RE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/

export function validateAndNormalizeConfig(raw: unknown): LaunchConfig {
  if (raw === undefined || raw === null) {
    return { ...DEFAULT_CONFIG, defaultLocales: [...DEFAULT_CONFIG.defaultLocales] }
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('config must be a plain object')
  }
  const obj = raw as Record<string, unknown>

  if (obj.dataDir !== undefined && typeof obj.dataDir !== 'string') {
    throw new Error('$.dataDir expected string')
  }
  if (obj.exportRootDir !== undefined && typeof obj.exportRootDir !== 'string') {
    throw new Error('$.exportRootDir expected string')
  }
  if (
    obj.binaryStorageMode !== undefined &&
    obj.binaryStorageMode !== 'reference' &&
    obj.binaryStorageMode !== 'archive'
  ) {
    throw new Error('$.binaryStorageMode expected "reference" | "archive"')
  }
  if (obj.requireApprovalOnSubmit !== undefined && typeof obj.requireApprovalOnSubmit !== 'boolean') {
    throw new Error('$.requireApprovalOnSubmit expected boolean')
  }
  if (obj.imageGenBaseUrl !== undefined && typeof obj.imageGenBaseUrl !== 'string') {
    throw new Error('$.imageGenBaseUrl expected string')
  }
  if (obj.imageGenModel !== undefined && typeof obj.imageGenModel !== 'string') {
    throw new Error('$.imageGenModel expected string')
  }
  if (obj.imageGenApiKeyEnv !== undefined && typeof obj.imageGenApiKeyEnv !== 'string') {
    throw new Error('$.imageGenApiKeyEnv expected string')
  }

  let defaultLocales = [...DEFAULT_CONFIG.defaultLocales]
  if (obj.defaultLocales !== undefined) {
    if (!Array.isArray(obj.defaultLocales) || obj.defaultLocales.length === 0) {
      throw new Error('$.defaultLocales expected non-empty string array')
    }
    defaultLocales = obj.defaultLocales.map((item, idx) => {
      if (typeof item !== 'string' || !LOCALE_RE.test(item.trim())) {
        throw new Error(`$.defaultLocales[${idx}] invalid locale tag: ${String(item)}`)
      }
      return item.trim()
    })
  }

  return {
    dataDir: typeof obj.dataDir === 'string' ? obj.dataDir.trim() : DEFAULT_CONFIG.dataDir,
    binaryStorageMode: (obj.binaryStorageMode as 'reference' | 'archive') ?? DEFAULT_CONFIG.binaryStorageMode,
    defaultLocales,
    requireApprovalOnSubmit:
      typeof obj.requireApprovalOnSubmit === 'boolean'
        ? obj.requireApprovalOnSubmit
        : DEFAULT_CONFIG.requireApprovalOnSubmit,
    exportRootDir: typeof obj.exportRootDir === 'string' ? obj.exportRootDir.trim() : DEFAULT_CONFIG.exportRootDir,
    imageGenBaseUrl: typeof obj.imageGenBaseUrl === 'string' ? obj.imageGenBaseUrl.trim() : DEFAULT_CONFIG.imageGenBaseUrl,
    imageGenModel: typeof obj.imageGenModel === 'string' ? obj.imageGenModel.trim() : DEFAULT_CONFIG.imageGenModel,
    imageGenApiKeyEnv:
      typeof obj.imageGenApiKeyEnv === 'string' && obj.imageGenApiKeyEnv.trim()
        ? obj.imageGenApiKeyEnv.trim()
        : DEFAULT_CONFIG.imageGenApiKeyEnv,
  }
}

/**
 * Standard Schema v1 validator consumed synchronously by Cordis / DSH Loader.
 * Invalid config causes fiber load failure immediately (Iron Rule #5).
 */
export const Config = {
  '~standard': {
    version: 1 as const,
    vendor: PLUGIN_NAME,
    validate(value: unknown) {
      try {
        return { value: validateAndNormalizeConfig(value) }
      } catch (err) {
        return {
          issues: [{ message: err instanceof Error ? err.message : String(err) }],
        }
      }
    },
  },
}
