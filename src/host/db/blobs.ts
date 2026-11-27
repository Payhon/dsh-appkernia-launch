import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join, resolve } from 'node:path'

export interface ImageDimensionInfo {
  width: number
  height: number
  hasAlpha: boolean
  mimeType: string
  ext: string
}

/**
 * Inspect PNG / JPEG / WebP image header for pixel dimensions & Alpha channel presence.
 * Critical for Apple App Store icon & screenshot validation (no alpha channel allowed).
 */
export function inspectImageBuffer(buf: Buffer): ImageDimensionInfo | null {
  // PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR chunk
  if (
    buf.length >= 29 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    const width = buf.readUInt32BE(16)
    const height = buf.readUInt32BE(20)
    const colorType = buf[25]
    // PNG colorType: 4 = Grayscale+Alpha, 6 = RGBA; also check tRNS chunk for indexed/RGB transparency
    let hasAlpha = colorType === 4 || colorType === 6
    if (!hasAlpha) {
      let offset = 8
      while (offset + 8 <= buf.length) {
        const len = buf.readUInt32BE(offset)
        const type = buf.toString('ascii', offset + 4, offset + 8)
        if (type === 'tRNS') {
          hasAlpha = true
          break
        }
        if (type === 'IDAT' || type === 'IEND') break
        offset += 12 + len
      }
    }
    return { width, height, hasAlpha, mimeType: 'image/png', ext: '.png' }
  }

  // JPEG: FF D8 ... SOF0/SOF1/SOF2 markers
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++
        continue
      }
      const marker = buf[offset + 1]
      if (marker === 0xff) {
        offset++
        continue
      }
      if (marker === 0xd8 || marker === 0xd9) {
        offset += 2
        continue
      }
      const segLen = buf.readUInt16BE(offset + 2)
      if (segLen < 2) break
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        const height = buf.readUInt16BE(offset + 5)
        const width = buf.readUInt16BE(offset + 7)
        return { width, height, hasAlpha: false, mimeType: 'image/jpeg', ext: '.jpg' }
      }
      offset += 2 + segLen
    }
  }

  // WebP: RIFF .... WEBP
  if (
    buf.length >= 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunk = buf.toString('ascii', 12, 16)
    if (chunk === 'VP8X' && buf.length >= 30) {
      const flags = buf[20]
      const hasAlpha = Boolean(flags & 0x10)
      const width = 1 + buf.readUIntLE(24, 3)
      const height = 1 + buf.readUIntLE(27, 3)
      return { width, height, hasAlpha, mimeType: 'image/webp', ext: '.webp' }
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      const width = buf.readUInt16LE(26) & 0x3fff
      const height = buf.readUInt16LE(28) & 0x3fff
      return { width, height, hasAlpha: false, mimeType: 'image/webp', ext: '.webp' }
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const b0 = buf[21]
      const b1 = buf[22]
      const b2 = buf[23]
      const b3 = buf[24]
      const width = 1 + (((b1 & 0x3f) << 8) | b0)
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6))
      const hasAlpha = Boolean(b3 & 0x10)
      return { width, height, hasAlpha, mimeType: 'image/webp', ext: '.webp' }
    }
  }

  return null
}

export function guessMimeByExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.png':
      return 'image/png'
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.webp':
      return 'image/webp'
    case '.pdf':
      return 'application/pdf'
    case '.ipa':
      return 'application/octet-stream'
    case '.apk':
      return 'application/vnd.android.package-archive'
    case '.aab':
      return 'application/x-authorware-bin'
    case '.app':
    case '.hap':
      return 'application/octet-stream'
    default:
      return 'application/octet-stream'
  }
}

export async function sha256File(filePath: string): Promise<string> {
  const hash = createHash('sha256')
  await new Promise<void>((resolvePromise, rejectPromise) => {
    const stream = createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', () => resolvePromise())
    stream.on('error', rejectPromise)
  })
  return hash.digest('hex')
}

export interface IngestedBlobInput {
  id: string
  sha256: string
  mimeType: string
  ext: string
  byteSize: number
  width: number | null
  height: number | null
  hasAlpha: boolean | null
  storageKind: 'managed' | 'reference'
  filePath: string
  originalName: string
}

export class ContentAddressedBlobStore {
  readonly blobsDir: string

  constructor(dataDir: string) {
    this.blobsDir = join(dataDir, 'blobs')
    mkdirSync(this.blobsDir, { recursive: true })
  }

  ingestBuffer(buffer: Buffer, originalName: string, mimeOverride?: string): IngestedBlobInput {
    const sha256 = createHash('sha256').update(buffer).digest('hex')
    const img = inspectImageBuffer(buffer)
    const rawExt = extname(originalName).toLowerCase()
    const ext = img?.ext ?? (rawExt || '.bin')
    const mimeType = mimeOverride ?? img?.mimeType ?? guessMimeByExt(ext)
    const subDir = join(this.blobsDir, sha256.slice(0, 2))
    mkdirSync(subDir, { recursive: true })
    const destPath = join(subDir, `${sha256}${ext}`)
    if (!existsSync(destPath)) {
      writeFileSync(destPath, buffer)
    }
    return {
      id: `blob_${sha256.slice(0, 20)}`,
      sha256,
      mimeType,
      ext,
      byteSize: buffer.length,
      width: img?.width ?? null,
      height: img?.height ?? null,
      hasAlpha: img?.hasAlpha ?? null,
      storageKind: 'managed',
      filePath: destPath,
      originalName: basename(originalName || `${randomUUID()}${ext}`),
    }
  }

  async ingestFile(
    sourcePath: string,
    mode: 'managed' | 'reference',
  ): Promise<IngestedBlobInput> {
    const absPath = resolve(sourcePath)
    const stat = statSync(absPath)
    if (!stat.isFile()) {
      throw new Error(`不是有效的文件路径: ${absPath}`)
    }
    const sha256 = await sha256File(absPath)
    const rawExt = extname(absPath).toLowerCase() || '.bin'
    let img: ImageDimensionInfo | null = null
    if (['.png', '.jpg', '.jpeg', '.webp'].includes(rawExt) && stat.size <= 50_000_000) {
      img = inspectImageBuffer(readFileSync(absPath))
    }
    const ext = img?.ext ?? rawExt
    const mimeType = img?.mimeType ?? guessMimeByExt(ext)

    let storedPath = absPath
    if (mode === 'managed') {
      const subDir = join(this.blobsDir, sha256.slice(0, 2))
      mkdirSync(subDir, { recursive: true })
      storedPath = join(subDir, `${sha256}${ext}`)
      if (!existsSync(storedPath)) {
        copyFileSync(absPath, storedPath)
      }
    }

    return {
      id: mode === 'managed' ? `blob_${sha256.slice(0, 20)}` : `ref_${sha256.slice(0, 20)}`,
      sha256,
      mimeType,
      ext,
      byteSize: stat.size,
      width: img?.width ?? null,
      height: img?.height ?? null,
      hasAlpha: img?.hasAlpha ?? null,
      storageKind: mode,
      filePath: storedPath,
      originalName: basename(absPath),
    }
  }
}
