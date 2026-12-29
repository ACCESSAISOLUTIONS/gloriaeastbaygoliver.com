// Book Gloria request form: checks the answers, then sends them without leaving the page.
{
const ENDPOINT = 'https://api.web3forms.com/submit';
const KEY = ''; // Web3Forms access key: public, only says which inbox gets the request. While empty, nothing is sent and the visitor is told so
const form = document.getElementById('request'), status = document.getElementById('status'), button = form.querySelector('button');
const fields = [...form.querySelectorAll('.field input')], date = document.getElementById('event-date');
const d = new Date(); date.min = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

const problem = i => i.required && !i.value.trim() && !i.validity.badInput ? 'Please fill this in.'
  : i.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value.trim()) ? 'Enter an email address like name@example.com.'
  : i.type === 'tel' && i.value.replace(/\D/g, '').length < 7 ? 'Enter a phone number with its area code.'
  : i.validity.rangeUnderflow ? 'Choose today or a later date.' : i.validity.badInput ? 'Enter a full date.' : '';
function check(i) {
  const text = problem(i), id = i.id + '-error'; let e = document.getElementById(id);
  if (!text) { e?.remove(); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); return true; }
  if (!e) { e = document.createElement('span'); e.className = 'error'; e.id = id; i.after(e); }
  e.textContent = text; i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', id); return false;
}
fields.forEach(i => i.addEventListener('input', () => { if (i.hasAttribute('aria-invalid')) check(i); }));
const say = (text, bad) => { status.textContent = text; status.classList.toggle('bad', !!bad); };

form.addEventListener('submit', async e => {
  e.preventDefault(); say('');
  const wrong = fields.filter(i => !check(i)); if (wrong.length) return wrong[0].focus();
  button.disabled = true; button.firstElementChild.textContent = 'Sending…';
  try {
    if (!KEY) throw new Error('not connected');
    const data = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
    delete data._honey; if (form.elements._honey.value) throw new Error('robot'); data.access_key = KEY; data.from_name = 'Gloria Eastbay G Oliver website'; data.subject = `Booking request from ${fields[0].value.trim()} ${fields[1].value.trim()}`;
    const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(30000) });
    const j = await r.json(); if (!r.ok || String(j.success) !== 'true') throw new Error('refused');
    form.classList.add('sent'); say(`Thank you, ${fields[0].value.trim()}. Your request has been sent to Gloria.`); status.focus(); scrollTo(0, 0);
  } catch { say('Your request was not sent. Your answers are still here, so please try again in a few minutes.', true); }
  button.disabled = false; button.firstElementChild.textContent = 'Send request';
});
}
