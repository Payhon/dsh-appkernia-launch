import { createHash, createHmac, createSign, randomUUID } from 'node:crypto'
import type { CordisLikeContext } from '../ai/llm.js'

export type FetchLike = typeof fetch

export function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

/**
 * Sign an ES256 JWT (P-256 ECDSA IEEE-P1363 64-byte signature) required by Apple App Store Connect API.
 */
export function signEs256Jwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  pkcs8PrivateKeyPem: string,
): string {
  const encodedHeader = base64UrlEncode(JSON.stringify(header))
  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  const signingInput = `${encodedHeader}.${encodedPayload}`
  const signer = createSign('SHA256')
  signer.update(signingInput)
  signer.end()
  const sig = signer.sign({
    key: pkcs8PrivateKeyPem,
    dsaEncoding: 'ieee-p1363',
  })
  return `${signingInput}.${base64UrlEncode(sig)}`
}

/**
 * Sign an RS256 JWT required by Google Cloud Service Account OAuth2 assertion.
 */
export function signRs256Jwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  rsaPrivateKeyPem: string,
): string {
  const encodedHeader = base64UrlEncode(JSON.stringify(header))
  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  const signingInput = `${encodedHeader}.${encodedPayload}`
  const signer = createSign('RSA-SHA256')
  signer.update(signingInput)
  signer.end()
  const sig = signer.sign(rsaPrivateKeyPem)
  return `${signingInput}.${base64UrlEncode(sig)}`
}

export function hmacSha256Hex(secret: string, message: string): string {
  return createHmac('sha256', secret).update(message, 'utf8').digest('hex')
}

export function md5Hex(buf: Buffer): string {
  return createHash('md5').update(buf).digest('hex')
}

export function sha256Hex(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex')
}

export function parseCredentialJson<T extends object>(
  rawSecret: string,
  requiredFields: Array<keyof T & string>,
  storeLabel: string,
): T {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawSecret)
  } catch {
    throw new Error(
      `${storeLabel} API 凭据格式错误：请填写 JSON 对象（需包含字段: ${requiredFields.join(', ')}）`,
    )
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${storeLabel} API 凭据必须是 JSON 对象`)
  }
  const obj = parsed as Record<string, unknown>
  for (const key of requiredFields) {
    const val = obj[key]
    if (typeof val !== 'string' || !val.trim()) {
      throw new Error(`${storeLabel} API 凭据缺少必填字段 "${key}"`)
    }
  }
  return obj as T
}

export interface ProgressReporter {
  step(message: string): void
}

interface DshJobsServiceLike {
  start(spec: {
    kind: string
    label: string
    owner?: string
    run: (job: {
      append?: (text: string) => void
      updateProgress?: (line: string) => void
    }) => {
      cancel: (reason?: string) => void
      done: Promise<{ result?: string }>
    }
  }): string
}

/**
 * Execute a store upload/publish workflow with live step logging and optional DSH `ctx.jobs` backgrounding.
 */
export async function runStoreTransferTask<T>(params: {
  ctx: CordisLikeContext | null | undefined
  label: string
  ownerSessionId?: string
  runInBackground?: boolean
  work: (progress: ProgressReporter, signal: AbortSignal) => Promise<T>
}): Promise<{ mode: 'foreground' | 'background'; jobId?: string; result?: T; steps: string[] }> {
  const steps: string[] = []
  const jobsSvc = params.ctx?.get('jobs') as DshJobsServiceLike | undefined

  if (params.runInBackground && jobsSvc && typeof jobsSvc.start === 'function') {
    const controller = new AbortController()
    const jobId = jobsSvc.start({
      kind: 'appkernia-launch',
      label: params.label,
      ...(params.ownerSessionId ? { owner: params.ownerSessionId } : {}),
      run: (job) => {
        const done = params
          .work(
            {
              step(msg: string) {
                steps.push(msg)
                job.updateProgress?.(msg)
                job.append?.(`[${new Date().toISOString()}] ${msg}\n`)
              },
            },
            controller.signal,
          )
          .then((res) => ({ result: JSON.stringify(res) }))
          .catch((err) => ({
            result: JSON.stringify({
              error: err instanceof Error ? err.message : String(err),
            }),
          }))

        return {
          cancel: (reason?: string) => controller.abort(reason || `Cancelled job ${randomUUID()}`),
          done,
        }
      },
    })
    return { mode: 'background', jobId, steps }
  }

  const controller = new AbortController()
  const result = await params.work(
    {
      step(msg: string) {
        steps.push(msg)
      },
    },
    controller.signal,
  )
  return { mode: 'foreground', result, steps }
}
