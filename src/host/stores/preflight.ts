import { existsSync } from 'node:fs'
import type {
  AppQualifications,
  AppRecord,
  MediaBlob,
  PreflightReport,
  PreflightStoreReport,
  ReleaseBinary,
  ReleaseRecord,
  StoreId,
  StoreListing,
  StoreVisual,
} from '../../shared/types.js'
import { ALL_STORE_IDS, STORE_SPECS, validateListingAgainstSpec } from '../specs/stores.js'

export function selectBinaryForStore(
  binaries: ReleaseBinary[],
  storeId: StoreId,
): ReleaseBinary | null {
  const spec = STORE_SPECS[storeId]
  if (!spec) return null
  // 1. Store-specific override first
  const override = binaries.find(
    (b) => b.storeOverride === storeId && spec.supportedPlatforms.includes(b.platform),
  )
  if (override) return override
  // 2. Default platform binary in priority order of spec.supportedPlatforms
  for (const platform of spec.supportedPlatforms) {
    const found = binaries.find((b) => b.storeOverride === null && b.platform === platform)
    if (found) return found
  }
  return null
}

export function selectVisualsForRequirement(
  visuals: StoreVisual[],
  storeId: StoreId,
  locale: string,
  slotKind: StoreVisual['slotKind'],
): StoreVisual[] {
  const storeSpecific = visuals.filter(
    (v) => v.storeId === storeId && v.locale === locale && v.slotKind === slotKind,
  )
  if (storeSpecific.length > 0) {
    return storeSpecific.sort((a, b) => a.slideOrder - b.slideOrder)
  }
  const sharedLocale = visuals.filter(
    (v) => v.storeId === 'shared' && v.locale === locale && v.slotKind === slotKind,
  )
  if (sharedLocale.length > 0) {
    return sharedLocale.sort((a, b) => a.slideOrder - b.slideOrder)
  }
  return visuals
    .filter((v) => v.storeId === 'shared' && v.slotKind === slotKind)
    .sort((a, b) => a.slideOrder - b.slideOrder)
}

export function runReleasePreflight(params: {
  app: AppRecord
  qualifications: AppQualifications
  release: ReleaseRecord
  binaries: ReleaseBinary[]
  listings: StoreListing[]
  visuals: StoreVisual[]
  getBlob: (id: string | null | undefined) => MediaBlob | null
  stores?: StoreId[]
}): PreflightReport {
  const targetStores = params.stores && params.stores.length > 0 ? params.stores : ALL_STORE_IDS
  const storeReports: PreflightStoreReport[] = []

  for (const storeId of targetStores) {
    const spec = STORE_SPECS[storeId]
    const blockers: string[] = []
    const warnings: string[] = []

    // 1. Binary check
    const matchedBin = selectBinaryForStore(params.binaries, storeId)
    let binaryReady = false
    if (!matchedBin) {
      blockers.push(
        `缺少适配安装包（支持格式: ${spec.supportedPlatforms.join(' / ')}）`,
      )
    } else {
      const binBlob = params.getBlob(matchedBin.blobId)
      if (!binBlob || !existsSync(binBlob.filePath)) {
        blockers.push(`关联安装包文件不存在或已被移动: ${binBlob?.filePath ?? matchedBin.blobId}`)
      } else {
        binaryReady = true
      }
    }

    // 2. Qualifications check
    let qualificationReady = true
    if (!params.qualifications.privacyPolicyUrl.trim()) {
      blockers.push('未填写《隐私政策》URL（国内外应用商店均为必填项）')
      qualificationReady = false
    }
    if (spec.requiresIcpFiling && !params.qualifications.icpFilingNo.trim()) {
      blockers.push(`${spec.name} 要求必须提供有效的 App ICP 备案号`)
      qualificationReady = false
    }
    if (spec.requiresCopyright && !params.qualifications.copyrightBlobId) {
      warnings.push(`${spec.name} 通常要求提供《计算机软件著作权登记证书》或电子版权认证`)
    }
    if (
      params.release.parsedPermissions.some((p) => p.sensitive) &&
      !params.release.complianceSummary
    ) {
      warnings.push('包体包含敏感权限，建议运行「AI 权限合规助手」生成审核备注说明')
    }

    // 3. Store Listings check
    const storeListings = params.listings.filter((l) => l.storeId === storeId)
    const localesChecked = storeListings.map((l) => l.locale)
    if (storeListings.length === 0) {
      blockers.push('尚未生成或填写该商店的上架文案')
    } else {
      for (const listing of storeListings) {
        const issues = validateListingAgainstSpec(listing)
        for (const issue of issues) {
          const formatted = `[${listing.locale}] ${issue.message}`
          if (issue.severity === 'error') blockers.push(formatted)
          else warnings.push(formatted)
        }
      }
    }

    // 4. Visuals check
    const targetLocales = localesChecked.length > 0 ? localesChecked : ['zh-CN']
    let visualsReady = true
    for (const req of spec.imageSpecs) {
      if (req.minCount === 0) continue
      if (req.slotKind === 'icon') {
        const iconVis = selectVisualsForRequirement(
          params.visuals,
          storeId,
          targetLocales[0],
          'icon',
        )[0]
        const fallbackBlobId = iconVis?.blobId ?? params.app.iconBlobId ?? matchedBin?.iconBlobId
        const iconBlob = params.getBlob(fallbackBlobId)
        if (!iconBlob || !existsSync(iconBlob.filePath)) {
          blockers.push(`缺少 ${req.label}`)
          visualsReady = false
        } else if (req.disallowAlpha && iconBlob.hasAlpha) {
          warnings.push(
            `${req.label} 当前原图含透明通道 (Alpha)，导出或上传时将自动合成为无透明 RGB PNG`,
          )
        }
        continue
      }

      for (const loc of targetLocales) {
        const items = selectVisualsForRequirement(params.visuals, storeId, loc, req.slotKind)
        if (items.length < req.minCount) {
          blockers.push(
            `[${loc}] ${req.label} 数量不足（当前 ${items.length} 张，至少需要 ${req.minCount} 张）`,
          )
          visualsReady = false
        }
        for (const vis of items) {
          const b = params.getBlob(vis.blobId)
          if (!b || !existsSync(b.filePath)) {
            blockers.push(`[${loc}] ${req.label} 文件缺失 (${vis.blobId})`)
            visualsReady = false
          } else {
            if (b.width !== req.width || b.height !== req.height) {
              warnings.push(
                `[${loc}] ${req.label} 尺寸为 ${b.width}×${b.height}，导出时将自动适配为标准 ${req.width}×${req.height}`,
              )
            }
            if (req.disallowAlpha && b.hasAlpha) {
              warnings.push(`[${loc}] ${req.label} 含 Alpha 透明通道，导出时将自动去除透明层`)
            }
          }
        }
      }
    }

    storeReports.push({
      storeId,
      storeName: spec.name,
      ready: blockers.length === 0,
      blockers,
      warnings,
      binaryReady,
      qualificationReady,
      localesChecked,
      visualsReady,
    })
  }

  return {
    releaseId: params.release.id,
    checkedAt: new Date().toISOString(),
    overallReady: storeReports.every((s) => s.ready),
    stores: storeReports,
  }
}
