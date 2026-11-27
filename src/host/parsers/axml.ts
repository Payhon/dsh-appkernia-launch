export interface ParsedAndroidManifest {
  packageName: string
  versionCode: string
  versionName: string
  minSdkVersion: string
  targetSdkVersion: string
  appLabel: string
  permissions: string[]
}

/**
 * Parse compiled Android Binary XML (AXML 0x00080003) from .apk AndroidManifest.xml.
 */
export function parseAndroidBinaryXml(buf: Buffer): ParsedAndroidManifest {
  const result: ParsedAndroidManifest = {
    packageName: '',
    versionCode: '',
    versionName: '',
    minSdkVersion: '',
    targetSdkVersion: '',
    appLabel: '',
    permissions: [],
  }
  if (buf.length < 16) return result
  const magic = buf.readUInt32LE(0)
  if (magic !== 0x00080003) {
    // Possibly plain text XML (e.g. test fixtures)
    const text = buf.toString('utf8')
    if (text.includes('<manifest')) return parsePlainAndroidManifestXml(text)
    return result
  }

  let strings: string[] = []
  let pos = 8
  while (pos + 8 <= buf.length) {
    const chunkType = buf.readUInt16LE(pos)
    const headerSize = buf.readUInt16LE(pos + 2)
    const chunkSize = buf.readUInt32LE(pos + 4)
    if (chunkSize < 8 || pos + chunkSize > buf.length) break

    if (chunkType === 0x0001) {
      strings = decodeStringPool(buf.subarray(pos, pos + chunkSize))
    } else if (chunkType === 0x0102) {
      // RES_XML_START_ELEMENT_TYPE
      const nameIdx = buf.readInt32LE(pos + 20)
      const tagName = strings[nameIdx] ?? ''
      const attrStart = pos + 16 + buf.readUInt16LE(pos + 24)
      const attrSize = buf.readUInt16LE(pos + 26)
      const attrCount = buf.readUInt16LE(pos + 28)

      const attrs: Record<string, string> = {}
      for (let i = 0; i < attrCount; i++) {
        const aPos = attrStart + i * (attrSize || 20)
        if (aPos + 20 > pos + chunkSize) break
        const attrNameIdx = buf.readInt32LE(aPos + 4)
        const rawValIdx = buf.readInt32LE(aPos + 8)
        const dataType = buf[aPos + 15]
        const dataVal = buf.readUInt32LE(aPos + 16)
        const attrName = strings[attrNameIdx] ?? ''

        let val = ''
        if (rawValIdx >= 0 && strings[rawValIdx] !== undefined) {
          val = strings[rawValIdx]
        } else if (dataType === 0x03 && strings[dataVal] !== undefined) {
          val = strings[dataVal]
        } else if (dataType === 0x10 || dataType === 0x11) {
          val = String(dataVal)
        } else if (dataType === 0x12) {
          val = dataVal !== 0 ? 'true' : 'false'
        }
        if (attrName) attrs[attrName] = val
      }

      if (tagName === 'manifest') {
        result.packageName = attrs.package || result.packageName
        result.versionCode = attrs.versionCode || result.versionCode
        result.versionName = attrs.versionName || result.versionName
      } else if (tagName === 'uses-sdk') {
        result.minSdkVersion = attrs.minSdkVersion || result.minSdkVersion
        result.targetSdkVersion = attrs.targetSdkVersion || result.targetSdkVersion
      } else if (tagName === 'uses-permission' || tagName === 'uses-permission-sdk-23') {
        if (attrs.name && !result.permissions.includes(attrs.name)) {
          result.permissions.push(attrs.name)
        }
      } else if (tagName === 'application' && attrs.label && !attrs.label.startsWith('@')) {
        result.appLabel = attrs.label
      }
    }

    pos += chunkSize
    // Suppress unused headerSize lint
    void headerSize
  }

  return result
}

function decodeStringPool(chunk: Buffer): string[] {
  const stringCount = chunk.readUInt32LE(8)
  const flags = chunk.readUInt32LE(16)
  const stringsStart = chunk.readUInt32LE(20)
  const isUtf8 = Boolean(flags & (1 << 8))
  const out: string[] = []

  for (let i = 0; i < stringCount; i++) {
    const offsetEntryPos = 28 + i * 4
    if (offsetEntryPos + 4 > chunk.length) break
    const strPos = stringsStart + chunk.readUInt32LE(offsetEntryPos)
    if (strPos >= chunk.length) {
      out.push('')
      continue
    }
    if (isUtf8) {
      let p = strPos
      // Skip UTF-16 char count varint
      p += chunk[p] & 0x80 ? 2 : 1
      // Read UTF-8 byte length varint
      let byteLen = chunk[p]
      if (byteLen & 0x80) {
        byteLen = ((byteLen & 0x7f) << 8) | chunk[p + 1]
        p += 2
      } else {
        p += 1
      }
      out.push(chunk.toString('utf8', p, Math.min(chunk.length, p + byteLen)))
    } else {
      let p = strPos
      let charLen = chunk.readUInt16LE(p)
      if (charLen & 0x8000) {
        charLen = ((charLen & 0x7fff) << 16) | chunk.readUInt16LE(p + 2)
        p += 4
      } else {
        p += 2
      }
      out.push(chunk.toString('utf16le', p, Math.min(chunk.length, p + charLen * 2)))
    }
  }
  return out
}

function parsePlainAndroidManifestXml(xml: string): ParsedAndroidManifest {
  const pkg = /\bpackage="([^"]+)"/.exec(xml)?.[1] ?? ''
  const vc = /\bandroid:versionCode="([^"]+)"/.exec(xml)?.[1] ?? ''
  const vn = /\bandroid:versionName="([^"]+)"/.exec(xml)?.[1] ?? ''
  const minSdk = /\bandroid:minSdkVersion="([^"]+)"/.exec(xml)?.[1] ?? ''
  const targetSdk = /\bandroid:targetSdkVersion="([^"]+)"/.exec(xml)?.[1] ?? ''
  const label = /<application[^>]*\bandroid:label="([^"@][^"]*)"/.exec(xml)?.[1] ?? ''
  const perms: string[] = []
  const permRe = /<uses-permission[^>]*\bandroid:name="([^"]+)"/g
  let m: RegExpExecArray | null
  while ((m = permRe.exec(xml)) !== null) {
    if (!perms.includes(m[1])) perms.push(m[1])
  }
  return {
    packageName: pkg,
    versionCode: vc,
    versionName: vn,
    minSdkVersion: minSdk,
    targetSdkVersion: targetSdk,
    appLabel: label,
    permissions: perms,
  }
}

/**
 * Parse Android App Bundle (.aab) protobuf `base/manifest/AndroidManifest.xml`
 * (`aapt.pb.XmlNode`) without external protobuf dependencies.
 */
export function parseAabProtobufManifest(buf: Buffer): ParsedAndroidManifest {
  const result: ParsedAndroidManifest = {
    packageName: '',
    versionCode: '',
    versionName: '',
    minSdkVersion: '',
    targetSdkVersion: '',
    appLabel: '',
    permissions: [],
  }
  const textCheck = buf.toString('utf8', 0, Math.min(256, buf.length))
  if (textCheck.includes('<manifest')) {
    return parsePlainAndroidManifestXml(buf.toString('utf8'))
  }

  function walkXmlNode(nodeBuf: Buffer): void {
    let pos = 0
    while (pos < nodeBuf.length) {
      const tag = readVarint(nodeBuf, pos)
      if (!tag) break
      pos = tag.next
      const fieldNo = tag.value >>> 3
      const wireType = tag.value & 0x07
      if (wireType === 2) {
        const len = readVarint(nodeBuf, pos)
        if (!len) break
        const slice = nodeBuf.subarray(len.next, len.next + len.value)
        pos = len.next + len.value
        if (fieldNo === 1) {
          walkXmlElement(slice)
        }
      } else {
        pos = skipWire(nodeBuf, pos, wireType)
      }
    }
  }

  function walkXmlElement(elBuf: Buffer): void {
    let name = ''
    const attrs: Array<{ name: string; value: string; intVal?: number }> = []
    const children: Buffer[] = []
    let pos = 0
    while (pos < elBuf.length) {
      const tag = readVarint(elBuf, pos)
      if (!tag) break
      pos = tag.next
      const fieldNo = tag.value >>> 3
      const wireType = tag.value & 0x07
      if (wireType === 2) {
        const len = readVarint(elBuf, pos)
        if (!len) break
        const slice = elBuf.subarray(len.next, len.next + len.value)
        pos = len.next + len.value
        if (fieldNo === 2) name = slice.toString('utf8')
        else if (fieldNo === 3) attrs.push(parsePbAttribute(slice))
        else if (fieldNo === 4) children.push(slice)
      } else {
        pos = skipWire(elBuf, pos, wireType)
      }
    }

    const map: Record<string, string> = {}
    for (const a of attrs) {
      map[a.name] = a.value || (a.intVal !== undefined ? String(a.intVal) : '')
    }
    if (name === 'manifest') {
      result.packageName = map.package || result.packageName
      result.versionCode = map.versionCode || result.versionCode
      result.versionName = map.versionName || result.versionName
    } else if (name === 'uses-sdk') {
      result.minSdkVersion = map.minSdkVersion || result.minSdkVersion
      result.targetSdkVersion = map.targetSdkVersion || result.targetSdkVersion
    } else if (name === 'uses-permission' || name === 'uses-permission-sdk-23') {
      if (map.name && !result.permissions.includes(map.name)) {
        result.permissions.push(map.name)
      }
    } else if (name === 'application' && map.label && !map.label.startsWith('@')) {
      result.appLabel = map.label
    }
    for (const child of children) walkXmlNode(child)
  }

  function parsePbAttribute(attrBuf: Buffer): { name: string; value: string; intVal?: number } {
    let name = ''
    let value = ''
    let intVal: number | undefined
    let pos = 0
    while (pos < attrBuf.length) {
      const tag = readVarint(attrBuf, pos)
      if (!tag) break
      pos = tag.next
      const fieldNo = tag.value >>> 3
      const wireType = tag.value & 0x07
      if (wireType === 2) {
        const len = readVarint(attrBuf, pos)
        if (!len) break
        const slice = attrBuf.subarray(len.next, len.next + len.value)
        pos = len.next + len.value
        if (fieldNo === 2) name = slice.toString('utf8')
        else if (fieldNo === 3) value = slice.toString('utf8')
        else if (fieldNo === 6) intVal = extractPbPrimInt(slice)
      } else {
        pos = skipWire(attrBuf, pos, wireType)
      }
    }
    return { name, value, intVal }
  }

  function extractPbPrimInt(itemBuf: Buffer): number | undefined {
    let pos = 0
    while (pos < itemBuf.length) {
      const tag = readVarint(itemBuf, pos)
      if (!tag) break
      pos = tag.next
      const fieldNo = tag.value >>> 3
      const wireType = tag.value & 0x07
      if (wireType === 2 && fieldNo === 2) {
        const len = readVarint(itemBuf, pos)
        if (!len) break
        const prim = itemBuf.subarray(len.next, len.next + len.value)
        // Primitive.int_decimal_value is field 6 (varint)
        let p2 = 0
        while (p2 < prim.length) {
          const t2 = readVarint(prim, p2)
          if (!t2) break
          p2 = t2.next
          if ((t2.value & 0x07) === 0) {
            const v2 = readVarint(prim, p2)
            if (!v2) break
            p2 = v2.next
            if (t2.value >>> 3 === 6 || t2.value >>> 3 === 7) return v2.value
          } else {
            p2 = skipWire(prim, p2, t2.value & 0x07)
          }
        }
        pos = len.next + len.value
      } else {
        pos = skipWire(itemBuf, pos, wireType)
      }
    }
    return undefined
  }

  walkXmlNode(buf)
  return result
}

function readVarint(buf: Buffer, pos: number): { value: number; next: number } | null {
  let result = 0
  let shift = 0
  let p = pos
  while (p < buf.length && shift < 35) {
    const byte = buf[p++]
    result |= (byte & 0x7f) << shift
    if ((byte & 0x80) === 0) {
      return { value: result >>> 0, next: p }
    }
    shift += 7
  }
  return null
}

function skipWire(buf: Buffer, pos: number, wireType: number): number {
  if (wireType === 0) {
    const v = readVarint(buf, pos)
    return v ? v.next : buf.length
  }
  if (wireType === 1) return pos + 8
  if (wireType === 2) {
    const len = readVarint(buf, pos)
    return len ? len.next + len.value : buf.length
  }
  if (wireType === 5) return pos + 4
  return buf.length
}
