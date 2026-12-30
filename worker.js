import { InputError, processTicket } from './src/core.js';

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
    if (request.method === 'GET') return json({ status: 'ok', ai: Boolean(env.GROQ_API_KEY) });
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    const body = await request.json().catch(() => null);
    try {
      return json(await processTicket(body?.message, {
        apiKey: env.GROQ_API_KEY,
        model: env.GROQ_MODEL,
        onError: error => console.error('AI unavailable, template used:', error.message),
      }));
    } catch (error) {
      if (error instanceof InputError) return json({ error: error.message }, 400);
      console.error(error);
      return json({ error: 'Something went wrong on our side.' }, 500);
    }
  },
};
