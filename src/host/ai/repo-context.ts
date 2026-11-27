import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

export interface RepoHarvestResult {
  repoPath: string
  readmeExcerpt: string
  gitCommits: string[]
}

const README_CANDIDATES = ['README.zh-CN.md', 'README_zh.md', 'README.md', 'readme.md']

export function harvestRepoContext(repoPath: string, gitRange?: string): RepoHarvestResult | null {
  const trimmed = repoPath.trim()
  if (!trimmed) return null
  const abs = resolve(trimmed)
  if (!existsSync(abs) || !statSync(abs).isDirectory()) {
    return null
  }

  let readmeExcerpt = ''
  for (const name of README_CANDIDATES) {
    const p = join(abs, name)
    if (existsSync(p) && statSync(p).isFile()) {
      try {
        readmeExcerpt = readFileSync(p, 'utf8').slice(0, 5000).trim()
        if (readmeExcerpt) break
      } catch {
        // Ignore unreadable file
      }
    }
  }

  let gitCommits: string[] = []
  try {
    const args = gitRange?.trim()
      ? ['log', '--oneline', '--no-decorate', '-n', '40', gitRange.trim()]
      : ['log', '--oneline', '--no-decorate', '-n', '25']
    const out = execFileSync('git', args, {
      cwd: abs,
      encoding: 'utf8',
      timeout: 4000,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    gitCommits = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
  } catch {
    // Not a git repo or git unavailable
  }

  return {
    repoPath: abs,
    readmeExcerpt,
    gitCommits,
  }
}
