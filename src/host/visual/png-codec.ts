import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync, inflateSync } from 'node:zlib'
import { makePngChunk, normalizeApplePng } from '../parsers/bplist.js'

export interface RgbaBitmap {
  width: number
  height: number
  /** RGBA 4 bytes per pixel */
  data: Uint8Array
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

/**
 * Pure TypeScript PNG decoder supporting 8-bit Grayscale, RGB, Palette, Grayscale+Alpha, and RGBA.
 * On macOS, non-PNG inputs (e.g. JPEG screenshots) are transparently converted via `sips`.
 */
export function decodeImageToRgba(inputBuf: Buffer): RgbaBitmap {
  let buf = normalizeApplePng(inputBuf)
  if (buf.length < 8 || buf[0] !== 0x89 || buf[1] !== 0x50) {
    buf = convertNonPngViaSystemIfAvailable(buf)
  }
  if (buf.length < 33 || buf[0] !== 0x89 || buf[1] !== 0x50) {
    throw new Error('暂不支持直接解码非 PNG 位图（请上传 PNG，或在工作台中自动转换）')
  }

  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 8
  let colorType = 6
  let palette: Buffer | null = null
  let trns: Buffer | null = null
  const idatChunks: Buffer[] = []

  while (offset + 8 <= buf.length) {
    const len = buf.readUInt32BE(offset)
    const type = buf.toString('ascii', offset + 4, offset + 8)
    const chunkData = buf.subarray(offset + 8, offset + 8 + len)
    if (type === 'IHDR') {
      width = chunkData.readUInt32BE(0)
      height = chunkData.readUInt32BE(4)
      bitDepth = chunkData[8]
      colorType = chunkData[9]
    } else if (type === 'PLTE') {
      palette = chunkData
    } else if (type === 'tRNS') {
      trns = chunkData
    } else if (type === 'IDAT') {
      idatChunks.push(chunkData)
    } else if (type === 'IEND') {
      break
    }
    offset += 12 + len
  }

  if (width <= 0 || height <= 0 || idatChunks.length === 0) {
    throw new Error('损坏的 PNG 图像数据')
  }
  if (bitDepth !== 8) {
    // Fallback via sips on macOS for 16-bit / <8-bit indexed PNGs
    const converted = convertNonPngViaSystemIfAvailable(buf, true)
    if (converted !== buf) return decodeImageToRgba(converted)
    throw new Error(`仅支持 8-bit 通道 PNG (当前 bitDepth=${bitDepth})`)
  }

  const channels =
    colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 || colorType === 3 ? 1 : 4
  const bpp = channels
  const rowBytes = width * bpp
  const inflated = inflateSync(Buffer.concat(idatChunks))

  const recon = new Uint8Array(height * rowBytes)
  for (let y = 0; y < height; y++) {
    const filterType = inflated[y * (1 + rowBytes)]
    const srcStart = y * (1 + rowBytes) + 1
    const dstStart = y * rowBytes
    const prevStart = (y - 1) * rowBytes

    for (let x = 0; x < rowBytes; x++) {
      const raw = inflated[srcStart + x]
      const left = x >= bpp ? recon[dstStart + x - bpp] : 0
      const up = y > 0 ? recon[prevStart + x] : 0
      const upLeft = y > 0 && x >= bpp ? recon[prevStart + x - bpp] : 0

      let val = raw
      if (filterType === 1) val = (raw + left) & 0xff
      else if (filterType === 2) val = (raw + up) & 0xff
      else if (filterType === 3) val = (raw + ((left + up) >>> 1)) & 0xff
      else if (filterType === 4) val = (raw + paethPredictor(left, up, upLeft)) & 0xff
      recon[dstStart + x] = val
    }
  }

  const rgba = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const outIdx = i * 4
    if (colorType === 6) {
      const inIdx = i * 4
      rgba[outIdx] = recon[inIdx]
      rgba[outIdx + 1] = recon[inIdx + 1]
      rgba[outIdx + 2] = recon[inIdx + 2]
      rgba[outIdx + 3] = recon[inIdx + 3]
    } else if (colorType === 2) {
      const inIdx = i * 3
      rgba[outIdx] = recon[inIdx]
      rgba[outIdx + 1] = recon[inIdx + 1]
      rgba[outIdx + 2] = recon[inIdx + 2]
      rgba[outIdx + 3] = 255
    } else if (colorType === 4) {
      const inIdx = i * 2
      rgba[outIdx] = recon[inIdx]
      rgba[outIdx + 1] = recon[inIdx]
      rgba[outIdx + 2] = recon[inIdx]
      rgba[outIdx + 3] = recon[inIdx + 1]
    } else if (colorType === 0) {
      const v = recon[i]
      rgba[outIdx] = v
      rgba[outIdx + 1] = v
      rgba[outIdx + 2] = v
      rgba[outIdx + 3] = 255
    } else if (colorType === 3 && palette) {
      const idx = recon[i]
      rgba[outIdx] = palette[idx * 3] ?? 0
      rgba[outIdx + 1] = palette[idx * 3 + 1] ?? 0
      rgba[outIdx + 2] = palette[idx * 3 + 2] ?? 0
      rgba[outIdx + 3] = trns && idx < trns.length ? trns[idx] : 255
    }
  }

  return { width, height, data: rgba }
}

function convertNonPngViaSystemIfAvailable(buf: Buffer, force = false): Buffer {
  if (process.platform !== 'darwin' && !force) return buf
  if (process.platform !== 'darwin') return buf
  const dir = mkdtempSync(join(tmpdir(), 'akl-img-'))
  try {
    const inPath = join(dir, 'in.img')
    const outPath = join(dir, 'out.png')
    writeFileSync(inPath, buf)
    execFileSync('sips', ['-s', 'format', 'png', inPath, '--out', outPath], {
      stdio: 'ignore',
      timeout: 8000,
    })
    return readFileSync(outPath)
  } catch {
    return buf
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * Encode an RgbaBitmap as an **opaque 24-bit RGB PNG (`colorType = 2`)** — guaranteed zero Alpha channel!
 * Any semi-transparent pixel is pre-composited onto `bgRgb` (default white `#FFFFFF`).
 */
export function encodeOpaqueRgbPng(
  bitmap: RgbaBitmap,
  bgRgb: [number, number, number] = [255, 255, 255],
): Buffer {
  const { width, height, data } = bitmap
  const rowStride = 1 + width * 3
  const raw = Buffer.alloc(height * rowStride)

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowStride
    raw[rowOffset] = 0 // Filter 0 (None)
    for (let x = 0; x < width; x++) {
      const srcIdx = (y * width + x) * 4
      const dstIdx = rowOffset + 1 + x * 3
      const a = data[srcIdx + 3] / 255
      raw[dstIdx] = Math.round(data[srcIdx] * a + bgRgb[0] * (1 - a))
      raw[dstIdx + 1] = Math.round(data[srcIdx + 1] * a + bgRgb[1] * (1 - a))
      raw[dstIdx + 2] = Math.round(data[srcIdx + 2] * a + bgRgb[2] * (1 - a))
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bitDepth = 8
  ihdr[9] = 2 // colorType = 2 (Truecolor RGB, NO ALPHA!)
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const compressed = deflateSync(raw, { level: 6 })
  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ])
}

/**
 * Bilinear resize with aspect-fill (cover) or aspect-fit (contain).
 */
export function resizeRgba(
  src: RgbaBitmap,
  targetW: number,
  targetH: number,
  mode: 'cover' | 'stretch' = 'cover',
): RgbaBitmap {
  const dst = new Uint8Array(targetW * targetH * 4)
  const scaleX = src.width / targetW
  const scaleY = src.height / targetH

  let cropW = src.width
  let cropH = src.height
  let offsetX = 0
  let offsetY = 0

  if (mode === 'cover') {
    const srcAspect = src.width / src.height
    const dstAspect = targetW / targetH
    if (srcAspect > dstAspect) {
      cropW = src.height * dstAspect
      offsetX = (src.width - cropW) / 2
    } else {
      cropH = src.width / dstAspect
      offsetY = (src.height - cropH) / 2
    }
  }

  for (let y = 0; y < targetH; y++) {
    const sy =
      mode === 'cover'
        ? offsetY + ((y + 0.5) / targetH) * cropH - 0.5
        : (y + 0.5) * scaleY - 0.5
    const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(sy)))
    const y1 = Math.max(0, Math.min(src.height - 1, y0 + 1))
    const wy = Math.max(0, Math.min(1, sy - y0))

    for (let x = 0; x < targetW; x++) {
      const sx =
        mode === 'cover'
          ? offsetX + ((x + 0.5) / targetW) * cropW - 0.5
          : (x + 0.5) * scaleX - 0.5
      const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(sx)))
      const x1 = Math.max(0, Math.min(src.width - 1, x0 + 1))
      const wx = Math.max(0, Math.min(1, sx - x0))

      const i00 = (y0 * src.width + x0) * 4
      const i10 = (y0 * src.width + x1) * 4
      const i01 = (y1 * src.width + x0) * 4
      const i11 = (y1 * src.width + x1) * 4
      const outIdx = (y * targetW + x) * 4

      for (let c = 0; c < 4; c++) {
        const top = src.data[i00 + c] * (1 - wx) + src.data[i10 + c] * wx
        const bot = src.data[i01 + c] * (1 - wx) + src.data[i11 + c] * wx
        dst[outIdx + c] = Math.round(top * (1 - wy) + bot * wy)
      }
    }
  }

  return { width: targetW, height: targetH, data: dst }
}

export function parseHexColor(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '')
  if (clean.length === 3) {
    return [
      Number.parseInt(clean[0] + clean[0], 16) || fallback[0],
      Number.parseInt(clean[1] + clean[1], 16) || fallback[1],
      Number.parseInt(clean[2] + clean[2], 16) || fallback[2],
    ]
  }
  if (clean.length === 6) {
    return [
      Number.parseInt(clean.slice(0, 2), 16) || fallback[0],
      Number.parseInt(clean.slice(2, 4), 16) || fallback[1],
      Number.parseInt(clean.slice(4, 6), 16) || fallback[2],
    ]
  }
  return fallback
}
