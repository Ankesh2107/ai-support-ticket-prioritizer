import { cleanInput, InputError, templateReply, triage } from './src/core.js';

const API = location.hostname.endsWith('github.io') ? 'https://ai-support-ticket-prioritizer.ankeshrai2003.workers.dev' : '/process';
const $ = id => document.getElementById(id);
const SAMPLES = [
  'It would be nice to have a dark theme. No rush, love the app!',
  'Our checkout is down and customers are leaving. 200 users affected, please help urgently.',
  'Could you send pricing for 25 seats on the yearly plan?',
  'I was charged twice in October. This is my second email about it.',
  'The export button shows an error when I pick more than one month.',
  'How do I change the name on my profile?',
];
let next = 1;
const local = text => { const result = triage(text); return { ...result, reply: templateReply(result), source: 'template' }; };
const queue = SAMPLES.map(text => ({ id: next++, text, sample: true, ...local(text) }));

const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text ?? '' });
function card(ticket) {
  const li = el('li', `ticket ${ticket.priority.toLowerCase()}`); li.dataset.id = ticket.id; li.style.viewTransitionName = `ticket-${ticket.id}`;
  const stub = el('div', 'stub'); stub.append(el('strong', '', { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' }[ticket.priority]), el('span', '', `${ticket.score} of 100`));
  const body = el('div', 'body'); body.append(el('p', 'text', ticket.text));
  body.append(el('p', 'why', `${ticket.category[0]}${ticket.category.slice(1).toLowerCase()}${ticket.reasons.length ? `. Because: ${ticket.reasons.join(', ')}` : '. No urgent signs'}`));
  const details = el('details'), copy = el('button', '', 'Copy reply'); copy.type = 'button';
  details.open = !ticket.sample;
  details.append(el('summary', '', 'First reply'), el('p', 'reply', ticket.pending ? 'Writing…' : ticket.reply));
  if (!ticket.pending) {
    details.append(el('p', 'source', ticket.source === 'ai' ? 'Written by AI. Check it before you send it.' : 'Standard reply from the built-in rules.'), copy);
    copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(ticket.reply); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy is blocked here'; } });
  }
  body.append(details); li.append(stub, body); return li;
}
function render() {
  queue.sort((a, b) => b.score - a.score || a.id - b.id);
  const draw = () => { $('queue').replaceChildren(...queue.map(card)); $('count').textContent = queue.length; };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && $('queue').children.length) document.startViewTransition(draw); else draw();
}
render();

async function askWorker(text) {
  try {
    const response = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text }), signal: AbortSignal.timeout(25000) });
    const data = await response.json();
    if (response.ok && data.reply && data.source) return { reply: data.reply, source: data.source };
  } catch { /* the rules below already gave a full answer */ }
}
$('form').addEventListener('submit', async event => {
  event.preventDefault();
  let text;
  try { text = cleanInput($('message').value); } catch (error) { if (!(error instanceof InputError)) throw error; $('error').textContent = error.message; return; }
  const ticket = { id: next++, text, ...local(text), pending: true };
  queue.push(ticket); $('message').value = ''; $('error').textContent = ''; render();
  document.querySelector(`[data-id="${ticket.id}"]`)?.scrollIntoView({ block: 'center', behavior: 'instant' });
  Object.assign(ticket, await askWorker(text), { pending: false }); render();
});
$('message').addEventListener('input', () => { $('error').textContent = ''; });
$('message').addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) $('form').requestSubmit(); });
