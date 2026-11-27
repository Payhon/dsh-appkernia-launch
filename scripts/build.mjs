import * as esbuild from 'esbuild'
import { mkdir, readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const watchMode = process.argv.includes('--watch')

const PLUGIN_MODULE_ID = 'dsh-appkernia-launch'

/**
 * Wrap CommonJS client bundle into DeepSeek Harness's browser __ModuleLoader__ format
 * so `require('react')` resolves from the host web frontend runtime cleanly.
 */
const dshClientWrapperPlugin = {
  name: 'dsh-client-module-loader',
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, async (args) => {
      const css = await readFile(args.path, 'utf8')
      return {
        contents: `export default ${JSON.stringify(css)};`,
        loader: 'js',
      }
    })
  },
}

const hostOptions = {
  entryPoints: [join(ROOT, 'src/host/index.ts')],
  outfile: join(ROOT, 'dist/host.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: false,
  external: ['node:*'],
  logLevel: 'info',
}

const clientOptions = {
  entryPoints: [join(ROOT, 'src/client/index.tsx')],
  outfile: join(ROOT, 'dist/client.js'),
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'es2022',
  sourcemap: false,
  external: ['react', 'react-dom'],
  banner: {
    js: `window.__ModuleLoader__.load({id:${JSON.stringify(PLUGIN_MODULE_ID)},factory:(require)=>{const module={exports:{}};const exports=module.exports;`,
  },
  footer: {
    js: `return module.exports}});`,
  },
  plugins: [dshClientWrapperPlugin],
  logLevel: 'info',
}

async function buildTests() {
  const testDir = join(ROOT, 'test')
  let files = []
  try {
    files = (await readdir(testDir)).filter((f) => f.endsWith('.test.ts'))
  } catch {
    return
  }
  if (!files.length) return
  await mkdir(join(ROOT, 'dist-test'), { recursive: true })
  await esbuild.build({
    entryPoints: files.map((f) => join(testDir, f)),
    outdir: join(ROOT, 'dist-test'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    external: ['node:*'],
    logLevel: 'info',
  })
}

async function main() {
  await mkdir(join(ROOT, 'dist'), { recursive: true })
  if (watchMode) {
    const hostCtx = await esbuild.context(hostOptions)
    const clientCtx = await esbuild.context(clientOptions)
    await Promise.all([hostCtx.watch(), clientCtx.watch()])
    console.log('[dsh-appkernia-launch] watching host & client...')
  } else {
    await Promise.all([esbuild.build(hostOptions), esbuild.build(clientOptions)])
    await buildTests()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
