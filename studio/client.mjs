import { Conversation } from '@elevenlabs/client';

const panel = document.querySelector('[data-studio]');
const scenario = panel.querySelector('[data-scenario]');
const start = panel.querySelector('[data-start]');
const stop = panel.querySelector('[data-stop]');
const voiceStatus = panel.querySelector('[data-voice-status]');
const transcript = panel.querySelector('[data-transcript]');
const callStatus = panel.querySelector('[data-call-status]');
const form = panel.querySelector('[data-call-form]');
const phoneStage = panel.querySelector('[data-phone-stage]');
const codeStage = panel.querySelector('[data-code-stage]');
const phone = panel.querySelector('[data-phone]');
const consent = panel.querySelector('[data-consent]');
const code = panel.querySelector('[data-code]');
let turnstileScript;
let callVerification;
let conversation;
let callInProgress = false;
let sessionTimer;
let voiceBusy = false;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!turnstileScript) {
    turnstileScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('Verification did not load.'));
      script.onerror = () => {
        script.remove();
        turnstileScript = undefined;
        reject(new Error('Verification did not load. Please try again.'));
      };
      document.head.append(script);
    });
  }
  return turnstileScript;
}

async function challenge(action, container, siteKey) {
  const turnstile = await loadTurnstile();
  let widget;
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error('Verification did not complete. Please try again.'));
      widget = turnstile.render(container, {
        sitekey: siteKey, action, execution: 'execute', appearance: 'interaction-only',
        callback: resolve, 'error-callback': fail, 'expired-callback': fail, 'timeout-callback': fail,
      });
      timer = setTimeout(fail, 90000);
      turnstile.execute(widget);
    });
  } finally {
    clearTimeout(timer);
    if (widget !== undefined) turnstile.remove(widget);
  }
}

async function endpoint(path, payload) {
  const response = await fetch('/api/studio/' + path, payload ? {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
  } : {});
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || 'Studio is temporarily unavailable.');
  return result;
}

function region() {
  return panel.dataset.region === 'eu' ? 'European Union' : 'United Kingdom';
}

function endVoice(message) {
  clearTimeout(sessionTimer);
  conversation = undefined;
  voiceBusy = false;
  start.disabled = false;
  stop.hidden = true;
  scenario.disabled = Boolean(callVerification);
  voiceStatus.textContent = message;
}

function appendMessage({message, role, source}) {
  if (typeof message !== 'string' || !message.trim()) return;
  const row = document.createElement('li');
  const speaker = document.createElement('strong');
  speaker.textContent = (role || source) === 'user' ? 'You ' : 'Boxster ';
  row.append(speaker, document.createTextNode(message));
  transcript.append(row);
  transcript.scrollTop = transcript.scrollHeight;
}

async function startVoice(siteKey) {
  voiceBusy = true;
  start.disabled = true;
  scenario.disabled = true;
  transcript.replaceChildren();
  voiceStatus.textContent = 'Preparing your conversation…';
  try {
    const token = await challenge('studio_session', panel.querySelector('[data-session-challenge]'), siteKey);
    const {signedUrl} = await endpoint('session', {challenge: token, region: panel.dataset.region});
    voiceStatus.textContent = 'Waiting for microphone access…';
    conversation = await Conversation.startSession({
      signedUrl,
      connectionType: 'websocket',
      dynamicVariables: {region: region(), scenario: scenario.options[scenario.selectedIndex].text},
      onConnect: () => {voiceStatus.textContent = 'Connected. Say hello to Boxster.';},
      onDisconnect: () => endVoice('Conversation ended.'),
      onModeChange: ({mode}) => {voiceStatus.textContent = mode === 'speaking' ? 'Boxster is speaking…' : 'Boxster is listening…';},
      onMessage: appendMessage,
      onError: () => {voiceStatus.textContent = 'There was a connection issue. End the conversation and try again.';},
    });
    stop.hidden = false;
    sessionTimer = setTimeout(() => stopVoice('The demo session has reached its two-minute limit.'), 120000);
  } catch (error) {
    const microphoneErrors = {
      NotAllowedError: 'Allow microphone access to speak with Boxster.',
      NotFoundError: 'Connect a microphone and try again.',
      NotReadableError: 'Check whether another app is using your microphone, then try again.',
    };
    endVoice(microphoneErrors[error.name] || 'Could not start the conversation. Please try again.');
  }
}

async function stopVoice(message = 'Conversation ended.') {
  const active = conversation;
  if (!active) return;
  stop.disabled = true;
  try {
    await active.endSession();
  } finally {
    stop.disabled = false;
    endVoice(message);
  }
}

function resetPhone() {
  callVerification = undefined;
  code.value = '';
  phoneStage.hidden = false;
  phoneStage.disabled = false;
  codeStage.hidden = true;
  codeStage.disabled = true;
  scenario.disabled = voiceBusy;
}

async function submitPhone(siteKey) {
  if (callInProgress) return;
  callInProgress = true;
  const verifying = Boolean(callVerification);
  const stage = verifying ? codeStage : phoneStage;
  stage.disabled = true;
  callStatus.textContent = verifying ? 'Verifying your code…' : 'Preparing the verification text…';
  try {
    const payload = {phone: phone.value, consent: consent.checked, region: panel.dataset.region, scenario: scenario.value};
    payload.challenge = await challenge(verifying ? 'studio_call' : 'studio_verify', panel.querySelector('[data-call-challenge]'), siteKey);
    if (verifying) {
      await endpoint('call', {...payload, verification: callVerification, code: code.value});
      resetPhone();
      phone.value = '';
      consent.checked = false;
      callStatus.textContent = 'Test call requested. Watch for an incoming call.';
    } else {
      const result = await endpoint('verify', payload);
      callVerification = result.verification;
      phoneStage.hidden = true;
      codeStage.hidden = false;
      codeStage.disabled = false;
      scenario.disabled = true;
      callStatus.textContent = 'Enter the code sent by text to the number you provided.';
      code.focus();
    }
  } catch (error) {
    callStatus.textContent = error.message;
    stage.disabled = false;
  } finally {
    callInProgress = false;
  }
}

async function initialise() {
  try {
    const available = await endpoint('availability');
    const micSupported = Boolean(navigator.mediaDevices?.getUserMedia);
    voiceStatus.textContent = available.browser
      ? micSupported ? 'Ready when you are.' : 'This browser does not support microphone access on this page.'
      : 'Live browser conversations are awaiting connection.';
    callStatus.textContent = available.calls ? 'Ready to send a verification text.' : 'Test calling is awaiting the phone connection.';
    if (available.browser && micSupported) {
      start.disabled = false;
      start.addEventListener('click', () => startVoice(available.siteKey));
      stop.addEventListener('click', () => stopVoice().catch(() => endVoice('Conversation ended.')));
    }
    if (available.calls) {
      panel.querySelector('[data-call-panel]').hidden = false;
      phoneStage.disabled = false;
      form.addEventListener('submit', event => {
        event.preventDefault();
        submitPhone(available.siteKey);
      });
      panel.querySelector('[data-reset-call]').addEventListener('click', () => {
        resetPhone();
        callStatus.textContent = 'Enter a mobile number to request a new code.';
        phone.focus();
      });
    }
  } catch {
    voiceStatus.textContent = callStatus.textContent = 'The live Studio is currently unavailable.';
  }
}

initialise();
