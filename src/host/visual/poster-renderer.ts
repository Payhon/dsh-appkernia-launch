import type { PosterSlide } from '../../shared/types.js'
import {
  decodeImageToRgba,
  encodeOpaqueRgbPng,
  parseHexColor,
  resizeRgba,
  type RgbaBitmap,
} from './png-codec.js'

function signedDistRoundedRect(
  px: number,
  py: number,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  radius: number,
): number {
  const dx = Math.abs(px - cx) - (halfW - radius)
  const dy = Math.abs(py - cy) - (halfH - radius)
  const outDist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0))
  const inDist = Math.min(Math.max(dx, dy), 0)
  return outDist + inDist - radius
}

function blendPixel(
  buf: Uint8Array,
  idx: number,
  r: number,
  g: number,
  b: number,
  alpha: number,
): void {
  if (alpha <= 0) return
  const a = Math.min(1, alpha)
  buf[idx] = Math.round(buf[idx] * (1 - a) + r * a)
  buf[idx + 1] = Math.round(buf[idx + 1] * (1 - a) + g * a)
  buf[idx + 2] = Math.round(buf[idx + 2] * (1 - a) + b * a)
  buf[idx + 3] = 255
}

/**
 * Pure Host-side poster compositor that frames a real device screenshot inside a smooth
 * anti-aliased bezel over a gradient / artwork backdrop, outputting an opaque 24-bit RGB PNG.
 * Used when `launch_compose_posters` runs headlessly via Agent Tools (while the Web Workbench
 * also supports full rich typography via HTML5 Canvas and uploads directly).
 */
export function renderPosterSlidePng(params: {
  width: number
  height: number
  slide: PosterSlide
  screenshotBuf?: Buffer | null
  backgroundBuf?: Buffer | null
}): Buffer {
  const { width, height, slide } = params
  const canvas = new Uint8Array(width * height * 4)

  const startRgb = parseHexColor(slide.bgStartColor || '#1e293b', [30, 41, 59])
  const endRgb = parseHexColor(slide.bgEndColor || '#3b82f6', [59, 130, 246])
  const accentRgb = parseHexColor(slide.accentColor || '#60a5fa', [96, 165, 250])

  if (params.backgroundBuf) {
    try {
      const bgDecoded = decodeImageToRgba(params.backgroundBuf)
      const bgResized = resizeRgba(bgDecoded, width, height, 'cover')
      canvas.set(bgResized.data)
      // Subtle top vignette for visual polish
      for (let y = 0; y < height; y++) {
        const shade = Math.max(0, 0.42 * (1 - y / (height * 0.45)))
        if (shade <= 0) continue
        for (let x = 0; x < width; x++) {
          blendPixel(canvas, (y * width + x) * 4, 10, 15, 28, shade)
        }
      }
    } catch {
      fillGradient(canvas, width, height, startRgb, endRgb, accentRgb)
    }
  } else {
    fillGradient(canvas, width, height, startRgb, endRgb, accentRgb)
  }

  // Decorative accent pill bar at top (visual anchor for header region)
  const pillW = Math.round(width * 0.22)
  const pillH = Math.max(8, Math.round(height * 0.008))
  const pillCx = width / 2
  const pillCy = Math.round(height * 0.085)
  drawRoundedRect(canvas, width, height, pillCx, pillCy, pillW / 2, pillH / 2, pillH / 2, accentRgb, 0.85)

  // Device frame placement (lower 74% of poster)
  const isFrameless = slide.deviceFrame === 'frameless'
  const screenW = Math.round(width * 0.78)
  const screenH = Math.round(height * 0.68)
  const framePad = isFrameless ? 0 : Math.max(12, Math.round(width * 0.022))
  const outerHalfW = screenW / 2 + framePad
  const outerHalfH = screenH / 2 + framePad
  const frameCx = width / 2
  const frameCy = Math.round(height * 0.58)
  const outerRadius = Math.round(width * 0.075)
  const innerRadius = Math.max(12, outerRadius - framePad)

  // Soft drop shadow
  const shadowMargin = Math.round(width * 0.05)
  const sx0 = Math.max(0, Math.floor(frameCx - outerHalfW - shadowMargin))
  const sx1 = Math.min(width - 1, Math.ceil(frameCx + outerHalfW + shadowMargin))
  const sy0 = Math.max(0, Math.floor(frameCy - outerHalfH - shadowMargin))
  const sy1 = Math.min(height - 1, Math.ceil(frameCy + outerHalfH + shadowMargin * 1.4))
  for (let y = sy0; y <= sy1; y++) {
    for (let x = sx0; x <= sx1; x++) {
      const dist = signedDistRoundedRect(
        x,
        y - height * 0.012,
        frameCx,
        frameCy,
        outerHalfW,
        outerHalfH,
        outerRadius,
      )
      if (dist > 0 && dist < shadowMargin) {
        const t = 1 - dist / shadowMargin
        blendPixel(canvas, (y * width + x) * 4, 0, 0, 0, 0.36 * t * t)
      }
    }
  }

  // Bezel shell
  if (!isFrameless) {
    drawRoundedRect(
      canvas,
      width,
      height,
      frameCx,
      frameCy,
      outerHalfW,
      outerHalfH,
      outerRadius,
      [18, 22, 31],
      1,
    )
  }

  // Composite real screenshot inside inner screen rounded rect
  let screenBitmap: RgbaBitmap | null = null
  if (params.screenshotBuf) {
    try {
      const rawScreen = decodeImageToRgba(params.screenshotBuf)
      screenBitmap = resizeRgba(rawScreen, screenW, screenH, 'cover')
    } catch {
      screenBitmap = null
    }
  }

  const scX0 = Math.round(frameCx - screenW / 2)
  const scY0 = Math.round(frameCy - screenH / 2)
  for (let y = 0; y < screenH; y++) {
    const py = scY0 + y
    if (py < 0 || py >= height) continue
    for (let x = 0; x < screenW; x++) {
      const px = scX0 + x
      if (px < 0 || px >= width) continue
      const dist = signedDistRoundedRect(
        px,
        py,
        frameCx,
        frameCy,
        screenW / 2,
        screenH / 2,
        innerRadius,
      )
      if (dist <= 1) {
        const aa = dist <= -1 ? 1 : (1 - dist) / 2
        const dstIdx = (py * width + px) * 4
        if (screenBitmap) {
          const sIdx = (y * screenW + x) * 4
          blendPixel(
            canvas,
            dstIdx,
            screenBitmap.data[sIdx],
            screenBitmap.data[sIdx + 1],
            screenBitmap.data[sIdx + 2],
            aa * (screenBitmap.data[sIdx + 3] / 255),
          )
        } else {
          blendPixel(canvas, dstIdx, 241, 245, 249, aa)
        }
      }
    }
  }

  // Dynamic Island / camera notch subtle detail for iPhone frame
  if (slide.deviceFrame === 'iphone') {
    const islandW = Math.round(screenW * 0.26)
    const islandH = Math.max(12, Math.round(screenH * 0.026))
    drawRoundedRect(
      canvas,
      width,
      height,
      frameCx,
      scY0 + Math.round(islandH * 1.35),
      islandW / 2,
      islandH / 2,
      islandH / 2,
      [12, 14, 20],
      0.96,
    )
  }

  return encodeOpaqueRgbPng({ width, height, data: canvas }, startRgb)
}

export function renderSolidOrResizedAssetPng(params: {
  sourceBuf?: Buffer | null
  width: number
  height: number
  bgStartHex?: string
  bgEndHex?: string
}): Buffer {
  if (params.sourceBuf) {
    const decoded = decodeImageToRgba(params.sourceBuf)
    const resized = resizeRgba(decoded, params.width, params.height, 'cover')
    return encodeOpaqueRgbPng(resized, [255, 255, 255])
  }
  const canvas = new Uint8Array(params.width * params.height * 4)
  const c1 = parseHexColor(params.bgStartHex || '#1d4ed8', [29, 78, 216])
  const c2 = parseHexColor(params.bgEndHex || '#0ea5e9', [14, 165, 233])
  fillGradient(canvas, params.width, params.height, c1, c2, [147, 197, 253])
  return encodeOpaqueRgbPng({ width: params.width, height: params.height, data: canvas }, c1)
}

function fillGradient(
  canvas: Uint8Array,
  width: number,
  height: number,
  startRgb: [number, number, number],
  endRgb: [number, number, number],
  glowRgb: [number, number, number],
): void {
  const glowCx = width * 0.78
  const glowCy = height * 0.16
  const glowRadius = Math.max(width, height) * 0.55

  for (let y = 0; y < height; y++) {
    const ty = y / Math.max(1, height - 1)
    for (let x = 0; x < width; x++) {
      const tx = x / Math.max(1, width - 1)
      const t = Math.min(1, Math.max(0, ty * 0.75 + tx * 0.25))
      let r = startRgb[0] * (1 - t) + endRgb[0] * t
      let g = startRgb[1] * (1 - t) + endRgb[1] * t
      let b = startRgb[2] * (1 - t) + endRgb[2] * t

      const dist = Math.hypot(x - glowCx, y - glowCy)
      if (dist < glowRadius) {
        const w = (1 - dist / glowRadius) ** 2 * 0.32
        r = r * (1 - w) + glowRgb[0] * w
        g = g * (1 - w) + glowRgb[1] * w
        b = b * (1 - w) + glowRgb[2] * w
      }

      const idx = (y * width + x) * 4
      canvas[idx] = Math.round(r)
      canvas[idx + 1] = Math.round(g)
      canvas[idx + 2] = Math.round(b)
      canvas[idx + 3] = 255
    }
  }
}

function drawRoundedRect(
  canvas: Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  radius: number,
  rgb: [number, number, number],
  opacity: number,
): void {
  const x0 = Math.max(0, Math.floor(cx - halfW - 2))
  const x1 = Math.min(width - 1, Math.ceil(cx + halfW + 2))
  const y0 = Math.max(0, Math.floor(cy - halfH - 2))
  const y1 = Math.min(height - 1, Math.ceil(cy + halfH + 2))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dist = signedDistRoundedRect(x, y, cx, cy, halfW, halfH, radius)
      if (dist <= 1) {
        const aa = dist <= -1 ? 1 : (1 - dist) / 2
        blendPixel(canvas, (y * width + x) * 4, rgb[0], rgb[1], rgb[2], opacity * aa)
      }
    }
  }
}
