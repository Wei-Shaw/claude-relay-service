import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runMessages } from '../runner.mjs'
import { FAKE, tmpRoot, alive, waitFor, readPid } from './helpers.mjs'

const body = (text, extra = {}) => ({
  model: 'claude-opus-5-5',
  max_tokens: 1000,
  system: [{ type: 'text', text: 'You are a test.' }],
  messages: [{ role: 'user', content: text }],
  ...extra
})

test('runMessages yields the Anthropic events of the CLI, up to message_stop', async () => {
  const configRoot = tmpRoot()
  const types = []
  for await (const ev of runMessages({
    accountId: 'acc1',
    body: body('hello'),
    claude: FAKE,
    configRoot
  })) {
    types.push(ev.type)
  }
  assert.equal(types[0], 'message_start')
  assert.equal(types.at(-1), 'message_stop')
  // The CLI is killed at the end, without waiting for it to exit
  assert.equal(await waitFor(() => !alive(readPid(configRoot, 'acc1'))), true)
})

test('runMessages starts the CLI with the expected flags and one CLAUDE_CONFIG_DIR per account', async () => {
  const configRoot = tmpRoot()
  const tools = [{ name: 'get_weather', description: 'weather', input_schema: { type: 'object' } }]
  const b = body('hello', { tools, temperature: 0.3, stop_sequences: ['END'] })
  for await (const _ of runMessages({ accountId: 'acc1', body: b, claude: FAKE, configRoot })) {
    // drain
  }
  const { args, cwd, settings } = JSON.parse(
    readFileSync(join(configRoot, 'acc1', 'args.json'), 'utf8')
  )
  for (const a of [
    '-p',
    '--no-session-persistence',
    '--strict-mcp-config',
    '--disable-slash-commands'
  ]) {
    assert.ok(args.includes(a), a)
  }
  const opt = (name) => args[args.indexOf(name) + 1]
  assert.equal(opt('--model'), 'claude-opus-5-5')
  assert.equal(opt('--max-turns'), '1')
  assert.equal(opt('--input-format'), 'stream-json')
  assert.equal(opt('--output-format'), 'stream-json')
  assert.match(opt('--session-id'), /^[0-9a-f-]{36}$/)
  assert.equal(cwd, join(configRoot, 'acc1'))
  const extra = JSON.parse(JSON.parse(settings).env.CLAUDE_CODE_EXTRA_BODY)
  assert.deepEqual(extra, { max_tokens: 1000, stop_sequences: ['END'], tools })
})

test('runMessages kills the CLI when the signal aborts', async () => {
  const configRoot = tmpRoot()
  const ac = new AbortController()
  const it = runMessages({
    accountId: 'acc1',
    body: body('sleep'),
    claude: FAKE,
    configRoot,
    signal: ac.signal
  })
  const done = it.next()
  const pid = await waitFor(() => readPid(configRoot, 'acc1'))
  assert.ok(alive(pid))
  ac.abort()
  await assert.rejects(done)
  assert.equal(await waitFor(() => !alive(pid)), true)
})
