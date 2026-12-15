#!/usr/bin/env node
// Fake `claude` CLI for the tests: no network, no subscription.
// Behaviour is chosen by the text of the last message: "sleep", "tool", "die", else echo.
import { writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { spawn } from 'node:child_process'

const dir = process.env.CLAUDE_CONFIG_DIR
const args = process.argv.slice(2)
const out = (o) => process.stdout.write(JSON.stringify(o) + '\n')
const creds = join(dir, '.credentials.json')

if (args[0] === 'auth') {
  const loggedIn = existsSync(creds)
  if (args[1] === 'status') {
    // The real CLI may print more fields: the container must keep only the three the UI shows
    out({
      loggedIn,
      email: loggedIn ? 'test@example.com' : null,
      subscriptionType: loggedIn ? 'max' : null,
      accessToken: 'sk-ant-oat-fake',
      refreshToken: 'sk-ant-ort-fake',
      orgId: 'org-fake'
    })
  } else if (args[1] === 'login') {
    process.stdout.write(
      'Open https://claude.ai/oauth/authorize?code=true&state=fake\nPaste code here: '
    )
    createInterface({ input: process.stdin }).once('line', (code) => {
      if (code.trim() === 'good-code')
        writeFileSync(
          creds,
          JSON.stringify({
            claudeAiOauth: { accessToken: 'sk-ant-oat-fake', refreshToken: 'sk-ant-ort-fake' }
          })
        )
      process.exit(code.trim() === 'good-code' ? 0 : 1)
    })
  } else if (args[1] === 'logout') {
    rmSync(creds, { force: true })
  }
} else {
  writeFileSync(join(dir, 'pid'), String(process.pid))
  writeFileSync(
    join(dir, 'args.json'),
    JSON.stringify({
      args,
      cwd: process.cwd(),
      settings: readFileSync(args[args.indexOf('--settings') + 1], 'utf8')
    })
  )
  // Like the real CLI: consecutive shouldQuery:false frames get a single result, and the CLI
  // exits once stdin is closed and every frame is handled
  const frames = []
  let history = 0
  const ackHistory = () => {
    if (history) out({ type: 'result', subtype: 'success', num_turns: 0, is_error: false })
    history = 0
  }
  const input = createInterface({ input: process.stdin })
  input.on('line', (line) => {
    const f = JSON.parse(line)
    frames.push(f)
    if (f.shouldQuery === false) return history++
    ackHistory()
    answer(f, frames.length)
  })
  input.on('close', () => {
    ackHistory()
    stdinClosed = true
    if (!busy) process.exit(exitCode)
  })
}

let stdinClosed = false
let busy = false
let exitCode = 0

function cliFailure(result, extra = []) {
  extra.forEach(out)
  out({ type: 'result', subtype: 'success', is_error: true, num_turns: 1, ...result })
}

function answer(frame, n) {
  const content = frame.message.content
  const text = typeof content === 'string' ? content : content.map((b) => b.text || '').join('')
  if (text === 'sleep') {
    // A grandchild, like the real CLI's subprocesses: it must die with it
    writeFileSync(join(dir, 'child.pid'), String(spawn('sleep', ['30'], { stdio: 'ignore' }).pid))
    busy = true
    return setTimeout(() => {}, 10_000)
  }
  if (text === 'die') return process.exit(3)
  if (text === 'nologin') {
    return cliFailure({ api_error_status: null, result: 'Not logged in · Please run /login' })
  }
  if (text === 'ratelimit') {
    const resetsAt = Math.floor(Date.now() / 1000) + 60
    return cliFailure(
      {
        api_error_status: 429,
        result:
          'API Error: 429 {"type":"error","error":{"type":"rate_limit_error","message":"limit"}}'
      },
      [{ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt } }]
    )
  }
  if (text === 'badrequest') {
    return cliFailure({
      api_error_status: 400,
      result:
        'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"bad"}}'
    })
  }
  const ev = (event) => out({ type: 'stream_event', event })
  ev({
    type: 'message_start',
    message: {
      id: 'msg_fake',
      type: 'message',
      role: 'assistant',
      model: 'claude-fake',
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 11, output_tokens: 1, cache_read_input_tokens: 0 }
    }
  })
  const reply = `dir:${dir} frames:${n}`
  ev({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } })
  ev({
    type: 'content_block_delta',
    index: 0,
    delta: { type: 'text_delta', text: reply.slice(0, 5) }
  })
  ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: reply.slice(5) } })
  ev({ type: 'content_block_stop', index: 0 })
  let stop = 'end_turn'
  if (text === 'tool') {
    stop = 'tool_use'
    ev({
      type: 'content_block_start',
      index: 1,
      content_block: { type: 'tool_use', id: 'toolu_fake', name: 'get_weather', input: {} }
    })
    ev({
      type: 'content_block_delta',
      index: 1,
      delta: { type: 'input_json_delta', partial_json: '{"city":' }
    })
    ev({
      type: 'content_block_delta',
      index: 1,
      delta: { type: 'input_json_delta', partial_json: '"Paris"}' }
    })
    ev({ type: 'content_block_stop', index: 1 })
  }
  ev({
    type: 'message_delta',
    delta: { stop_reason: stop, stop_sequence: null },
    usage: { output_tokens: 42 }
  })
  ev({ type: 'message_stop' })
  out({
    type: 'result',
    subtype: stop === 'tool_use' ? 'error_max_turns' : 'success',
    num_turns: 1,
    is_error: false
  })
  exitCode = stop === 'tool_use' ? 1 : 0
  if (stdinClosed) process.exit(exitCode)
}
