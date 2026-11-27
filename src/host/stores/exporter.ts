import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import type {
  AppQualifications,
  AppRecord,
  MediaBlob,
  PreflightReport,
  ReleaseBinary,
  ReleaseRecord,
  StoreId,
  StoreListing,
  StoreVisual,
} from '../../shared/types.js'
import { ALL_STORE_IDS, STORE_SPECS } from '../specs/stores.js'
import { renderSolidOrResizedAssetPng } from '../visual/poster-renderer.js'
import { selectBinaryForStore, selectVisualsForRequirement } from './preflight.js'

function safeSlug(text: string): string {
  return (
    text
      .trim()
      .replace(/[\\/:*?"<>|\s]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'app'
  )
}

export interface ExportBundleResult {
  exportRoot: string
  exportedStores: Array<{
    storeId: StoreId
    storeName: string
    dir: string
    filesWritten: number
  }>
  preflightPath: string
  manifestPath: string
}

export function resolveDefaultExportBaseDir(configuredDir: string, dataDir: string): string {
  if (configuredDir.trim()) return resolve(configuredDir.trim())
  const downloads = join(homedir(), 'Downloads')
  if (existsSync(downloads)) return join(downloads, 'AppKernia-Launch-Exports')
  return join(dataDir, 'exports')
}

export function exportStandardStoreBundles(params: {
  baseExportDir: string
  copyBinaries?: boolean
  app: AppRecord
  qualifications: AppQualifications
  release: ReleaseRecord
  binaries: ReleaseBinary[]
  listings: StoreListing[]
  visuals: StoreVisual[]
  preflight: PreflightReport
  getBlob: (id: string | null | undefined) => MediaBlob | null
  stores?: StoreId[]
}): ExportBundleResult {
  const targetStores = params.stores && params.stores.length > 0 ? params.stores : ALL_STORE_IDS
  const folderName = `${safeSlug(params.app.name)}-v${safeSlug(params.release.versionName)}-b${params.release.buildNumber}`
  const exportRoot = join(params.baseExportDir, folderName)
  mkdirSync(exportRoot, { recursive: true })

  // 1. Write 00-Preflight-Report.md
  const preflightMd = formatPreflightMarkdown(params.app, params.release, params.preflight)
  const preflightPath = join(exportRoot, '00-Preflight-Report.md')
  writeFileSync(preflightPath, preflightMd, 'utf8')

  const exportedStores: ExportBundleResult['exportedStores'] = []

  for (const storeId of targetStores) {
    const spec = STORE_SPECS[storeId]
    if (!spec) continue
    const storeDir = join(exportRoot, storeId)
    mkdirSync(storeDir, { recursive: true })
    let filesWritten = 0

    // Binary metadata & optional copy
    const matchedBin = selectBinaryForStore(params.binaries, storeId)
    const binDir = join(storeDir, 'binary')
    mkdirSync(binDir, { recursive: true })
    if (matchedBin) {
      const binBlob = params.getBlob(matchedBin.blobId)
      if (binBlob && existsSync(binBlob.filePath)) {
        if (params.copyBinaries) {
          const destBin = join(binDir, basename(binBlob.originalName || binBlob.filePath))
          copyFileSync(binBlob.filePath, destBin)
          filesWritten++
        }
        writeFileSync(
          join(binDir, 'BINARY-INFO.json'),
          JSON.stringify(
            {
              platform: matchedBin.platform,
              packageIdentifier: matchedBin.packageIdentifier,
              versionName: matchedBin.versionName,
              versionCode: matchedBin.versionCode,
              sha256: binBlob.sha256,
              byteSize: binBlob.byteSize,
              sourceFilePath: binBlob.filePath,
            },
            null,
            2,
          ),
          'utf8',
        )
        filesWritten++
      }
    }

    // Qualifications copy for domestic stores
    if (spec.requiresCopyright || spec.requiresIcpFiling) {
      const qualDir = join(storeDir, 'qualifications')
      mkdirSync(qualDir, { recursive: true })
      const copyrightBlob = params.getBlob(params.qualifications.copyrightBlobId)
      if (copyrightBlob && existsSync(copyrightBlob.filePath)) {
        copyFileSync(
          copyrightBlob.filePath,
          join(qualDir, `software-copyright${copyrightBlob.ext}`),
        )
        filesWritten++
      }
      writeFileSync(
        join(qualDir, 'compliance-checklist.md'),
        [
          `# ${spec.name} 合规与资质速填清单`,
          '',
          `- **App ICP 备案号**: ${params.qualifications.icpFilingNo || '（未填写）'}`,
          `- **隐私政策链接**: ${params.qualifications.privacyPolicyUrl || '（未填写）'}`,
          `- **技术支持/官网**: ${params.qualifications.supportUrl || '（未填写）'}`,
          `- **审核测试账号**: ${params.qualifications.testAccount || '（无需登录/未填写）'}`,
          '',
          '## 隐私合规说明摘要',
          params.release.complianceSummary?.privacyHighlight || '（暂未生成）',
          '',
          '## 敏感权限用途明细',
          ...(params.release.complianceSummary?.permissionJustifications.map(
            (j) => `- **${j.label}** (\`${j.permission}\`): ${j.reason}`,
          ) ?? ['- 无敏感权限记录']),
        ].join('\n'),
        'utf8',
      )
      filesWritten++
    }

    // Store Listings per locale
    const storeListings = params.listings.filter((l) => l.storeId === storeId)
    const locales = storeListings.length > 0 ? storeListings.map((l) => l.locale) : ['zh-CN']

    for (const listing of storeListings) {
      const locDir = join(storeDir, listing.locale)
      mkdirSync(locDir, { recursive: true })
      writeFileSync(join(locDir, 'listing.json'), JSON.stringify(listing, null, 2), 'utf8')
      writeFileSync(
        join(locDir, 'listing-copy-paste.md'),
        [
          `# ${spec.name} · 上架文案速填单 (${listing.locale})`,
          '',
          `## 应用名称 (${[...listing.appTitle].length}/${spec.titleMaxLen})`,
          listing.appTitle,
          '',
          `## ${spec.subtitleLabel} (${[...listing.subtitleOrShortDesc].length}/${spec.subtitleMaxLen})`,
          listing.subtitleOrShortDesc,
          ...(spec.hasPromotionalText
            ? [
                '',
                `## 宣传文本 (${[...listing.promotionalText].length}/${spec.promoMaxLen})`,
                listing.promotionalText,
              ]
            : []),
          ...(spec.keywordsRule.supported
            ? [
                '',
                `## 搜索关键词 (${spec.keywordsRule.hint})`,
                listing.keywords,
              ]
            : []),
          '',
          `## 应用详情描述 (${[...listing.fullDescription].length}/${spec.descMaxLen})`,
          listing.fullDescription,
          '',
          `## 本次版本更新说明 (${[...listing.releaseNotes].length}/${spec.releaseNotesMaxLen})`,
          listing.releaseNotes,
          '',
          '## 审核员备注 (Review Notes)',
          listing.reviewNotes || params.release.complianceSummary?.reviewerNotesDraft || '',
        ].join('\n'),
        'utf8',
      )
      filesWritten += 2
    }

    // Export & normalize exact-dimension alpha-free PNG assets per requirement
    for (const loc of locales) {
      const locAssetsDir = join(storeDir, loc, 'assets')
      mkdirSync(locAssetsDir, { recursive: true })

      for (const imgReq of spec.imageSpecs) {
        if (imgReq.slotKind === 'icon') {
          const iconVis = selectVisualsForRequirement(params.visuals, storeId, loc, 'icon')[0]
          const iconBlob = params.getBlob(
            iconVis?.blobId ?? params.app.iconBlobId ?? matchedBin?.iconBlobId,
          )
          if (iconBlob && existsSync(iconBlob.filePath)) {
            const srcBuf = readFileSync(iconBlob.filePath)
            const needsTransform =
              iconBlob.width !== imgReq.width ||
              iconBlob.height !== imgReq.height ||
              (imgReq.disallowAlpha && iconBlob.hasAlpha)
            const outBuf = needsTransform
              ? renderSolidOrResizedAssetPng({
                  sourceBuf: srcBuf,
                  width: imgReq.width,
                  height: imgReq.height,
                })
              : srcBuf
            writeFileSync(
              join(locAssetsDir, `icon-${imgReq.width}x${imgReq.height}.png`),
              outBuf,
            )
            filesWritten++
          }
          continue
        }

        const matchedVisuals = selectVisualsForRequirement(
          params.visuals,
          storeId,
          loc,
          imgReq.slotKind,
        )
        // Fallback: if store wants phone_1080x1920 or iphone_65 and user generated iphone_69 or vice versa, adapt automatically!
        const fallbackVisuals =
          matchedVisuals.length > 0
            ? matchedVisuals
            : imgReq.slotKind !== 'feature_graphic'
              ? selectVisualsForRequirement(params.visuals, storeId, loc, 'phone_1080x1920').concat(
                  selectVisualsForRequirement(params.visuals, storeId, loc, 'iphone_69'),
                )
              : []

        const uniqueSlides = dedupeBySlideOrder(fallbackVisuals).slice(0, imgReq.maxCount)
        for (let idx = 0; idx < uniqueSlides.length; idx++) {
          const vis = uniqueSlides[idx]
          const blob = params.getBlob(vis.blobId)
          if (!blob || !existsSync(blob.filePath)) continue
          const srcBuf = readFileSync(blob.filePath)
          const needsTransform =
            blob.width !== imgReq.width ||
            blob.height !== imgReq.height ||
            (imgReq.disallowAlpha && blob.hasAlpha)
          const outBuf = needsTransform
            ? renderSolidOrResizedAssetPng({
                sourceBuf: srcBuf,
                width: imgReq.width,
                height: imgReq.height,
              })
            : srcBuf
          const fileName =
            imgReq.slotKind === 'feature_graphic'
              ? `feature-graphic-${imgReq.width}x${imgReq.height}.png`
              : `${imgReq.slotKind}-${String(idx + 1).padStart(2, '0')}-${imgReq.width}x${imgReq.height}.png`
          writeFileSync(join(locAssetsDir, fileName), outBuf)
          filesWritten++
        }
      }
    }

    exportedStores.push({
      storeId,
      storeName: spec.name,
      dir: storeDir,
      filesWritten,
    })
  }

  const manifestPath = join(exportRoot, 'manifest.json')
  writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        generator: 'AppKernia Launch (dsh-appkernia-launch)',
        exportedAt: new Date().toISOString(),
        app: {
          id: params.app.id,
          name: params.app.name,
          bundleId: params.app.primaryBundleId,
          packageName: params.app.primaryPackageName,
        },
        release: {
          id: params.release.id,
          versionName: params.release.versionName,
          buildNumber: params.release.buildNumber,
        },
        stores: exportedStores,
      },
      null,
      2,
    ),
    'utf8',
  )

  return {
    exportRoot,
    exportedStores,
    preflightPath,
    manifestPath,
  }
}

function dedupeBySlideOrder(items: StoreVisual[]): StoreVisual[] {
  const seen = new Set<number>()
  const out: StoreVisual[] = []
  for (const item of items) {
    if (!seen.has(item.slideOrder)) {
      seen.add(item.slideOrder)
      out.push(item)
    }
  }
  return out
}

function formatPreflightMarkdown(
  app: AppRecord,
  release: ReleaseRecord,
  report: PreflightReport,
): string {
  const lines: string[] = [
    `# AppKernia Launch · 全渠道提审前预检报告`,
    '',
    `- **应用名称**: ${app.name}`,
    `- **目标版本**: v${release.versionName} (Build ${release.buildNumber})`,
    `- **检查时间**: ${report.checkedAt}`,
    `- **整体就绪状态**: ${report.overallReady ? '全部通过' : '存在待补齐阻塞项'}`,
    '',
    '## 8 大应用商店就绪总览',
    '',
    '| 商店 | 状态 | 安装包 | 合规资质 | 截图物料 | 阻塞项数 | 提示项数 |',
    '|---|---|---|---|---|---|---|',
  ]
  for (const s of report.stores) {
    lines.push(
      `| ${s.storeName} | ${s.ready ? 'READY' : 'BLOCKED'} | ${s.binaryReady ? 'OK' : '缺失'} | ${s.qualificationReady ? 'OK' : '待补全'} | ${s.visualsReady ? 'OK' : '待生成'} | ${s.blockers.length} | ${s.warnings.length} |`,
    )
  }
  lines.push('')
  for (const s of report.stores) {
    if (s.blockers.length === 0 && s.warnings.length === 0) continue
    lines.push(`### ${s.storeName}`)
    for (const b of s.blockers) lines.push(`- [阻塞] ${b}`)
    for (const w of s.warnings) lines.push(`- [建议] ${w}`)
    lines.push('')
  }
  return lines.join('\n')
}
