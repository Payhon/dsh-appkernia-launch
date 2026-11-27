import { extname } from 'node:path'
import type { BinaryPlatform, ParsedPermissionItem } from '../../shared/types.js'
import { parseAabProtobufManifest, parseAndroidBinaryXml } from './axml.js'
import { normalizeApplePng, parsePlistBuffer } from './bplist.js'
import { RandomAccessZip } from './zip.js'

export interface InspectedPackageResult {
  platform: BinaryPlatform
  packageIdentifier: string
  versionName: string
  versionCode: string
  minSdk: string
  appName: string
  permissions: ParsedPermissionItem[]
  abis: string[]
  usageDescriptions: Record<string, string>
  iconBuffer: Buffer | null
}

const SENSITIVE_KEYWORDS = [
  'CAMERA',
  'LOCATION',
  'RECORD_AUDIO',
  'MICROPHONE',
  'CONTACTS',
  'READ_EXTERNAL_STORAGE',
  'READ_MEDIA',
  'READ_PHONE_STATE',
  'CALL_PHONE',
  'SEND_SMS',
  'READ_SMS',
  'BLUETOOTH',
  'CALENDAR',
  'HEALTH',
  'APP_TRACKING',
  'NSUserTrackingUsageDescription',
  'NSCameraUsageDescription',
  'NSLocation',
  'NSMicrophoneUsageDescription',
  'NSPhotoLibrary',
  'NSContactsUsageDescription',
  'ohos.permission.CAMERA',
  'ohos.permission.LOCATION',
  'ohos.permission.MICROPHONE',
]

function isSensitivePermission(name: string): boolean {
  const upper = name.toUpperCase()
  return SENSITIVE_KEYWORDS.some((kw) => upper.includes(kw.toUpperCase()))
}

export function inspectAppPackage(filePath: string): InspectedPackageResult {
  const ext = extname(filePath).toLowerCase()
  const zip = RandomAccessZip.open(filePath)
  try {
    if (ext === '.ipa') {
      return inspectIpa(zip)
    }
    if (ext === '.aab') {
      return inspectAab(zip)
    }
    if (ext === '.app' || ext === '.hap') {
      return inspectHarmony(zip)
    }
    if (ext === '.apk') {
      return inspectApk(zip)
    }
    // Auto-detect by internal entries if extension is unusual
    if (zip.entries.some((e) => /^Payload\/[^/]+\.app\/Info\.plist$/i.test(e.name))) {
      return inspectIpa(zip)
    }
    if (zip.entries.some((e) => e.name === 'base/manifest/AndroidManifest.xml')) {
      return inspectAab(zip)
    }
    if (zip.entries.some((e) => e.name === 'pack.info' || e.name === 'module.json')) {
      return inspectHarmony(zip)
    }
    return inspectApk(zip)
  } finally {
    zip.close()
  }
}

function inspectIpa(zip: RandomAccessZip): InspectedPackageResult {
  const plistEntry = zip.entries.find((e) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(e.name))
  if (!plistEntry) {
    throw new Error('IPA 包内未找到 Payload/*.app/Info.plist')
  }
  const appDirPrefix = plistEntry.name.slice(0, plistEntry.name.lastIndexOf('/') + 1)
  const plist = parsePlistBuffer(zip.extract(plistEntry))

  const bundleId = String(plist.CFBundleIdentifier ?? '')
  const versionName = String(plist.CFBundleShortVersionString ?? plist.CFBundleVersion ?? '1.0.0')
  const versionCode = String(plist.CFBundleVersion ?? '1')
  const minSdk = String(plist.MinimumOSVersion ?? '')
  const appName = String(plist.CFBundleDisplayName ?? plist.CFBundleName ?? '')

  const usageDescriptions: Record<string, string> = {}
  const permissions: ParsedPermissionItem[] = []
  for (const [k, v] of Object.entries(plist)) {
    if (k.startsWith('NS') && k.endsWith('UsageDescription') && typeof v === 'string') {
      usageDescriptions[k] = v
      permissions.push({
        name: k,
        platform: 'ios',
        sensitive: isSensitivePermission(k),
        declaredPurpose: v,
      })
    }
  }

  // Pick largest AppIcon*.png inside Payload/*.app/
  const iconCandidates = zip.entries
    .filter(
      (e) =>
        e.name.startsWith(appDirPrefix) &&
        !e.name.slice(appDirPrefix.length).includes('/') &&
        /icon.*\.png$/i.test(e.name),
    )
    .sort((a, b) => b.uncompressedSize - a.uncompressedSize)

  let iconBuffer: Buffer | null = null
  if (iconCandidates.length > 0) {
    iconBuffer = normalizeApplePng(zip.extract(iconCandidates[0]))
  }

  return {
    platform: 'ios',
    packageIdentifier: bundleId,
    versionName,
    versionCode,
    minSdk,
    appName,
    permissions,
    abis: ['arm64'],
    usageDescriptions,
    iconBuffer,
  }
}

function inspectApk(zip: RandomAccessZip): InspectedPackageResult {
  const manifestEntry = zip.entries.find((e) => e.name === 'AndroidManifest.xml')
  if (!manifestEntry) {
    throw new Error('APK 包内未找到 AndroidManifest.xml')
  }
  const manifest = parseAndroidBinaryXml(zip.extract(manifestEntry))
  const abis = extractZipAbis(zip.entries.map((e) => e.name), 'lib/')
  const iconBuffer = pickBestAndroidIcon(zip, 'res/')

  return {
    platform: 'android_apk',
    packageIdentifier: manifest.packageName,
    versionName: manifest.versionName || '1.0.0',
    versionCode: manifest.versionCode || '1',
    minSdk: manifest.minSdkVersion,
    appName: manifest.appLabel,
    permissions: manifest.permissions.map((p) => ({
      name: p,
      platform: 'android_apk',
      sensitive: isSensitivePermission(p),
    })),
    abis,
    usageDescriptions: {},
    iconBuffer,
  }
}

function inspectAab(zip: RandomAccessZip): InspectedPackageResult {
  const manifestEntry = zip.entries.find((e) => e.name === 'base/manifest/AndroidManifest.xml')
  if (!manifestEntry) {
    throw new Error('AAB 包内未找到 base/manifest/AndroidManifest.xml')
  }
  const manifest = parseAabProtobufManifest(zip.extract(manifestEntry))
  const abis = extractZipAbis(zip.entries.map((e) => e.name), 'base/lib/')
  const iconBuffer = pickBestAndroidIcon(zip, 'base/res/')

  return {
    platform: 'android_aab',
    packageIdentifier: manifest.packageName,
    versionName: manifest.versionName || '1.0.0',
    versionCode: manifest.versionCode || '1',
    minSdk: manifest.minSdkVersion,
    appName: manifest.appLabel,
    permissions: manifest.permissions.map((p) => ({
      name: p,
      platform: 'android_aab',
      sensitive: isSensitivePermission(p),
    })),
    abis,
    usageDescriptions: {},
    iconBuffer,
  }
}

function inspectHarmony(zip: RandomAccessZip): InspectedPackageResult {
  let bundleName = ''
  let versionName = '1.0.0'
  let versionCode = '1'
  let minSdk = ''
  let appName = ''
  const permissions: ParsedPermissionItem[] = []
  let iconBuffer: Buffer | null = null

  const packInfoEntry = zip.entries.find((e) => e.name === 'pack.info')
  if (packInfoEntry) {
    try {
      const packInfo = JSON.parse(zip.extract(packInfoEntry).toString('utf8')) as Record<
        string,
        unknown
      >
      const summary = (packInfo.summary ?? {}) as Record<string, unknown>
      const app = (summary.app ?? {}) as Record<string, unknown>
      const ver = (app.version ?? {}) as Record<string, unknown>
      bundleName = String(app.bundleName ?? '')
      versionName = String(ver.name ?? versionName)
      versionCode = String(ver.code ?? versionCode)
    } catch {
      // Fall through to module.json
    }
  }

  const parseModuleJson = (raw: Buffer) => {
    try {
      const mod = JSON.parse(raw.toString('utf8')) as Record<string, unknown>
      const appObj = (mod.app ?? {}) as Record<string, unknown>
      const modObj = (mod.module ?? {}) as Record<string, unknown>
      bundleName = bundleName || String(appObj.bundleName ?? '')
      versionName = String(appObj.versionName ?? versionName)
      versionCode = String(appObj.versionCode ?? versionCode)
      minSdk = String(appObj.minAPIVersion ?? minSdk)
      if (typeof appObj.label === 'string' && !appObj.label.startsWith('$')) {
        appName = appObj.label
      }
      const reqPerms = Array.isArray(modObj.requestPermissions) ? modObj.requestPermissions : []
      for (const p of reqPerms) {
        if (p && typeof p === 'object' && typeof (p as Record<string, unknown>).name === 'string') {
          const permName = String((p as Record<string, unknown>).name)
          if (!permissions.some((x) => x.name === permName)) {
            permissions.push({
              name: permName,
              platform: 'harmony_app',
              sensitive: isSensitivePermission(permName),
            })
          }
        }
      }
    } catch {
      // Ignore malformed json
    }
  }

  const directModule = zip.entries.find((e) => e.name === 'module.json')
  if (directModule) {
    parseModuleJson(zip.extract(directModule))
  } else {
    const nestedHap = zip.entries.find((e) => e.name.endsWith('.hap'))
    if (nestedHap && nestedHap.uncompressedSize <= 64 * 1024 * 1024) {
      const hapZip = RandomAccessZip.fromBuffer(zip.extract(nestedHap))
      const innerMod = hapZip.entries.find((e) => e.name === 'module.json')
      if (innerMod) parseModuleJson(hapZip.extract(innerMod))
      const innerIcon = hapZip.entries
        .filter((e) => /icon.*\.png$/i.test(e.name))
        .sort((a, b) => b.uncompressedSize - a.uncompressedSize)[0]
      if (innerIcon) iconBuffer = hapZip.extract(innerIcon)
    }
  }

  if (!iconBuffer) {
    const outerIcon = zip.entries
      .filter((e) => /icon.*\.png$/i.test(e.name))
      .sort((a, b) => b.uncompressedSize - a.uncompressedSize)[0]
    if (outerIcon) iconBuffer = zip.extract(outerIcon)
  }

  return {
    platform: 'harmony_app',
    packageIdentifier: bundleName,
    versionName,
    versionCode,
    minSdk,
    appName,
    permissions,
    abis: [],
    usageDescriptions: {},
    iconBuffer,
  }
}

function extractZipAbis(names: string[], prefix: string): string[] {
  const set = new Set<string>()
  for (const name of names) {
    if (name.startsWith(prefix)) {
      const rest = name.slice(prefix.length)
      const slash = rest.indexOf('/')
      if (slash > 0) set.add(rest.slice(0, slash))
    }
  }
  return [...set]
}

function pickBestAndroidIcon(zip: RandomAccessZip, resPrefix: string): Buffer | null {
  const candidates = zip.entries
    .filter(
      (e) =>
        e.name.startsWith(resPrefix) &&
        /(ic_launcher|app_icon|icon)(?!.*(_round|_foreground|_background|_monochrome)).*\.png$/i.test(
          e.name,
        ),
    )
    .sort((a, b) => b.uncompressedSize - a.uncompressedSize)
  if (candidates.length > 0) {
    return zip.extract(candidates[0])
  }
  const fallback = zip.entries
    .filter((e) => e.name.startsWith(resPrefix) && /launcher.*\.png$/i.test(e.name))
    .sort((a, b) => b.uncompressedSize - a.uncompressedSize)
  return fallback.length > 0 ? zip.extract(fallback[0]) : null
}
