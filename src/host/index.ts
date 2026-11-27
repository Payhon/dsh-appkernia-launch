import { Config, PLUGIN_NAME, validateAndNormalizeConfig, type LaunchConfig } from './config.js'
import { createHttpHandler } from './routes/http.js'
import { AppKerniaLaunchService } from './service.js'
import {
  createLaunchToolDefinitions,
  createSubmissionApprovalHook,
  type DshToolDefinition,
} from './tools/tools.js'

export const name = PLUGIN_NAME
export { Config }

export interface CordisHostContext {
  get(name: string): unknown
  provide(name: string, value?: unknown): void
  effect(fn: () => (() => void) | Promise<() => void>, label?: string): void
  inject(deps: string[], callback: (scopedCtx: CordisHostContext) => void): void
  on(event: string, listener: (...args: any[]) => unknown): () => void
  tools?: {
    register(def: DshToolDefinition): () => void
  }
  webServer?: {
    register(route: {
      kind: 'prefix'
      path: string
      handler: (req: any, res: any) => Promise<void>
    }): () => void
  }
  systemPrompt?: {
    section(
      id: string,
      render: () => string,
    ): () => void
  }
  logger?: {
    info?: (...args: unknown[]) => void
    warn?: (...args: unknown[]) => void
    error?: (...args: unknown[]) => void
  }
}

export function apply(ctx: CordisHostContext, rawConfig?: LaunchConfig): void {
  const config = validateAndNormalizeConfig(rawConfig)
  const service = new AppKerniaLaunchService(ctx, config)

  // Provide `appkerniaLaunch` service on Cordis context & ensure clean SQLite shutdown on fiber dispose
  ctx.provide('appkerniaLaunch', service)
  ctx.effect(() => {
    return () => {
      service.close()
    }
  }, 'dsh-appkernia-launch:sqlite-service')

  // Sub-plugin 1: Agent Tools + `tools/pre-execute` approval gate (works in Web, Desktop, Headless & SDK modes)
  ctx.inject(['tools'], (toolsCtx) => {
    toolsCtx.effect(() => {
      const defs = createLaunchToolDefinitions(service)
      const disposers = defs.map((def) => toolsCtx.tools!.register(def))
      return () => {
        for (const dispose of disposers) {
          try {
            dispose()
          } catch {
            // Already disposed
          }
        }
      }
    }, 'dsh-appkernia-launch:tools')

    toolsCtx.on('tools/pre-execute', createSubmissionApprovalHook(() => config))
  })

  // Sub-plugin 2: Authenticated Web UI HTTP Gateway `/appkernia-launch/*`
  ctx.inject(['webServer', 'connection'], (webCtx) => {
    webCtx.effect(
      () =>
        webCtx.webServer!.register({
          kind: 'prefix',
          path: '/appkernia-launch',
          handler: createHttpHandler(webCtx, service),
        }),
      'dsh-appkernia-launch:http-routes',
    )
  })

  // Sub-plugin 3: System prompt guidance section (stable section name per DSH 0.2.2-rc.5+ incremental section spec)
  ctx.inject(['systemPrompt'], (promptCtx) => {
    if (typeof promptCtx.systemPrompt?.section === 'function') {
      promptCtx.effect(
        () =>
          promptCtx.systemPrompt!.section(
            'appkernia-launch:guide',
            () =>
              '当用户需要准备移动端 App 上架物料（iOS App Store、Google Play、华为、小米、OPPO、vivo、荣耀、应用宝）、解析 .ipa/.apk/.aab/.app 包体、生成多语言商店文案或带壳截图海报、检查备案与隐私合规、导出上架包或诊断拒审原因时，优先调用 `launch_*` 系列工具读写本地 SQLite 资产库；正式提审动作遵循审批门禁。',
          ),
        'dsh-appkernia-launch:system-prompt',
      )
    }
  })

  try {
    ctx.logger?.info?.(
      `[dsh-appkernia-launch] active (dataDir=${service.dataDir}, approvalGate=${config.requireApprovalOnSubmit})`,
    )
  } catch {
    // Logger is optional in minimal harnesses
  }
}

export default {
  name: PLUGIN_NAME,
  Config,
  apply,
}
