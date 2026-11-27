import { closeSync, openSync, readSync, statSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'

export interface ZipEntryMeta {
  name: string
  compressionMethod: number
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
}

/**
 * Lightweight random-access ZIP reader using End-of-Central-Directory (EOCD).
 * Avoids reading multi-hundred-MB .ipa/.apk/.aab archives into memory.
 */
export class RandomAccessZip {
  private readonly fd: number
  private readonly fileSize: number
  readonly entries: ZipEntryMeta[]

  private constructor(fd: number, fileSize: number, entries: ZipEntryMeta[]) {
    this.fd = fd
    this.fileSize = fileSize
    this.entries = entries
  }

  static open(filePath: string): RandomAccessZip {
    const stat = statSync(filePath)
    const fd = openSync(filePath, 'r')
    try {
      const entries = RandomAccessZip.readCentralDirectory(fd, stat.size)
      return new RandomAccessZip(fd, stat.size, entries)
    } catch (err) {
      closeSync(fd)
      throw err
    }
  }

  static fromBuffer(buf: Buffer): {
    entries: ZipEntryMeta[]
    extract: (entry: ZipEntryMeta) => Buffer
  } {
    const entries = RandomAccessZip.parseCentralDirectoryFromTail(
      buf.length,
      (offset, length) => buf.subarray(offset, offset + length),
    )
    return {
      entries,
      extract(entry: ZipEntryMeta): Buffer {
        const lh = buf.subarray(entry.localHeaderOffset, entry.localHeaderOffset + 30)
        if (lh.readUInt32LE(0) !== 0x04034b50) {
          throw new Error(`损坏的 ZIP Local Header: ${entry.name}`)
        }
        const nameLen = lh.readUInt16LE(26)
        const extraLen = lh.readUInt16LE(28)
        const dataStart = entry.localHeaderOffset + 30 + nameLen + extraLen
        const raw = buf.subarray(dataStart, dataStart + entry.compressedSize)
        if (entry.compressionMethod === 0) return Buffer.from(raw)
        if (entry.compressionMethod === 8) return inflateRawSync(raw)
        throw new Error(`不支持的 ZIP 压缩算法 ${entry.compressionMethod}: ${entry.name}`)
      },
    }
  }

  close(): void {
    try {
      closeSync(this.fd)
    } catch {
      // Ignore
    }
  }

  extract(entry: ZipEntryMeta): Buffer {
    if (entry.uncompressedSize > 64 * 1024 * 1024) {
      throw new Error(`ZIP 条目过大，跳过读取: ${entry.name}`)
    }
    const header = Buffer.alloc(30)
    readSync(this.fd, header, 0, 30, entry.localHeaderOffset)
    if (header.readUInt32LE(0) !== 0x04034b50) {
      throw new Error(`无效的 ZIP Local Header: ${entry.name}`)
    }
    const fileNameLen = header.readUInt16LE(26)
    const extraLen = header.readUInt16LE(28)
    const dataOffset = entry.localHeaderOffset + 30 + fileNameLen + extraLen
    const raw = Buffer.alloc(entry.compressedSize)
    readSync(this.fd, raw, 0, entry.compressedSize, dataOffset)
    if (entry.compressionMethod === 0) return raw
    if (entry.compressionMethod === 8) return inflateRawSync(raw)
    throw new Error(`不支持的 ZIP 压缩算法 (${entry.compressionMethod}): ${entry.name}`)
  }

  private static readCentralDirectory(fd: number, fileSize: number): ZipEntryMeta[] {
    return RandomAccessZip.parseCentralDirectoryFromTail(fileSize, (offset, length) => {
      const out = Buffer.alloc(length)
      readSync(fd, out, 0, length, offset)
      return out
    })
  }

  private static parseCentralDirectoryFromTail(
    fileSize: number,
    readSlice: (offset: number, length: number) => Buffer,
  ): ZipEntryMeta[] {
    const tailLen = Math.min(fileSize, 65557)
    const tailOffset = fileSize - tailLen
    const tail = readSlice(tailOffset, tailLen)

    let eocdPos = -1
    for (let i = tail.length - 22; i >= 0; i--) {
      if (tail.readUInt32LE(i) === 0x06054b50) {
        eocdPos = i
        break
      }
    }
    if (eocdPos < 0) {
      throw new Error('不是有效的 ZIP 归档文件（未找到 EOCD 签名）')
    }

    const cdSize = tail.readUInt32LE(eocdPos + 12)
    const cdOffset = tail.readUInt32LE(eocdPos + 16)
    const cdBuf = readSlice(cdOffset, cdSize)

    const entries: ZipEntryMeta[] = []
    let pos = 0
    while (pos + 46 <= cdBuf.length) {
      if (cdBuf.readUInt32LE(pos) !== 0x02014b50) break
      const compressionMethod = cdBuf.readUInt16LE(pos + 10)
      const compressedSize = cdBuf.readUInt32LE(pos + 20)
      const uncompressedSize = cdBuf.readUInt32LE(pos + 24)
      const nameLen = cdBuf.readUInt16LE(pos + 28)
      const extraLen = cdBuf.readUInt16LE(pos + 30)
      const commentLen = cdBuf.readUInt16LE(pos + 32)
      const localHeaderOffset = cdBuf.readUInt32LE(pos + 42)
      const name = cdBuf.toString('utf8', pos + 46, pos + 46 + nameLen)
      entries.push({
        name,
        compressionMethod,
        compressedSize,
        uncompressedSize,
        localHeaderOffset,
      })
      pos += 46 + nameLen + extraLen + commentLen
    }
    return entries
  }
}
