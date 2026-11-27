import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

interface VaultPayload {
  version: 1
  entries: Record<
    string,
    {
      iv: string
      tag: string
      ciphertext: string
      updatedAt: string
    }
  >
}

export function maskSecret(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (trimmed.length <= 8) return '••••••••'
  return `${trimmed.slice(0, 3)}••••${trimmed.slice(-4)}`
}

/**
 * Isolated AES-256-GCM credential vault stored outside SQLite so database dumps,
 * state queries, and LLM tool outputs never contain plaintext store private keys.
 */
export class SecretVault {
  private readonly keyPath: string
  private readonly vaultPath: string
  private masterKey: Buffer | null = null

  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true })
    this.keyPath = join(dataDir, '.vault.key')
    this.vaultPath = join(dataDir, 'vault.enc.json')
  }

  private ensureKey(): Buffer {
    if (this.masterKey) return this.masterKey
    if (existsSync(this.keyPath)) {
      const hex = readFileSync(this.keyPath, 'utf8').trim()
      const buf = Buffer.from(hex, 'hex')
      if (buf.length === 32) {
        this.masterKey = buf
        return buf
      }
    }
    const generated = randomBytes(32)
    writeFileSync(this.keyPath, generated.toString('hex'), { mode: 0o600 })
    try {
      chmodSync(this.keyPath, 0o600)
    } catch {
      // Windows ignores POSIX mode bits
    }
    this.masterKey = generated
    return generated
  }

  private readVault(): VaultPayload {
    if (!existsSync(this.vaultPath)) {
      return { version: 1, entries: {} }
    }
    try {
      const parsed = JSON.parse(readFileSync(this.vaultPath, 'utf8')) as VaultPayload
      if (parsed && parsed.version === 1 && parsed.entries && typeof parsed.entries === 'object') {
        return parsed
      }
    } catch {
      // Corrupted vault resets cleanly rather than crashing startup
    }
    return { version: 1, entries: {} }
  }

  private writeVault(payload: VaultPayload): void {
    writeFileSync(this.vaultPath, JSON.stringify(payload, null, 2), { mode: 0o600 })
    try {
      chmodSync(this.vaultPath, 0o600)
    } catch {
      // Ignore on non-POSIX filesystems
    }
  }

  setSecret(refId: string, plaintext: string): { refId: string; masked: string } {
    const key = this.ensureKey()
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()

    const vault = this.readVault()
    vault.entries[refId] = {
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      ciphertext: encrypted.toString('base64'),
      updatedAt: new Date().toISOString(),
    }
    this.writeVault(vault)
    return { refId, masked: maskSecret(plaintext) }
  }

  getSecret(refId: string | null | undefined): string | null {
    if (!refId) return null
    const vault = this.readVault()
    const item = vault.entries[refId]
    if (!item) return null
    try {
      const key = this.ensureKey()
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(item.iv, 'base64'))
      decipher.setAuthTag(Buffer.from(item.tag, 'base64'))
      const out = Buffer.concat([
        decipher.update(Buffer.from(item.ciphertext, 'base64')),
        decipher.final(),
      ])
      return out.toString('utf8')
    } catch {
      return null
    }
  }

  hasSecret(refId: string | null | undefined): boolean {
    if (!refId) return false
    const vault = this.readVault()
    return Boolean(vault.entries[refId])
  }

  deleteSecret(refId: string | null | undefined): void {
    if (!refId) return
    const vault = this.readVault()
    if (vault.entries[refId]) {
      delete vault.entries[refId]
      this.writeVault(vault)
    }
  }
}
