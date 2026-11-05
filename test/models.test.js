import test from 'node:test';
import assert from 'node:assert/strict';
import { listOpenAIModels } from '../server/models.js';

test('authenticates at the fixed model endpoint and returns sorted, current IDs only', async () => {
  const models = await listOpenAIModels(' test-secret ', undefined, async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/models');
    assert.equal(options.headers.Authorization, 'Bearer test-secret');
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, undefined);
    return Response.json({ data: [
      { id: 'gpt-6-luna' }, { id: 'gpt-6.1-sol' }, { id: 'gpt-6-luna' },
      { id: 'retired', shutdown_date: '2000-01-01' }, { id: '<invalid>' }, { id: 'test-secret' }, {},
    ] });
  });
  assert.deepEqual(models, ['gpt-6-luna', 'gpt-6.1-sol']);
});

test('supports the environment key and rejects missing or malformed keys before requesting', async () => {
  const previous = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = 'environment-secret';
    await listOpenAIModels('', undefined, async (_url, options) => {
      assert.equal(options.headers.Authorization, 'Bearer environment-secret');
      return Response.json({ data: [] });
    });
    delete process.env.OPENAI_API_KEY;
    const noRequest = () => assert.fail('must not send invalid credentials');
    await assert.rejects(listOpenAIModels('', undefined, noRequest), /API key/);
    await assert.rejects(listOpenAIModels({}, undefined, noRequest), /Invalid API key/);
  } finally {
    if (previous === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previous;
  }
});

test('reports authentication and permission failures without echoing provider bodies', async () => {
  for (const [status, expected] of [[401, /rejected this API key/], [403, /List models \(Read\)/], [429, /limiting requests/], [500, /HTTP 500/]]) {
    await assert.rejects(listOpenAIModels('test-secret', undefined, async () =>
      Response.json({ error: 'test-secret' }, { status })), (error) => {
      assert.match(error.message, expected);
      assert.ok(!error.message.includes('test-secret'));
      return true;
    });
  }
  await assert.rejects(listOpenAIModels('key', undefined, async () => { throw new Error('key'); }), /Could not reach/);
  await assert.rejects(listOpenAIModels('key', undefined, async () => Response.json({})), /invalid model list/);
  await assert.rejects(listOpenAIModels('key', undefined, async () => new Response('not JSON')), /unreadable model list/);
});
