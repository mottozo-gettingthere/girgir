/* ---- the game goes on while you are on another screen (owner, 29 December) ----
   One pill, moved to where it is seen: over the message box in Pulse, over the
   keys of the call screen; as a small key on the avatars bar of Music and Morse
   (their screens are full) and in the strip on the main page. A tap is the way
   back to the table. It beats when it waits for you. */
const GP_ART = {
  cards: '<rect x="7" y="9" width="13" height="19" rx="3" fill="#3f78d6" stroke="#0a0e11" stroke-width="1.5" transform="rotate(-14 13 28)"/><rect x="16" y="8" width="13" height="19" rx="3" fill="#fffdf6" stroke="#0a0e11" stroke-width="1.5" transform="rotate(12 22 27)"/><path transform="rotate(12 22 27)" fill="#d3182e" d="M22.5 21.5c-3-2.3-4.3-3.6-4.3-5.2 0-2.4 3.2-3 4.3-.8 1.1-2.2 4.3-1.6 4.3.8 0 1.6-1.3 2.9-4.3 5.200z"/>',
  dice: '<rect x="8" y="8" width="20" height="20" rx="5" fill="#fffdf6" stroke="#0a0e11" stroke-width="1.5" transform="rotate(-10 18 18)"/><g fill="#d3182e" transform="rotate(-10 18 18)"><circle cx="13" cy="13" r="2"/><circle cx="23" cy="13" r="2"/><circle cx="18" cy="18" r="2"/><circle cx="13" cy="23" r="2"/><circle cx="23" cy="23" r="2"/></g>',
  marble: '<circle cx="18" cy="18" r="10.5" fill="#ffb35a" stroke="#0a0e11" stroke-width="1.5"/><path d="M10 21c4-7 9 1 16-6-1 9-10 13-16 6z" fill="#c2461f"/><circle cx="14.5" cy="13" r="2.6" fill="#fff" opacity=".85"/>',
  word: '<path d="M8 9h20a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H17l-6 5v-5H8a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z" fill="#fffdf6" stroke="#0a0e11" stroke-width="1.5"/><g fill="#7a4fd0"><circle cx="12" cy="17" r="2.1"/><circle cx="18" cy="17" r="2.1"/><circle cx="24" cy="17" r="2.1"/></g>',
  ask: '<circle cx="18" cy="18" r="11.5" fill="#fffdf6" stroke="#0a0e11" stroke-width="1.5"/><path d="M14.5 15c0-4.5 7-4.5 7-.3 0 2.8-3.4 2.9-3.4 5.6" fill="none" stroke="#d3182e" stroke-width="2.6" stroke-linecap="round"/><circle cx="18.1" cy="24.6" r="1.7" fill="#d3182e"/>'
};
const GP_OF = { carioca: 'cards', jak: 'marble', ludo: 'dice', word: 'word' };
var gpEl = null, gpT = 0, gpMine = false;
/* {ic, t, me} of the game I am in, or null. */
function gameTurn() {
  if (!game || !channelUp) return null;
  if (game.kind === 'tg') { const o = tables && tables.turn(); return o && { ic: GP_OF[o.g], t: o.t, me: o.me }; }
  if (game.kind === 'buzz') return { ic: 'ask', t: game.phase === 'open' && !game.mine ? 'Buzz!' : 'Buzzer', me: game.phase === 'open' && !game.mine && !game.host };
  if (game.phase === 'over' || game.lost) return null;
  if (game.phase === 'pick') { const p = game.P.get(game.turn), me = game.turn === gameId; return { ic: 'ask', t: me ? 'Your pick' : (p ? p.n : 'Someone') + ' picks', me }; }
  const me = game.phase === 'ask' && game.pick < 0 && gameAlive();
  return { ic: 'ask', t: me ? 'Answer now' : 'Trivia', me };
}
/* Where it goes now: [parent, before this, small]. */
function gamePillAt() {
  if (callAside) { const s = $('callStrip'); return s && [s, s.lastChild, true]; }
//#cell
  if (phone && !phone.min) { const k = phone.st === 'talk' && document.querySelector('#phone .ph-keys'); return k && [k.parentNode, k, false]; }
//#both
  if (ui.views.live.classList.contains('morse-on') || stg.tab === 'music') return [document.querySelector('#viewLive .people-box'), null, true];
  return stg.tab === 'clips' ? [document.querySelector('.pl-foot'), null, false] : null;
}
function gamePill() { if (!gpT) gpT = setTimeout(gamePillNow, 0); }
function gamePillNow() {
  gpT = 0;
  const o = gameTurn(), at = o && gamePillAt();
  if (!at) { if (gpEl) gpEl.remove(); gpMine = false; return; }
  if (!gpEl) {
    gpEl = document.createElement('button');
    gpEl.type = 'button';
    gpEl.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"></svg><span></span>';
    gpEl.onclick = gameBack;
  }
  if (gpEl.dataset.ic !== o.ic) { gpEl.dataset.ic = o.ic; gpEl.firstChild.innerHTML = GP_ART[o.ic]; }
  gpEl.className = 'gp' + (at[2] ? ' sm' : '') + (o.me ? ' me' : '');
  gpEl.dataset.v = pulseView;
  if (gpEl.lastChild.textContent !== o.t) gpEl.lastChild.textContent = o.t;
  gpEl.setAttribute('aria-label', o.t + '. Back to the game');
  if (gpEl.parentNode !== at[0]) {
    /* The last message stays in sight above it. */
    const l = [$('stageClips'), $('stageChat')].filter(b => b && b.scrollHeight - b.scrollTop - b.clientHeight < 60);
    at[0].insertBefore(gpEl, at[1]);
    l.forEach(b => { b.scrollTop = b.scrollHeight; });
  }
  /* The tables buzz on a turn by themselves; the others say it here. */
  if (o.me && !gpMine && (game.kind !== 'tg' || o.ic === 'word')) gameFeel(18);
  gpMine = o.me;
}
function gameBack() {
  if (!game) return gamePill();
  buzz(12);
  if (callAside) asideBack();
//#cell
  if (phone && !phone.min) phoneMin(true);
//#both
  setCleanMode('games');
  gamePill();
}
