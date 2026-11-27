import type {
  AppQualifications,
  AppRecord,
  LaunchPluginSettings,
  MasterCopywriting,
  MediaBlob,
  PosterProject,
  PosterSlide,
  PreflightReport,
  ReleaseBinary,
  ReleaseRecord,
  StoreId,
  StoreListing,
  StoreProfile,
  StoreSpec,
  StoreSubmission,
  StoreVisual,
} from '../shared/types.js'

export interface WorkspaceSnapshot {
  model: { provider: string; model: string; label: string } | null
  settings: LaunchPluginSettings
  storeSpecs: Record<StoreId, StoreSpec>
  apps: AppRecord[]
  activeApp: AppRecord | null
  qualifications: AppQualifications | null
  storeProfiles: StoreProfile[]
  releases: ReleaseRecord[]
  activeRelease: ReleaseRecord | null
  binaries: ReleaseBinary[]
  masterCopy: MasterCopywriting[]
  listings: StoreListing[]
  posterProjects: PosterProject[]
  visuals: StoreVisual[]
  submissions: StoreSubmission[]
  preflight: PreflightReport | null
  blobs: Record<string, MediaBlob>
}

const API_PREFIX = 'appkernia-launch/'

export function blobUrl(blobId: string | null | undefined): string {
  if (!blobId) return ''
  return `${API_PREFIX}blobs/${encodeURIComponent(blobId)}`
}

export async function fetchSnapshot(appId?: string, releaseId?: string): Promise<WorkspaceSnapshot> {
  const qs = new URLSearchParams()
  if (appId) qs.set('appId', appId)
  if (releaseId) qs.set('releaseId', releaseId)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const res = await fetch(`${API_PREFIX}snapshot${suffix}`)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `加载失败 (${res.status})`)
  return data as WorkspaceSnapshot
}

export async function postApi<T = Record<string, unknown>>(
  endpoint: string,
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${API_PREFIX}${endpoint}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `请求失败 (${res.status})`)
  return data as T
}

export async function uploadRawFile(file: File): Promise<MediaBlob> {
  const buf = await file.arrayBuffer()
  const res = await fetch(`${API_PREFIX}upload-raw`, {
    method: 'POST',
    headers: {
      'content-type': file.type || 'application/octet-stream',
      'x-file-name': encodeURIComponent(file.name),
    },
    body: buf,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `上传失败 (${res.status})`)
  return data.blob as MediaBlob
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolveImg, rejectImg) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolveImg(img)
    img.onerror = () => rejectImg(new Error('加载图片失败'))
    img.src = src
  })
}

/**
 * Render a high-DPI store showcase poster on HTML5 Canvas with crisp native system CJK/Latin typography,
 * device bezel, drop shadow, and opaque background.
 */
export async function renderSlideOnCanvas(params: {
  slide: PosterSlide
  width: number
  height: number
}): Promise<string> {
  const { slide, width, height } = params
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  // 1. Opaque gradient or artwork backdrop
  const grad = ctx.createLinearGradient(0, 0, width * 0.4, height)
  grad.addColorStop(0, slide.bgStartColor || '#0f172a')
  grad.addColorStop(1, slide.bgEndColor || '#2563eb')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, height)

  if (slide.backgroundBlobId) {
    try {
      const bgImg = await loadImage(blobUrl(slide.backgroundBlobId))
      const scale = Math.max(width / bgImg.width, height / bgImg.height)
      ctx.drawImage(
        bgImg,
        (width - bgImg.width * scale) / 2,
        (height - bgImg.height * scale) / 2,
        bgImg.width * scale,
        bgImg.height * scale,
      )
      ctx.fillStyle = 'rgba(10, 15, 30, 0.36)'
      ctx.fillRect(0, 0, width, height)
    } catch {
      // Keep gradient
    }
  }

  // Radial ambient glow
  const glow = ctx.createRadialGradient(
    width * 0.8,
    height * 0.14,
    0,
    width * 0.8,
    height * 0.14,
    width * 0.65,
  )
  glow.addColorStop(0, 'rgba(255,255,255,0.22)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)

  // 2. Top badge + headline + subheadline
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let cursorY = height * 0.075

  if (slide.badgeText) {
    const badgeFont = Math.round(width * 0.032)
    ctx.font = `600 ${badgeFont}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
    const textW = ctx.measureText(slide.badgeText).width
    const padX = badgeFont * 0.9
    const pillW = textW + padX * 2
    const pillH = badgeFont * 1.75
    ctx.fillStyle = 'rgba(255,255,255,0.18)'
    ctx.beginPath()
    ctx.roundRect((width - pillW) / 2, cursorY - pillH / 2, pillW, pillH, pillH / 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.fillText(slide.badgeText, width / 2, cursorY + 1)
    cursorY += pillH * 1.25
  }

  if (slide.headline) {
    const headFont = Math.round(width * 0.072)
    ctx.font = `700 ${headFont}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.24)'
    ctx.shadowBlur = 18
    ctx.fillText(slide.headline, width / 2, cursorY + headFont * 0.45, width * 0.88)
    ctx.shadowBlur = 0
    cursorY += headFont * 1.35
  }

  if (slide.subheadline) {
    const subFont = Math.round(width * 0.036)
    ctx.font = `500 ${subFont}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
    ctx.fillStyle = 'rgba(255,255,255,0.86)'
    ctx.fillText(slide.subheadline, width / 2, cursorY + subFont * 0.4, width * 0.86)
  }

  // 3. Device frame & real screenshot
  const screenW = Math.round(width * 0.78)
  const screenH = Math.round(height * 0.67)
  const bezel = slide.deviceFrame === 'frameless' ? 0 : Math.round(width * 0.022)
  const screenX = Math.round((width - screenW) / 2)
  const screenY = Math.round(height * 0.27)
  const radius = Math.round(width * 0.065)

  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)'
  ctx.shadowBlur = width * 0.055
  ctx.shadowOffsetY = height * 0.015
  ctx.fillStyle = '#111827'
  ctx.beginPath()
  ctx.roundRect(
    screenX - bezel,
    screenY - bezel,
    screenW + bezel * 2,
    screenH + bezel * 2,
    radius + bezel,
  )
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(screenX, screenY, screenW, screenH, radius)
  ctx.clip()

  if (slide.rawScreenshotBlobId) {
    try {
      const shot = await loadImage(blobUrl(slide.rawScreenshotBlobId))
      const scale = Math.max(screenW / shot.width, screenH / shot.height)
      ctx.drawImage(
        shot,
        screenX + (screenW - shot.width * scale) / 2,
        screenY + (screenH - shot.height * scale) / 2,
        shot.width * scale,
        shot.height * scale,
      )
    } catch {
      ctx.fillStyle = '#f1f5f9'
      ctx.fillRect(screenX, screenY, screenW, screenH)
    }
  } else {
    ctx.fillStyle = '#f8fafc'
    ctx.fillRect(screenX, screenY, screenW, screenH)
    ctx.fillStyle = '#94a3b8'
    ctx.font = `500 ${Math.round(width * 0.035)}px sans-serif`
    ctx.fillText('拖入或上传真机截图', width / 2, screenY + screenH / 2)
  }
  ctx.restore()

  if (slide.deviceFrame === 'iphone') {
    const islandW = Math.round(screenW * 0.26)
    const islandH = Math.round(screenH * 0.026)
    ctx.fillStyle = '#090d16'
    ctx.beginPath()
    ctx.roundRect(
      (width - islandW) / 2,
      screenY + islandH * 0.7,
      islandW,
      islandH,
      islandH / 2,
    )
    ctx.fill()
  }

  return canvas.toDataURL('image/png')
}
