import { hostedApiKey } from './providers.js';

// Listing models authenticates the key without making a generation request.
// The list has no endpoint/structured-output capabilities or project policy details.
export async function listOpenAIModels(apiKey, signal, fetcher = fetch) {
  const key = hostedApiKey('openai', apiKey);
  const timeout = AbortSignal.timeout(15_000);
  let response;
  try {
    response = await fetcher('https://api.openai.com/v1/models', {
      headers: { Authorization: `Bearer ${key}` }, redirect: 'error',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch {
    throw new Error(signal?.aborted ? 'Model lookup cancelled.' : timeout.aborted
      ? 'OpenAI took too long to respond. Try loading models again.'
      : 'Could not reach OpenAI. Check your connection and try again.');
  }
  // Never expose provider error bodies, which may echo credentials.
  if (!response.ok) {
    const messages = {
      401: 'OpenAI rejected this API key. Check that it is correct and still active.',
      403: 'OpenAI denied model-list access. Check List models (Read) permission and account or regional restrictions, then validate again.',
      429: 'OpenAI is limiting requests. Wait a moment and try again.',
    };
    throw new Error(messages[response.status] || `OpenAI model lookup failed (HTTP ${response.status}). Try again later.`);
  }
  let data;
  try { data = await response.json(); } catch { throw new Error('OpenAI returned an unreadable model list. Try again.'); }
  if (!Array.isArray(data?.data)) throw new Error('OpenAI returned an invalid model list. Try again.');
  return [...new Set(data.data.filter((model) => typeof model?.id === 'string'
    && /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,199}$/.test(model.id)
    && !model.id.includes(key)
    && (!model.shutdown_date || model.shutdown_date > new Date().toISOString().slice(0, 10)))
    .map((model) => model.id))].sort();
}
