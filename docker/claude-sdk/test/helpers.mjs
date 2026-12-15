import { mkdtempSync, readFileSync, existsSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const FAKE = join(dirname(fileURLToPath(import.meta.url)), 'fake-claude.mjs')
export const tmpRoot = () => realpathSync(mkdtempSync(join(tmpdir(), 'claude-sdk-test-')))
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export const alive = (pid) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
export async function waitFor(fn, ms = 3000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(20)) {
    const v = fn()
    if (v) return v
  }
  return fn()
}
export const readPid = (root, id, name = 'pid') => {
  const f = join(root, id, name)
  return existsSync(f) ? Number(readFileSync(f, 'utf8')) : 0
}
