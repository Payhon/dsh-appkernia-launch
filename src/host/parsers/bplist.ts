import { deflateSync, inflateRawSync } from 'node:zlib'

/**
 * Pure TypeScript parser for Apple Binary Plist (bplist00) and XML Info.plist,
 * plus Apple Xcode CgBI PNG -> standard PNG converter.
 */
export function parsePlistBuffer(buf: Buffer): Record<string, unknown> {
  if (buf.length >= 8 && buf.toString('ascii', 0, 8) === 'bplist00') {
    const val = parseBinaryPlist(buf)
    return val && typeof val === 'object' && !Array.isArray(val)
      ? (val as Record<string, unknown>)
      : {}
  }
  const xml = buf.toString('utf8')
  return parseXmlPlist(xml)
}

function readUIntBE(buf: Buffer, offset: number, byteLen: number): number {
  let result = 0
  for (let i = 0; i < byteLen; i++) {
    result = result * 256 + buf[offset + i]
  }
  return result
}

function parseBinaryPlist(buf: Buffer): unknown {
  if (buf.length < 40) return {}
  const trailer = buf.subarray(buf.length - 32)
  const offsetIntSize = trailer[6]
  const objectRefSize = trailer[7]
  const numObjects = readUIntBE(trailer, 8, 8)
  const topObject = readUIntBE(trailer, 16, 8)
  const offsetTableOffset = readUIntBE(trailer, 24, 8)

  if (numObjects <= 0 || offsetTableOffset + numObjects * offsetIntSize > buf.length - 32) {
    return {}
  }

  const offsets: number[] = []
  for (let i = 0; i < numObjects; i++) {
    offsets.push(readUIntBE(buf, offsetTableOffset + i * offsetIntSize, offsetIntSize))
  }

  const visited = new Set<number>()

  function readLength(pos: number, lowNibble: number): { len: number; nextPos: number } {
    if (lowNibble !== 0x0f) return { len: lowNibble, nextPos: pos }
    const intMarker = buf[pos]
    const sizePow = intMarker & 0x0f
    const byteCount = 1 << sizePow
    return {
      len: readUIntBE(buf, pos + 1, byteCount),
      nextPos: pos + 1 + byteCount,
    }
  }

  function decodeObject(objIdx: number): unknown {
    if (objIdx < 0 || objIdx >= offsets.length || visited.has(objIdx)) return null
    visited.add(objIdx)
    try {
      const pos = offsets[objIdx]
      const marker = buf[pos]
      const high = (marker & 0xf0) >> 4
      const low = marker & 0x0f

      switch (high) {
        case 0x0:
          if (low === 0x08) return false
          if (low === 0x09) return true
          return null
        case 0x1: {
          const byteCount = 1 << low
          return readUIntBE(buf, pos + 1, byteCount)
        }
        case 0x2: {
          const byteCount = 1 << low
          if (byteCount === 4) return buf.readFloatBE(pos + 1)
          if (byteCount === 8) return buf.readDoubleBE(pos + 1)
          return 0
        }
        case 0x3: {
          const seconds = buf.readDoubleBE(pos + 1)
          return new Date((seconds + 978307200) * 1000).toISOString()
        }
        case 0x4: {
          const { len, nextPos } = readLength(pos + 1, low)
          return buf.subarray(nextPos, nextPos + len).toString('base64')
        }
        case 0x5: {
          const { len, nextPos } = readLength(pos + 1, low)
          return buf.toString('latin1', nextPos, nextPos + len)
        }
        case 0x6: {
          const { len, nextPos } = readLength(pos + 1, low)
          const strBytes = buf.subarray(nextPos, nextPos + len * 2)
          const swapped = Buffer.alloc(strBytes.length)
          for (let i = 0; i + 1 < strBytes.length; i += 2) {
            swapped[i] = strBytes[i + 1]
            swapped[i + 1] = strBytes[i]
          }
          return swapped.toString('utf16le')
        }
        case 0xa: {
          const { len, nextPos } = readLength(pos + 1, low)
          const items: unknown[] = []
          for (let i = 0; i < len; i++) {
            const ref = readUIntBE(buf, nextPos + i * objectRefSize, objectRefSize)
            items.push(decodeObject(ref))
          }
          return items
        }
        case 0xd: {
          const { len, nextPos } = readLength(pos + 1, low)
          const dict: Record<string, unknown> = {}
          const valStart = nextPos + len * objectRefSize
          for (let i = 0; i < len; i++) {
            const keyRef = readUIntBE(buf, nextPos + i * objectRefSize, objectRefSize)
            const valRef = readUIntBE(buf, valStart + i * objectRefSize, objectRefSize)
            const key = decodeObject(keyRef)
            if (typeof key === 'string') {
              dict[key] = decodeObject(valRef)
            }
          }
          return dict
        }
        default:
          return null
      }
    } finally {
      visited.delete(objIdx)
    }
  }

  return decodeObject(topObject)
}

function unescapeXml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function parseXmlPlist(xml: string): Record<string, unknown> {
  const dictMatch = /<plist[^>]*>\s*<dict>([\s\S]*)<\/dict>\s*<\/plist>/i.exec(xml)
  const body = dictMatch ? dictMatch[1] : xml
  const result: Record<string, unknown> = {}

  const pairRegex =
    /<key>([\s\S]*?)<\/key>\s*(?:<string>([\s\S]*?)<\/string>|<integer>([\s\S]*?)<\/integer>|<(true|false)\s*\/>|<array>([\s\S]*?)<\/array>|<dict>([\s\S]*?)<\/dict>)/gi
  let match: RegExpExecArray | null
  while ((match = pairRegex.exec(body)) !== null) {
    const key = unescapeXml(match[1].trim())
    if (match[2] !== undefined) {
      result[key] = unescapeXml(match[2].trim())
    } else if (match[3] !== undefined) {
      result[key] = Number.parseInt(match[3].trim(), 10)
    } else if (match[4] !== undefined) {
      result[key] = match[4].toLowerCase() === 'true'
    } else if (match[5] !== undefined) {
      const items: string[] = []
      const strRe = /<string>([\s\S]*?)<\/string>/gi
      let sm: RegExpExecArray | null
      while ((sm = strRe.exec(match[5])) !== null) {
        items.push(unescapeXml(sm[1].trim()))
      }
      result[key] = items
    } else if (match[6] !== undefined) {
      result[key] = parseXmlPlist(`<plist><dict>${match[6]}</dict></plist>`)
    }
  }
  return result
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

export function makePngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 4, 'ascii')
  data.copy(out, 8)
  const crc = crc32(out.subarray(4, 8 + data.length))
  out.writeUInt32BE(crc, 8 + data.length)
  return out
}

/**
 * Normalize Apple Xcode CgBI-crushed PNG into standard browser-readable PNG.
 * Returns original buffer unchanged if it is already a standard PNG.
 */
export function normalizeApplePng(buf: Buffer): Buffer {
  if (
    buf.length < 32 ||
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf.toString('ascii', 12, 16) !== 'CgBI'
  ) {
    return buf
  }
  try {
    let offset = 8
    let ihdrData: Buffer | null = null
    const idatParts: Buffer[] = []
    while (offset + 8 <= buf.length) {
      const len = buf.readUInt32BE(offset)
      const type = buf.toString('ascii', offset + 4, offset + 8)
      const data = buf.subarray(offset + 8, offset + 8 + len)
      if (type === 'IHDR') ihdrData = Buffer.from(data)
      else if (type === 'IDAT') idatParts.push(data)
      else if (type === 'IEND') break
      offset += 12 + len
    }
    if (!ihdrData || idatParts.length === 0) return buf
    const width = ihdrData.readUInt32BE(0)
    const height = ihdrData.readUInt32BE(4)
    const bitDepth = ihdrData[8]
    const colorType = ihdrData[9]
    if (bitDepth !== 8 || colorType !== 6) return buf

    // Apple CgBI IDAT uses raw deflate (no zlib 2-byte header) + BGRA premultiplied bytes
    const rawPixels = inflateRawSync(Buffer.concat(idatParts))
    const stride = 1 + width * 4
    if (rawPixels.length < stride * height) return buf

    const fixed = Buffer.from(rawPixels)
    for (let y = 0; y < height; y++) {
      const rowStart = y * stride + 1
      for (let x = 0; x < width; x++) {
        const px = rowStart + x * 4
        const b = fixed[px]
        const r = fixed[px + 2]
        fixed[px] = r
        fixed[px + 2] = b
      }
    }

    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const compressed = deflateSync(fixed)
    return Buffer.concat([
      sig,
      makePngChunk('IHDR', ihdrData),
      makePngChunk('IDAT', compressed),
      makePngChunk('IEND', Buffer.alloc(0)),
    ])
  } catch {
    return buf
  }
}
