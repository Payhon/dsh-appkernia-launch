export interface CordisLikeContext {
  get(name: string): unknown
  logger?: {
    info?: (...args: unknown[]) => void
    warn?: (...args: unknown[]) => void
    error?: (...args: unknown[]) => void
  }
}

export interface DshModelSelection {
  provider: string
  model: string
  label: string
}

export function resolveActiveModel(ctx: CordisLikeContext | null | undefined): DshModelSelection | null {
  if (!ctx) return null
  try {
    const defaultModelSvc = ctx.get('agentDefaultModel') as
      | { currentSelection?: () => { provider?: string; model?: string } | undefined }
      | undefined
    const llmSvc = ctx.get('llm') as { prepareCall?: (...args: unknown[]) => Promise<unknown> } | undefined
    const sel = defaultModelSvc?.currentSelection?.()
    if (!llmSvc?.prepareCall || !sel?.provider || !sel?.model) return null
    return {
      provider: sel.provider,
      model: sel.model,
      label: `${sel.provider}/${sel.model}`,
    }
  } catch {
    return null
  }
}

export async function callDshModel(
  ctx: CordisLikeContext | null | undefined,
  options: {
    system: string
    user: string
    maxTokens?: number
    signal?: AbortSignal
    onDelta?: (delta: string) => void
  },
): Promise<{ text: string; model: string }> {
  const info = resolveActiveModel(ctx)
  if (!info || !ctx) {
    throw new Error('DSH 当前未配置可用语言模型，已自动切换至本地确定性规则生成')
  }
  const llm = ctx.get('llm') as {
    prepareCall(
      spec: { provider: string; model: string; maxTokens: number },
      signal?: AbortSignal,
    ): Promise<{
      config: Record<string, unknown>
      stream(req: Record<string, unknown>): AsyncIterable<{
        type: string
        text?: string
        reason?: { kind?: string; failure?: { message?: string } }
      }>
    }>
  }

  const timeoutSignal = AbortSignal.timeout(120_000)
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal

  const call = await llm.prepareCall(
    {
      provider: info.provider,
      model: info.model,
      maxTokens: options.maxTokens ?? 4096,
    },
    signal,
  )

  let text = ''
  for await (const chunk of call.stream({
    ...call.config,
    system: options.system,
    messages: [
      {
        role: 'user',
        content: [{ type: 'text', text: options.user }],
        source: { kind: 'dsh-appkernia-launch' },
      },
    ],
    signal,
  })) {
    if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
      text += chunk.text
      options.onDelta?.(chunk.text)
    } else if (chunk.type === 'finish' && ['error', 'aborted'].includes(chunk.reason?.kind ?? '')) {
      throw new Error(chunk.reason?.failure?.message || '模型流式生成异常中断')
    }
  }

  return { text, model: info.model }
}

export function extractJsonObject<T = Record<string, unknown>>(rawText: string): T {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(rawText)
  const candidate = fenced ? fenced[1] : rawText
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start < 0 || end <= start) {
    throw new Error('模型输出中未找到有效 JSON 对象')
  }
  return JSON.parse(candidate.slice(start, end + 1)) as T
}
