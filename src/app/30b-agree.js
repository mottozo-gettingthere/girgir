//#both
/* ----- The agreement on first use (owner, 28 December: "some disclaimer to be given and
   agreed by users when first using app") -----
   Shown once, before anything else, to new people and to those who had GirGir before it.
   Raise AGREE_V when what it says changes: everyone is asked again. A ringing or running
   call always comes first; the card waits until it is over. Every line here must stay true
   of the app. Read again from Settings, More. */
var AGREE_V = 1;
var AGREE_ROWS = [
  ['\u{1F91D}', 'Be good to each other', 'No abuse, threats, hate or spam.'],
  ['\u2696\uFE0F', 'Keep it legal', 'You are responsible for what you say and send, and for any channel you open.'],
  ['\u{1F399}\uFE0F', 'Ask before you share', 'Others can replay and keep what you send. Ask before you keep or pass on theirs.'],
  ['\u{1F6E1}\uFE0F', 'You can be removed', 'By a group\u{2019}s admin, or by most people on a channel.'],
  ['\u{1F198}', 'Not an emergency service', 'In danger, call your local emergency number first. An SOS here may not arrive.'],
  ['\u{1F9EA}', 'Still being built', 'Calls and messages can fail. Do not depend on it for anything critical.']
];
var AGREE_DATA = ['No account, no ads, no tracking.', 'Calls are locked and go straight between phones when they can, or through a relay that cannot listen.',
  'Texts and photos stay on the phones, and in the phone\u{2019}s own backup if that is on. Locked notes, like a text that could not arrive, wait on GirGir\u{2019}s server for up to 3 days.',
  'To ring a closed phone, a wake-up goes through Google, Apple or your browser\u{2019}s maker.'];
function ruleRows(rows) {
  const ul = document.createElement('ul');
  ul.className = 'rules';
  rows.forEach(([ic, t, s]) => {
    const li = document.createElement('li'), i = document.createElement('span'), d = document.createElement('div'), b = document.createElement('b'), p = document.createElement('span');
    i.className = 'rules-ic'; i.setAttribute('aria-hidden', 'true'); i.textContent = ic;
    b.textContent = t; p.textContent = s;
    d.append(b, p); li.append(i, d); ul.append(li);
  });
  return ul;
}
function agreed() { try { return (JSON.parse(prefGet('girgir-agreed', '{}')) || {}).v >= AGREE_V; } catch (e) { return false; } }
function agreeUp() { const a = $('agree'); return !!a && !a.hidden && !agreed(); }
function agreeOpen(read) {
  let w = $('agree');
  if (w) w.remove();
  w = document.createElement('div');
  w.id = 'agree';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-modal', 'true');
  w.setAttribute('aria-labelledby', 'agreeT');
  w.innerHTML = '<div class="ag-in"><h2 id="agreeT" tabindex="-1"></h2><div class="ag-body"></div><div class="ag-foot"><p></p><button type="button" class="btn primary" id="btnAgree"></button></div></div>';
  w.querySelector('h2').textContent = read ? 'GirGir\u{2019}s rules' : 'Before you start';
  const more = document.createElement('details'), sum = document.createElement('summary');
  sum.textContent = '\u{1F512} Your data';
  more.append(sum);
  AGREE_DATA.forEach(t => { const p = document.createElement('p'); p.textContent = t; more.append(p); });
  w.querySelector('.ag-body').append(ruleRows(AGREE_ROWS), more);
  w.querySelector('.ag-foot p').textContent = 'Under 18? Ask a parent first.';
  const b = w.querySelector('button');
  b.textContent = read ? 'Close' : 'I agree';
  b.onclick = () => {
    if (!read) { prefSet('girgir-agreed', JSON.stringify({ v: AGREE_V, at: Date.now() })); glog('app', 'rules agreed, version ' + AGREE_V); }
    w.remove();
    buzz(10);
  };
  document.body.append(w);
  agreePaint();
  w.querySelector('h2').focus({ preventScroll: true });
}
/* Out of the way of a call, back after it. */
function agreePaint() {
  const w = $('agree');
  if (!w) return;
  let busy = channelUp;
//#cell
  busy = busy || !!phone;
//#both
  w.hidden = busy;
}
/* agreeWait: an invite may be on its way to the app, which asks by itself. */
var agreeWait = false;
function agreeAsk() {
  if (agreed() || agreeWait || $('agree')) return;
//#cell
  /* On an iPhone, Safari only leads to the Home Screen; GirGir there asks. */
  if (onAppleWeb()) return;
//#both
  agreeOpen(false);
}
document.addEventListener('girgir:channel', () => setTimeout(agreePaint, 60));
(function agreeInit() {
  const card = document.querySelector('#sheet .sheet-card');
  if (!card) return;
  const b = document.createElement('button');
  b.className = 'btn your-circle';
  b.id = 'btnRules';
  b.textContent = '\u{1F4DC} GirGir\u{2019}s rules and your data';
  b.onclick = () => agreeOpen(true);
  card.append(b);
})();
setTimeout(agreeAsk, 0);
