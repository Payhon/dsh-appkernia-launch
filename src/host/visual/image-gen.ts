export interface ImageGenConfig {
  baseUrl: string
  model: string
  apiKey: string
  size?: string
}

const MAX_IMAGE_BYTES = 35_000_000

function redactSecret(msg: string, secret: string): string {
  const clean = msg.slice(0, 280)
  return secret ? clean.split(secret).join('***') : clean
}

function assertSafeHttpUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl)
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`不支持的图片协议: ${parsed.protocol}`)
  }
  return parsed.toString()
}

/**
 * Compatible with OpenAI `/v1/images/generations` (OpenAI, SiliconFlow, Volcano, DashScope compatible endpoints)
 * as well as Google Gemini native `:generateContent` multimodal image output when `baseUrl` points to `generativelanguage.googleapis.com`.
 */
export async function requestExternalImageGeneration(
  cfg: ImageGenConfig,
  prompt: string,
  signal?: AbortSignal,
): Promise<{ buffer: Buffer; revisedPrompt?: string }> {
  const baseUrl = cfg.baseUrl.trim().replace(/\/+$/, '')
  const model = cfg.model.trim()
  const apiKey = cfg.apiKey.trim()
  if (!baseUrl || !model || !apiKey) {
    throw new Error('尚未配置完整的文生图服务（接口地址、模型名称与 API Key）')
  }

  const timeout = AbortSignal.timeout(180_000)
  const combinedSignal = signal ? AbortSignal.any([signal, timeout]) : timeout

  // Gemini native endpoint support
  if (baseUrl.includes('generativelanguage.googleapis.com')) {
    const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      }),
      signal: combinedSignal,
    })
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null
    if (!res.ok) {
      const detail = String((data?.error as Record<string, unknown>)?.message ?? res.statusText)
      throw new Error(`Gemini 生图返回 ${res.status}: ${redactSecret(detail, apiKey)}`)
    }
    const candidates = (data?.candidates as Array<Record<string, unknown>>) ?? []
    const parts = ((candidates[0]?.content as Record<string, unknown>)?.parts as Array<Record<string, unknown>>) ?? []
    const imgPart = parts.find((p) => p.inlineData && typeof (p.inlineData as Record<string, unknown>).data === 'string')
    if (!imgPart) {
      throw new Error('Gemini 响应中未包含生成的图像数据')
    }
    const b64 = String((imgPart.inlineData as Record<string, unknown>).data)
    const buf = Buffer.from(b64, 'base64')
    if (buf.length > MAX_IMAGE_BYTES) throw new Error('生成的图像超出大小上限')
    return { buffer: buf }
  }

  // Standard OpenAI Images API (/images/generations)
  const url = baseUrl.endsWith('/images/generations') ? baseUrl : `${baseUrl}/images/generations`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model,
      prompt,
      n: 1,
      ...(cfg.size ? { size: cfg.size } : {}),
    }),
    signal: combinedSignal,
  })

  const text = await res.text()
  let parsed: Record<string, unknown> | null = null
  try {
    parsed = JSON.parse(text) as Record<string, unknown>
  } catch {
    // Non-JSON gateway error
  }

  if (!res.ok) {
    const errMsg = String(
      (parsed?.error as Record<string, unknown>)?.message ?? parsed?.message ?? res.statusText,
    )
    throw new Error(`生图服务错误 (${res.status}): ${redactSecret(errMsg, apiKey)}`)
  }

  const list = (parsed?.data ?? parsed?.images) as Array<Record<string, unknown>> | undefined
  const first = list?.[0]
  if (first && typeof first.b64_json === 'string') {
    const buf = Buffer.from(first.b64_json, 'base64')
    if (buf.length > MAX_IMAGE_BYTES) throw new Error('生成的图像超出大小上限')
    return {
      buffer: buf,
      revisedPrompt: typeof first.revised_prompt === 'string' ? first.revised_prompt : undefined,
    }
  }
  if (first && typeof first.url === 'string') {
    const imgUrl = assertSafeHttpUrl(first.url)
    const dl = await fetch(imgUrl, { signal: combinedSignal })
    if (!dl.ok) throw new Error(`下载生成的图片失败 (${dl.status})`)
    const buf = Buffer.from(await dl.arrayBuffer())
    if (buf.length > MAX_IMAGE_BYTES) throw new Error('下载的图像超出大小上限')
    return {
      buffer: buf,
      revisedPrompt: typeof first.revised_prompt === 'string' ? first.revised_prompt : undefined,
    }
  }

  throw new Error('生图服务响应格式无法识别（未返回 b64_json 或 url）')
}
