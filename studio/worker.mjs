import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

const root = '/api/studio/';
const elevenLabs = 'https://api.elevenlabs.io/v1/convai/';
const supported = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB'.split(' '));
const scenarios = { reception: 'Reception', support: 'Customer support', sales: 'Sales enquiry' };

function json(body, status = 200) {
  return Response.json(body, {status, headers: {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }});
}

function settings(env) {
  const browser = Boolean(env.ELEVENLABS_API_KEY && env.ELEVENLABS_AGENT_ID && env.TURNSTILE_SECRET && env.TURNSTILE_SITE_KEY);
  const calls = Boolean(browser && env.ELEVENLABS_PHONE_NUMBER_ID && env.TWILIO_VERIFY_SERVICE_SID &&
    env.TWILIO_VERIFY_API_KEY_SID && env.TWILIO_VERIFY_API_KEY_SECRET);
  return {browser, calls, siteKey: browser ? env.TURNSTILE_SITE_KEY : null};
}

function phoneNumber(value) {
  if (typeof value !== 'string' || !/^\+[\d ()-]{7,25}$/.test(value)) return null;
  const number = parsePhoneNumberFromString(value, {extract: false});
  return number?.isValid() && supported.has(number.country) && ['MOBILE', 'FIXED_LINE_OR_MOBILE'].includes(number.getType())
    ? number.number
    : null;
}

function scenarioContext(body) {
  return {
    region: body.region === 'eu' ? 'European Union' : 'United Kingdom',
    scenario: Object.hasOwn(scenarios, body.scenario) ? scenarios[body.scenario] : scenarios.reception,
  };
}

async function provider(url, init) {
  const response = await fetch(url, {...init, signal: AbortSignal.timeout(10000)});
  if (!response.ok) return {ok: false, status: response.status};
  return {ok: true, data: await response.json()};
}

async function checkTurnstile(body, request, env, action) {
  if (typeof body.challenge !== 'string' || !body.challenge || body.challenge.length > 2048) return false;
  const result = await provider('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({secret: env.TURNSTILE_SECRET, response: body.challenge}),
  });
  return result.ok && result.data.success === true &&
    result.data.hostname === new URL(request.url).hostname && result.data.action === action;
}

function verify(env, resource, fields) {
  const id = encodeURIComponent(env.TWILIO_VERIFY_SERVICE_SID);
  return provider(`https://verify.twilio.com/v2/Services/${id}/${resource}`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + btoa(env.TWILIO_VERIFY_API_KEY_SID + ':' + env.TWILIO_VERIFY_API_KEY_SECRET),
    },
    body: new URLSearchParams(fields),
  });
}

async function session(env, region) {
  const endpoint = new URL(elevenLabs + 'conversation/get-signed-url');
  const agentId = region === 'eu' ? env.ELEVENLABS_EU_AGENT_ID || env.ELEVENLABS_AGENT_ID : env.ELEVENLABS_AGENT_ID;
  endpoint.searchParams.set('agent_id', agentId);
  endpoint.searchParams.set('include_conversation_id', 'true');
  const result = await provider(endpoint, {headers: {'xi-api-key': env.ELEVENLABS_API_KEY}});
  const address = result.ok && result.data.signed_url;
  if (typeof address !== 'string') return json({error: 'Boxster could not start a session. Please try again.'}, 502);
  const signed = new URL(address);
  if (signed.protocol !== 'wss:' || signed.hostname !== 'api.elevenlabs.io') {
    return json({error: 'Boxster could not start a session. Please try again.'}, 502);
  }
  return json({signedUrl: address});
}

async function sendCode(body, env) {
  const to = phoneNumber(body.phone);
  if (!to || body.consent !== true) return json({error: 'Use a UK or EU mobile number you own and confirm that you want a test call.'}, 400);
  const result = await verify(env, 'Verifications', {To: to, Channel: 'sms'});
  if (!result.ok || !/^VE[0-9a-f]{32}$/i.test(result.data.sid || '')) {
    return json({error: 'A code could not be sent. Check the number and try again later.'}, 502);
  }
  return json({verification: result.data.sid});
}

async function call(body, env) {
  const to = phoneNumber(body.phone);
  if (!to || body.consent !== true || typeof body.verification !== 'string' ||
      !/^VE[0-9a-f]{32}$/i.test(body.verification) || typeof body.code !== 'string' || !/^\d{6}$/.test(body.code)) {
    return json({error: 'Enter the six-digit code sent to your number and confirm your consent.'}, 400);
  }
  const checked = await verify(env, 'VerificationCheck', {VerificationSid: body.verification, Code: body.code});
  if (!checked.ok || checked.data.status !== 'approved' || checked.data.to !== to) {
    return json({error: 'This code is invalid or expired. Check it or request a new one.'}, 400);
  }
  const result = await provider(elevenLabs + 'twilio/outbound-call', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'xi-api-key': env.ELEVENLABS_API_KEY},
    body: JSON.stringify({
      agent_id: env.ELEVENLABS_AGENT_ID,
      agent_phone_number_id: env.ELEVENLABS_PHONE_NUMBER_ID,
      to_number: to,
      conversation_initiation_client_data: {dynamic_variables: scenarioContext(body)},
    }),
  });
  if (!result.ok || result.data.success !== true) {
    return json({error: 'The provider could not confirm a call. If your phone rings, wait before requesting another.'}, 502);
  }
  return json({requested: true});
}

async function readJson(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, {stream: true});
    }
    const body = JSON.parse(text + decoder.decode());
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

const actions = {session: 'studio_session', verify: 'studio_verify', call: 'studio_call'};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(root)) return env.ASSETS.fetch(request);
    const endpoint = url.pathname.slice(root.length);
    const available = settings(env);
    if (endpoint === 'availability' && request.method === 'GET') return json(available);
    if (!Object.hasOwn(actions, endpoint)) return json({error: 'Studio endpoint not found.'}, 404);
    if (request.method !== 'POST') return json({error: 'Use POST.'}, 405);
    if (!(endpoint === 'session' ? available.browser : available.calls)) {
      return json({error: 'This Studio mode is not connected yet.'}, 503);
    }
    if (request.headers.get('Origin') !== url.origin || !request.headers.get('Content-Type')?.startsWith('application/json')) {
      return json({error: 'Open the Studio page to use this feature.'}, 403);
    }
    const body = await readJson(request);
    if (!body) return json({error: 'The request is invalid.'}, 400);
    try {
      if (!await checkTurnstile(body, request, env, actions[endpoint])) {
        return json({error: 'Please complete the verification and try again.'}, 403);
      }
      if (endpoint === 'session') return await session(env, body.region);
      if (endpoint === 'verify') return await sendCode(body, env);
      return await call(body, env);
    } catch {
      return json({error: 'The service did not confirm the request. Please try again later.'}, 502);
    }
  },
};
