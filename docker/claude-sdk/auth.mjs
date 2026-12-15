// 账户登录：每个账户一个 CLAUDE_CONFIG_DIR，通过 `claude auth` 子命令完成
// token 从不离开此处：只返回 loggedIn、email、subscriptionType
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const URL_RE = /https:\/\/[^\s\x07\x1b]*authorize[^\s\x07\x1b]*/

const within = (p, ms, fallback) =>
  Promise.race([p, new Promise((r) => setTimeout(() => r(fallback), ms).unref())])

export function createAuth({ claude = 'claude', configRoot = '/accounts', loginTtlMs = 600_000 }) {
  const pending = new Map() // 每个账户最多一个进行中的 `claude auth login`

  const dir = (id) => join(configRoot, id)
  const start = async (id, args) => {
    await mkdir(dir(id), { recursive: true, mode: 0o700 })
    const env = { ...process.env, CLAUDE_CONFIG_DIR: dir(id) }
    delete env.CLAUDE_SDK_KEY
    const child = spawn(claude, args, { env, stdio: ['pipe', 'pipe', 'pipe'] })
    // out：stdout + stderr（登录 URL 可能出现在任一处）；stdout 单独保存，供解析 JSON
    let out = ''
    let stdout = ''
    child.stdout.on('data', (b) => {
      out += b
      stdout += b
    })
    child.stderr.on('data', (b) => (out += b))
    child.stdin.on('error', () => {})
    const exited = new Promise((resolve) => {
      child.on('error', () => resolve(-1))
      child.on('close', resolve)
    })
    return { child, exited, out: () => out, stdout: () => stdout }
  }
  const cancel = (id) => {
    pending.get(id)?.child.kill('SIGKILL')
    pending.delete(id)
  }

  const status = async (id) => {
    const p = await start(id, ['auth', 'status', '--json'])
    if ((await within(p.exited, 15_000, 'timeout')) === 'timeout') {
      p.child.kill('SIGKILL')
      throw new Error('timeout')
    }
    const s = JSON.parse(p.stdout())
    const on = s.loggedIn === true
    return {
      loggedIn: on,
      email: on ? (s.email ?? null) : null,
      subscriptionType: on ? (s.subscriptionType ?? null) : null
    }
  }

  const login = async (id) => {
    cancel(id)
    const p = await start(id, ['auth', 'login', '--claudeai'])
    pending.set(id, p)
    const ttl = setTimeout(() => pending.get(id) === p && cancel(id), loginTtlMs).unref()
    p.exited.then(() => {
      clearTimeout(ttl)
      if (pending.get(id) === p) pending.delete(id)
    })
    for (let i = 0; i < 100; i++) {
      const m = p.out().match(URL_RE)
      if (m) return [200, { url: m[0] }]
      if ((await within(p.exited, 200, 'running')) !== 'running') break
    }
    if (pending.get(id) === p) cancel(id)
    return [502, { error: 'loginUnavailable' }]
  }

  const code = async (id, body) => {
    const c = typeof body?.code === 'string' ? body.code.trim() : ''
    if (!c || c.length > 2000 || /\s/.test(c)) return [400, { error: 'invalidCode' }]
    const p = pending.get(id)
    if (!p) return [409, { error: 'noLogin' }]
    p.child.stdin.write(`${c}\n`)
    if ((await within(p.exited, 30_000, 'timeout')) === 'timeout' && pending.get(id) === p)
      cancel(id)
    return [200, { loggedIn: (await status(id)).loggedIn }]
  }

  const logout = async (id) => {
    cancel(id)
    const p = await start(id, ['auth', 'logout'])
    await within(p.exited, 15_000, 'timeout')
    return [200, { loggedIn: (await status(id)).loggedIn }]
  }

  return { status, login, code, logout }
}
