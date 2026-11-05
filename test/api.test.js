import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { EventEmitter } from 'node:events';
import { analysisMiddleware } from '../server/api.js';

async function request({ origin, host = '127.0.0.1:5173', contentType = 'application/json', body = '{}', url = '/api/analyze', method = 'POST', fetcher } = {}) {
  const req = Readable.from([body]);
  Object.assign(req, { url, method, headers: { host, origin, 'content-type': contentType } });
  const res = new EventEmitter();
  Object.assign(res, { output: '', headersSent: false, writableEnded: false,
    setHeader() {}, writeHead(status) { this.status = status; this.headersSent = true; },
    write(text) { this.output += text; }, end(text = '') { this.output += text; this.writableEnded = true; },
  });
  await analysisMiddleware({ fetcher })(req, res, () => {});
  return res;
}

test('local analysis endpoint blocks cross-origin and non-local hosts', async () => {
  assert.equal((await request({ origin: 'https://untrusted.example' })).status, 403);
  assert.equal((await request({ host: 'untrusted.example' })).status, 403);
  assert.equal((await request({ contentType: 'text/plain' })).status, 415);
  assert.equal((await request({ body: '{' })).status, 400);
});

test('model discovery is local-only, validates input, and keeps keys out of responses', async () => {
  const options = { url: '/api/openai/models', body: JSON.stringify({ apiKey: 'test-secret' }),
    fetcher: async () => Response.json({ data: [{ id: 'gpt-6-luna' }] }) };
  const res = await request(options);
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(res.output), { models: ['gpt-6-luna'] });
  for (const override of [
    { origin: 'https://untrusted.example' }, { host: 'untrusted.example' },
    { method: 'GET' }, { contentType: 'text/plain' }, { body: 'null' },
    { body: JSON.stringify({ apiKey: 123 }) }, { body: 'x'.repeat(8193) },
  ]) {
    const rejected = await request({ ...options, ...override, fetcher: () => assert.fail('must reject before contacting OpenAI') });
    assert.ok(rejected.status >= 400);
    assert.ok(!rejected.output.includes('test-secret'));
  }
  const denied = await request({ ...options, fetcher: async () => Response.json({ error: 'test-secret' }, { status: 403 }) });
  assert.match(JSON.parse(denied.output).error, /List models/);
  assert.ok(!denied.output.includes('test-secret'));
});

test('streams engine progress and a complete report', { timeout: 30_000 }, async () => {
  const res = await request({ origin: 'http://127.0.0.1:5173', body: JSON.stringify({ pgn: '1. f3 e5 2. g4 Qh4# 0-1', color: 'b', quality: 'quick', settings: { provider: 'engine' } }) });
  const events = res.output.trim().split('\n').map(JSON.parse);
  assert.equal(res.status, 200);
  assert.equal(events[0].type, 'progress');
  assert.equal(events.at(-1).type, 'done');
  const report = events.find((event) => event.type === 'report').report;
  assert.equal(report.color, 'b');
  assert.equal(report.moves.length, 4);
  assert.ok(report.moments.every((ply) => report.moves[ply - 1].color === 'b'));
});
