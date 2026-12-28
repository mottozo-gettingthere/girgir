/* ----- songs: Ping music kept on this phone, by name ----- */
const SONGS_KEY = 'girgir-songs';
function songsLoad() { try { const l = JSON.parse(localStorage.getItem(SONGS_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function songsKeep(list) { try { localStorage.setItem(SONGS_KEY, JSON.stringify(list.slice(0, 30))); return true; } catch (e) { toast('No room to save on this phone', 3000); return false; } }
function lastRun() {
  if (!stg.notes.length) return [];
  let i = stg.notes.length - 1;
  while (i > 0 && stg.notes[i].at - stg.notes[i - 1].at < 4000) i--;
  return stg.notes.slice(i);
}
let songTimers = [];
function playSong(notes, toAll) {
  songTimers.forEach(clearTimeout);
  songTimers = [];
  audio();
  notes.forEach(([d, k, n]) => songTimers.push(setTimeout(() => {
    playInstrument(k, n, 'You', true);
    if (toAll && anyLinkOpen()) sendAll({ t: 'note', k, n });
  }, d)));
}
if ($('btnMusicSave')) $('btnMusicSave').onclick = async () => {
  const run = lastRun();
  if (!run.length) return;
  const list = songsLoad();
  const name = await askCard('\u{1F4BE} Save this song', run.length + ' notes. Give it a name:', 'Save', 'Cancel', 'Song ' + (list.length + 1));
  if (!name) return;
  const t0 = run[0].at;
  list.unshift({ name, at: Date.now(), notes: run.map(x => [x.at - t0, x.k, x.n]) });
  if (songsKeep(list)) toast('Saved: ' + name, 1800);
};
function openSongs(on) {
  const sh = $('songsSheet');
  if (!sh) return;
  sh.hidden = !on;
  if (!on) return;
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  /* Group songs: everyone plays a part, or everyone sings along. */
  const gbox = $('groupSongsList');
  if ($('btnSongAdd')) $('btnSongAdd').hidden = !SONGS_READY;
  if (gbox && !SONGS_READY) {
    gbox.innerHTML = '';
    const soon = mk('div', 'song-soon');
    soon.append(mk('b', null, '\u{1F3B6} Songs together \u00b7 coming soon'), mk('span', null, 'Play a song as a group, each phone its own notes, or sing along with the words.'));
    gbox.append(soon);
  } else if (gbox) {
    gbox.innerHTML = '';
    const mineList = songbookLoad();
    songsAll().forEach(s => {
      const row = mk('div', 'st-clip song gsong');
      const beats = s.notes.reduce((a, x) => a + x[1], 0);
      const play = mk('button', 'st-mini gs-play', '\u{1F514}');
      play.setAttribute('aria-label', 'Play ' + s.name + ' together: each phone plays some of the notes');
      play.title = 'Play together';
      play.onclick = () => songStart(s, 'play');
      const sing = mk('button', 'st-mini gs-sing', '\u{1F3A4}');
      sing.setAttribute('aria-label', 'Sing ' + s.name + ' along: the tune plays and the words light up');
      sing.title = 'Sing along';
      sing.onclick = () => songStart(s, 'sing');
      row.append(mk('span', 'st-clip-ic', s.builtIn ? '\u{1F3B6}' : '✨'), mk('b', null, s.name), mk('small', null, Math.round(beats * 60 / s.bpm) + ' s'), play, sing);
      if (!s.builtIn) {
        const del = mk('button', 'st-mini', '✕');
        del.setAttribute('aria-label', 'Delete ' + s.name);
        del.onclick = () => { const l = songbookLoad(); const i = l.findIndex(x => x.name === s.name && x.notes.length === s.notes.length); if (i >= 0) { l.splice(i, 1); songbookKeep(l); } openSongs(true); };
        row.append(del);
      }
      gbox.append(row);
    });
    if (!mineList.length) gbox.append(mk('p', 'st-empty', '\u{1F514} each phone plays its notes when Ping lights up. \u{1F3A4} plays the tune with the words to sing.'));
  }
  const box = $('songsList');
  box.innerHTML = '';
  const list = songsLoad();
  if (!list.length) box.append(mk('p', 'st-empty', 'Play Ping on an instrument, then \u{1F4BE} Save in Music.'));
  list.forEach((s, i) => {
    const row = mk('div', 'st-clip song');
    const len = s.notes.length ? Math.round(s.notes[s.notes.length - 1][0] / 1000) : 0;
    const here = mk('button', 'st-mini', '▶');
    here.setAttribute('aria-label', 'Play ' + s.name + ' here');
    here.onclick = () => playSong(s.notes, false);
    const all = mk('button', 'st-mini', '\u{1F4E2}');
    all.setAttribute('aria-label', 'Play ' + s.name + ' to everyone');
    all.onclick = () => { if (!anyLinkOpen()) { toast('Not linked'); return; } playSong(s.notes, true); };
    const del = mk('button', 'st-mini', '✕');
    del.setAttribute('aria-label', 'Delete ' + s.name);
    del.onclick = () => { const l = songsLoad(); l.splice(i, 1); songsKeep(l); openSongs(true); };
    row.append(mk('span', 'st-clip-ic', '\u{1F3B5}'), mk('b', null, s.name), mk('small', null, s.notes.length + ' notes · ' + len + ' s'), here, all, del);
    box.append(row);
  });
}
if ($('btnSongs')) $('btnSongs').onclick = () => openSongs(true);
if ($('btnSongsClose')) $('btnSongsClose').onclick = () => openSongs(false);
if ($('songsSheet')) $('songsSheet').addEventListener('click', e => { if (e.target === $('songsSheet')) openSongs(false); });

/* ----- Group songs: a tune played together, or sung along (Wi-Fi 0.92, 5G 0.39) -----
   Like a handbell choir: whoever starts a song splits its notes between the
   phones in the call by pitch, so each phone owns a few notes. Every phone
   shows the tune coming (its own notes in amber), Ping lights up when one
   of yours is due, and a tap on Ping plays it, on every phone. "Sing along"
   instead plays the whole tune quietly on every phone with the words lit
   up, karaoke style. Songs are text (NOTE-BEATS:syllable), so new ones can
   be written by any AI chat from a prompt Girgir copies; the ones built in
   are old songs free for anyone to use. */
/* Off until the song picker and adding songs with an AI are ready (owner:
   later, with the AI linked in). Everything below works; true shows it. */
const SONGS_READY = true;
const SONG_NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SONG_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SONGBOOK_KEY = 'girgir-songbook';
const SONG_MAX_NOTES = 400;
const SONGS_BUILTIN = [
  `title: Twinkle Twinkle Little Star
bpm: 100
C4-1:Twin- C4-1:kle G4-1:twin- G4-1:kle A4-1:lit- A4-1:tle G4-2:star, F4-1:how F4-1:I E4-1:won- E4-1:der D4-1:what D4-1:you C4-2:are. G4-1:Up G4-1:a- F4-1:bove F4-1:the E4-1:world E4-1:so D4-2:high, G4-1:like G4-1:a F4-1:dia- F4-1:mond E4-1:in E4-1:the D4-2:sky. C4-1:Twin- C4-1:kle G4-1:twin- G4-1:kle A4-1:lit- A4-1:tle G4-2:star, F4-1:how F4-1:I E4-1:won- E4-1:der D4-1:what D4-1:you C4-2:are.`,
  `title: Happy Birthday
bpm: 120
G3-0.75:Hap- G3-0.25:py A3-1:birth- G3-1:day C4-1:to B3-2:you, G3-0.75:hap- G3-0.25:py A3-1:birth- G3-1:day D4-1:to C4-2:you, G3-0.75:hap- G3-0.25:py G4-1:birth- E4-1:day C4-1:dear B3-1:Gir- A3-2:gir, F4-0.75:hap- F4-0.25:py E4-1:birth- C4-1:day D4-1:to C4-3:you!`,
  `title: Jingle Bells
bpm: 140
E4-1:Jin- E4-1:gle E4-2:bells, E4-1:jin- E4-1:gle E4-2:bells, E4-1:jin- G4-1:gle C4-1.5:all D4-0.5:the E4-4:way. F4-1:Oh F4-1:what F4-1.5:fun F4-0.5:it F4-1:is E4-1:to E4-1:ride E4-0.5:in E4-0.5:a E4-1:one D4-1:horse D4-1:o- E4-1:pen D4-2:sleigh, G4-2:hey! E4-1:Jin- E4-1:gle E4-2:bells, E4-1:jin- E4-1:gle E4-2:bells, E4-1:jin- G4-1:gle C4-1.5:all D4-0.5:the E4-4:way. F4-1:Oh F4-1:what F4-1:fun F4-1:it F4-1:is E4-1:to E4-1:ride E4-0.5:in E4-0.5:a G4-1:one G4-1:horse F4-1:o- D4-1:pen C4-4:sleigh!`,
  `title: Frère Jacques (Are You Sleeping)
bpm: 110
C4-1:Are D4-1:you E4-1:sleep- C4-1:ing, C4-1:are D4-1:you E4-1:sleep- C4-1:ing, E4-1:Bro- F4-1:ther G4-2:John? E4-1:Bro- F4-1:ther G4-2:John? G4-0.5:Morn- A4-0.5:ing G4-0.5:bells F4-0.5:are E4-1:ring- C4-1:ing, G4-0.5:morn- A4-0.5:ing G4-0.5:bells F4-0.5:are E4-1:ring- C4-1:ing. C4-1:Ding G3-1:dang C4-2:dong, C4-1:ding G3-1:dang C4-2:dong.`,
  `title: Ode to Joy
bpm: 112
E4-1:Freu- E4-1:de, F4-1:schö- G4-1:ner G4-1:Göt- F4-1:ter- E4-1:fun- D4-1:ken, C4-1:Toch- C4-1:ter D4-1:aus E4-1:E- E4-1.5:ly- D4-0.5:si- D4-2:um, E4-1:wir E4-1:be- F4-1:tre- G4-1:ten G4-1:feu- F4-1:er- E4-1:trun- D4-1:ken, C4-1:himm- C4-1:li- D4-1:sche, E4-1:dein D4-1.5:Hei- C4-0.5:lig- C4-2:tum!`,
  `title: Mary Had a Little Lamb
bpm: 110
E4-1:Ma- D4-1:ry C4-1:had D4-1:a E4-1:lit- E4-1:tle E4-2:lamb, D4-1:lit- D4-1:tle D4-2:lamb, E4-1:lit- G4-1:tle G4-2:lamb. E4-1:Ma- D4-1:ry C4-1:had D4-1:a E4-1:lit- E4-1:tle E4-1:lamb, E4-1:its D4-1:fleece D4-1:was E4-1:white D4-1:as C4-4:snow.`,
  `title: Row, Row, Row Your Boat
bpm: 100
C4-1.5:Row, C4-1.5:row, C4-1:row D4-0.5:your E4-1.5:boat, E4-1:gent- D4-0.5:ly E4-1:down F4-0.5:the G4-3:stream. C5-0.5:Mer- C5-0.5:ri- C5-0.5:ly, G4-0.5:mer- G4-0.5:ri- G4-0.5:ly, E4-0.5:mer- E4-0.5:ri- E4-0.5:ly, C4-0.5:mer- C4-0.5:ri- C4-0.5:ly, G4-1:life F4-0.5:is E4-1:but D4-0.5:a C4-3:dream.`,
  `title: Old MacDonald Had a Farm
bpm: 120
G4-1:Old G4-1:Mac- G4-1:Don- D4-1:ald E4-1:had E4-1:a D4-2:farm, B4-1:E- B4-1:I A4-1:E- A4-1:I G4-3:O. D4-1:And G4-1:on G4-1:his G4-1:farm D4-1:he E4-1:had E4-1:a D4-2:cow, B4-1:E- B4-1:I A4-1:E- A4-1:I G4-3:O. D4-0.5:With D4-0.5:a G4-1:moo G4-1:moo G4-2:here, D4-0.5:and D4-0.5:a G4-1:moo G4-1:moo G4-2:there, G4-0.5:here G4-0.5:a G4-1:moo, G4-0.5:there G4-0.5:a G4-1:moo, G4-0.5:ev- G4-0.5:ery- G4-0.5:where G4-0.5:a G4-1:moo G4-1:moo! G4-1:Old G4-1:Mac- G4-1:Don- D4-1:ald E4-1:had E4-1:a D4-2:farm, B4-1:E- B4-1:I A4-1:E- A4-1:I G4-3:O.`,
  `title: London Bridge Is Falling Down
bpm: 120
G4-1.5:Lon- A4-0.5:don G4-1:Bridge F4-1:is E4-1:fall- F4-1:ing G4-2:down, D4-1:fall- E4-1:ing F4-2:down, E4-1:fall- F4-1:ing G4-2:down. G4-1.5:Lon- A4-0.5:don G4-1:Bridge F4-1:is E4-1:fall- F4-1:ing G4-2:down, D4-2:my G4-2:fair E4-1:la- C4-3:dy.`,
  `title: Hot Cross Buns
bpm: 100
E4-1:Hot D4-1:cross C4-2:buns, E4-1:hot D4-1:cross C4-2:buns, C4-0.5:one C4-0.5:a C4-0.5:pen- C4-0.5:ny, D4-0.5:two D4-0.5:a D4-0.5:pen- D4-0.5:ny, E4-1:hot D4-1:cross C4-2:buns!`
];
function songNoteName(s) { return SONG_NAMES[((s % 12) + 12) % 12]; }
/* Text to a song: "title:", "bpm:", then NOTE-BEATS:syllable items. Anything
   it cannot read is skipped, so a chatty AI reply still works. */
function songParse(text) {
  const t = String(text || '');
  const title = (t.match(/title\s*:\s*(.+)/i) || [])[1];
  const bpm = Number((t.match(/bpm\s*:\s*(\d+(?:\.\d+)?)/i) || [])[1]) || 100;
  const notes = [];
  t.replace(/(?:^|\s)(R|[A-Ga-g][#b♯♭]?\d)(?:-(\d+(?:\.\d+)?|\.\d+))?(?::(\S+))?(?=\s|$)/g, (all, n, b, syl) => {
    if (notes.length >= SONG_MAX_NOTES) return all;
    let s = null;
    if (!/^r$/i.test(n)) {
      const m = n.match(/^([A-Ga-g])([#b♯♭]?)(\d)$/);
      if (!m) return all;
      s = SONG_NOTE[m[1].toUpperCase()] + (m[2] === '#' || m[2] === '♯' ? 1 : m[2] ? -1 : 0) + (Number(m[3]) - 4) * 12;
      if (s < -24 || s > 36) return all;
    }
    const beats = Math.max(0.125, Math.min(8, Number(b) || 1));
    notes.push([s, beats, cleanText(syl || '').slice(0, 16)]);
    return all;
  });
  if (!notes.some(x => x[0] !== null)) return null;
  return { name: clipText(cleanText(title || 'New song'), 40, 80).trim() || 'New song', bpm: Math.max(40, Math.min(220, bpm)), notes };
}
/* A song that came over the call: checked like anything else from outside. */
function songClean(m) {
  if (!m || !Array.isArray(m.notes) || !m.notes.length || m.notes.length > SONG_MAX_NOTES) return null;
  const notes = [];
  for (const x of m.notes) {
    if (!Array.isArray(x)) return null;
    const s = x[0] === null ? null : Math.round(Number(x[0]));
    if (s !== null && !(s >= -24 && s <= 36)) return null;
    notes.push([s, Math.max(0.125, Math.min(8, Number(x[1]) || 1)), cleanText(String(x[2] || '')).slice(0, 16)]);
  }
  return { name: clipText(cleanText(String(m.name || 'Song')), 40, 80).trim() || 'Song', bpm: Math.max(40, Math.min(220, Number(m.bpm) || 100)), notes };
}
function songbookLoad() {
  try { const l = JSON.parse(localStorage.getItem(SONGBOOK_KEY) || '[]'); return Array.isArray(l) ? l.map(songClean).filter(Boolean) : []; } catch (e) { return []; }
}
function songbookKeep(list) {
  try { localStorage.setItem(SONGBOOK_KEY, JSON.stringify(list.slice(0, 40))); return true; } catch (e) { toast('No room to save on this phone', 3000); return false; }
}
function songsAll() { return SONGS_BUILTIN.map(songParse).filter(Boolean).map(s => Object.assign(s, { builtIn: true })).concat(songbookLoad()); }
/* The instrument a song is played on: Ping's, if it plays notes; else piano. */
function songInstrument() {
  const k = pingKindInfo(pingKind);
  return k.base ? k.id : 'piano';
}
/* The nearest of Ping's six notes to a pitch, for phones from before songs. */
function songPentaIndex(s) {
  const r = ((s % 12) + 12) % 12;
  let best = 0;
  PENTA.forEach((p, i) => { if (Math.abs(p - r) < Math.abs(PENTA[best] - r)) best = i; });
  return best;
}

var songRun = null, songSeq = 0;
/* Who plays which pitch: the song's pitches low to high, dealt out in turn. */
function songParts(song, of) {
  const pitches = [...new Set(song.notes.map(x => x[0]).filter(s => s !== null))].sort((a, b) => a - b);
  const owner = {};
  const n = Math.max(1, Math.min(of, pitches.length));
  pitches.forEach((p, i) => { owner[p] = i % n; });
  return owner;
}
/* Start a song for everyone in the call. Each linked phone is told its part
   (a part each, this phone first); "sing" needs no parts. */
function songStart(song, mode) {
  audio();
  const links = [];
  if (primaryUp()) links.push(null);
  extras.forEach(x => { if (x.joined && x.dc && x.dc.readyState === 'open') links.push(x); });
  const of = 1 + links.length;
  const k = songInstrument();
  const id = Date.now().toString(36) + (++songSeq);
  const base = { t: 'song', id, name: song.name, bpm: song.bpm, notes: song.notes, k, mode, of, in: 3200, from: myName };
  links.forEach((x, i) => {
    const m = Object.assign({}, base, { part: i + 1 });
    if (x) sendTo(x, m); else sendCtl(m);
  });
  openSongs(false);
  songBegin(song, { id, k, mode, part: 0, of, delay: 3200, by: 'You' });
}
function songMsg(m, who) {
  if (m.t === 'songstop') { if (songRun && songRun.id === String(m.id || '')) songEnd(true, who + ' stopped the song'); return; }
  const song = songClean(m);
  if (!song) return;
  const k = PING_KINDS.find(x => x.id === m.k && x.base) ? m.k : 'piano';
  const of = Math.max(1, Math.min(32, Number(m.of) || 1));
  const part = Math.max(0, Math.min(of - 1, Number(m.part) || 0));
  audio();
  songBegin(song, { id: String(m.id || ''), k, mode: m.mode === 'sing' ? 'sing' : 'play', part, of, delay: Math.max(800, Math.min(6000, Number(m.in) || 3000)), by: who });
}
function songBegin(song, o) {
  songEnd(false);
  const beatMs = 60000 / song.bpm;
  const starts = [];
  let b = 0;
  song.notes.forEach(x => { starts.push(b); b += x[1]; });
  const owner = songParts(song, o.of);
  const mine = new Set();
  if (o.mode === 'play') song.notes.forEach((x, i) => { if (x[0] !== null && owner[x[0]] === o.part) mine.add(i); });
  /* The words: lines end after , . ; ! ? and syllables ending in - join. */
  const lineOf = [], lines = [[]];
  song.notes.forEach((x, i) => {
    lineOf.push(lines.length - 1);
    if (x[2]) { lines[lines.length - 1].push(i); if (/[,.;!?]$/.test(x[2]) && i < song.notes.length - 1) lines.push([]); }
  });
  songRun = {
    id: o.id, song, k: o.k, mode: o.mode, part: o.part, of: o.of, by: o.by,
    beatMs, starts, total: b, mine, played: new Set(), heard: new Set(), lineOf, lines,
    t0: performance.now() + o.delay, timers: [], raf: 0, done: false, hits: 0, lineShown: -1
  };
  /* Sing along: the tune plays itself, quietly, on every phone. */
  if (o.mode === 'sing') {
    song.notes.forEach((x, i) => {
      if (x[0] === null) return;
      songRun.timers.push(setTimeout(() => { playInstrument(o.k, songPentaIndex(x[0]), undefined, false, x[0]); if (songRun) songRun.heard.add(i); }, o.delay + starts[i] * beatMs));
    });
  }
  /* A count-in: three soft ticks before the first note. */
  [3, 2, 1].forEach(n => {
    const at = o.delay - n * beatMs;
    if (at > 0) songRun.timers.push(setTimeout(() => songTick(n === 1), at));
  });
  songRun.timers.push(setTimeout(() => songEnd(true), o.delay + b * beatMs + 1800));
  const lane = $('songLane');
  if (lane) lane.hidden = false;
  if ($('songName')) $('songName').textContent = song.name;
  const pitches = [...new Set([...mine].map(i => song.notes[i][0]))].sort((a, c) => a - c);
  if ($('songPart')) {
    $('songPart').textContent = o.mode === 'sing'
      ? '\u{1F3A4} Sing along' + (mode === 'hold' ? ': hold talk to sing' : '')
      : pitches.length ? 'Tap when lit: ' + pitches.map(songNoteName).join(' ') : '\u{1F3A4} No notes for you: sing!';
  }
  ui.ping.classList.toggle('songmode', o.mode === 'play' && mine.size > 0);
  stg.pinnedAt = Date.now();
  stageShow('music');
  if (o.by && o.by !== 'You') toast('\u{1F3B6} ' + o.by + ' started ' + song.name, 2600);
  songRun.raf = requestAnimationFrame(songFrame);
}
function songTick(last) {
  const ctx = audio();
  if (!ctx || speakerOff) return;
  const t = ctx.currentTime + 0.005, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = last ? 1320 : 990;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.18, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + 0.1);
}
function songEnd(show, why) {
  const r = songRun;
  if (!r) return;
  songRun = null;
  r.timers.forEach(clearTimeout);
  cancelAnimationFrame(r.raf);
  ui.ping.classList.remove('songmode', 'cue');
  if ($('songLane')) $('songLane').classList.remove('cue');
  updatePingBtn();
  const lane = $('songLane');
  if (!lane) return;
  if (show && !why && r.mode === 'play' && r.mine.size) {
    if ($('songPart')) $('songPart').textContent = '\u{1F389} Well played! ' + r.hits + ' of ' + r.mine.size + ' notes';
    setTimeout(() => { if (!songRun) lane.hidden = true; }, 3500);
  } else {
    lane.hidden = true;
    if (why) toast(why, 2200);
  }
}
/* A tap on the song (or Ping) plays this phone's note nearest the beat. */
if ($('songLane')) $('songLane').addEventListener('pointerdown', e => {
  if (!songRun || songRun.mode !== 'play' || !songRun.mine.size || e.target.closest('button')) return;
  e.preventDefault();
  audio();
  songTap();
});
function songTap() {
  const r = songRun;
  if (!r) return;
  const b = (performance.now() - r.t0) / r.beatMs;
  let best = -1, gap = 1e9;
  r.mine.forEach(i => {
    if (r.played.has(i)) return;
    const d = b - r.starts[i];
    if (d < -0.75 || d > Math.max(0.6, r.song.notes[i][1] * 0.8)) return;
    if (Math.abs(d) < gap) { gap = Math.abs(d); best = i; }
  });
  pingRipple('note');
  if (best < 0) return;
  r.played.add(best);
  if (gap < 0.35) r.hits++;
  const s = r.song.notes[best][0];
  const n = songPentaIndex(s);
  playInstrument(r.k, n, 'You', true, s);
  noteGlow('', r.k, true);
  if (anyLinkOpen()) sendAll({ t: 'note', k: r.k, n, s });
}
/* Someone else's note: light it up in the lane. */
function songHeard(s) {
  const r = songRun;
  if (!r || typeof s !== 'number') return;
  const b = (performance.now() - r.t0) / r.beatMs;
  let best = -1, gap = 1e9;
  r.song.notes.forEach((x, i) => {
    if (x[0] !== s || r.heard.has(i) || r.mine.has(i)) return;
    const d = Math.abs(b - r.starts[i]);
    if (d < 2 && d < gap) { gap = d; best = i; }
  });
  if (best >= 0) r.heard.add(best);
}
function songFrame() {
  const r = songRun;
  if (!r) return;
  r.raf = requestAnimationFrame(songFrame);
  const c = $('songCanvas');
  if (!c || c.offsetParent === null) return;
  const { w, h, d } = fitCanvas(c);
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  const b = (performance.now() - r.t0) / r.beatMs;
  const ppb = w / 7, nowX = w * 0.2;
  const ss = r.song.notes.map(x => x[0]).filter(s => s !== null);
  const lo = Math.min(...ss), hi = Math.max(...ss);
  const top = 6 * d, bot = h - 6 * d;
  const yOf = s => hi === lo ? (top + bot) / 2 : bot - (s - lo) / (hi - lo) * (bot - top);
  const bh = Math.max(6 * d, Math.min(14 * d, (bot - top) / Math.max(4, hi - lo + 1) * 1.6));
  /* The "now" line. */
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.fillRect(nowX - d, 0, 2 * d, h);
  r.song.notes.forEach((x, i) => {
    if (x[0] === null) return;
    const x0 = nowX + (r.starts[i] - b) * ppb;
    const len = Math.max(4 * d, x[1] * ppb - 4 * d);
    if (x0 + len < 0 || x0 > w) return;
    const mine = r.mine.has(i);
    const done = r.played.has(i) || r.heard.has(i);
    const y = yOf(x[0]) - bh / 2;
    g.fillStyle = mine ? (done ? '#ffd27a' : 'rgba(240,168,48,0.9)') : (done ? 'rgba(160,240,225,0.95)' : 'rgba(79,182,163,0.45)');
    if (mine && !done && Math.abs(b - r.starts[i]) < 0.35) { g.shadowColor = '#f0a830'; g.shadowBlur = 14 * d; }
    g.beginPath();
    if (g.roundRect) g.roundRect(x0, y, len, bh, bh / 2); else g.rect(x0, y, len, bh);
    g.fill();
    g.shadowBlur = 0;
    if (mine && len > 16 * d) {
      g.fillStyle = '#1a1206';
      g.font = '700 ' + Math.round(bh * 0.72) + 'px system-ui, sans-serif';
      g.textBaseline = 'middle';
      g.fillText(songNoteName(x[0]), x0 + 4 * d, y + bh / 2 + d * 0.5);
    }
  });
  /* The count-in, big. */
  if (b < 0) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = '800 ' + Math.round(42 * d) + 'px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(Math.min(3, Math.ceil(-b))), w / 2, h / 2);
    g.textAlign = 'start';
  }
  /* Ping lights up when one of this phone's notes is due. */
  let cue = false;
  r.mine.forEach(i => { if (!r.played.has(i) && b - r.starts[i] > -0.3 && b - r.starts[i] < 0.3) cue = true; });
  ui.ping.classList.toggle('cue', cue);
  $('songLane').classList.toggle('cue', cue);
  /* The words: the line being sung, the syllable now in bright. */
  let cur = -1;
  r.song.notes.forEach((x, i) => { if (r.starts[i] <= b + 0.05) cur = i; });
  const li = cur < 0 ? 0 : r.lineOf[cur];
  const box = $('songLyrics');
  if (box && (li !== r.lineShown || cur !== r.cur)) {
    r.cur = cur;
    if (li !== r.lineShown) {
      r.lineShown = li;
      box.innerHTML = '';
      [li, li + 1].forEach((L, row) => {
        const line = document.createElement('div');
        line.className = 'sl-line' + (row ? ' next' : '');
        (r.lines[L] || []).forEach(i => {
          const sp = document.createElement('span');
          const syl = r.song.notes[i][2];
          sp.textContent = syl.replace(/-$/, '') + (/-$/.test(syl) ? '' : ' ');
          sp.dataset.i = i;
          if (r.mine.has(i)) sp.className = 'mine';
          line.append(sp);
        });
        box.append(line);
      });
      if (!box.textContent.trim()) box.textContent = '♪';
    }
    box.querySelectorAll('.sl-line:first-child span').forEach(sp => {
      const i = Number(sp.dataset.i);
      sp.classList.toggle('sung', i < cur);
      sp.classList.toggle('now', i === cur);
    });
  }
}
if ($('btnSongStop')) $('btnSongStop').onclick = () => {
  const r = songRun;
  if (!r) { if ($('songLane')) $('songLane').hidden = true; return; }
  if (anyLinkOpen()) sendAll({ t: 'songstop', id: r.id });
  songEnd(false);
};

/* Adding a song: name it, let an AI chat write the notes from Girgir's
   prompt (Ask Claude opens it ready; Copy works with any AI), paste the
   answer back. */
function songPrompt(name) {
  return 'Write the melody and words of the song "' + (name || 'Twinkle Twinkle Little Star') + '" for the Girgir app. ' +
    'Reply with only this, no other text:\n' +
    'title: <the song name>\nbpm: <tempo, 60 to 180>\n' +
    'then every note of the main tune, separated by spaces, each written NOTE-BEATS:syllable. ' +
    'NOTE is a letter A to G, an optional # or b, and the octave (from G3 to C6), or R for a rest. ' +
    'BEATS is how long it lasts in quarter notes (1, 0.5, 1.5, 2...). The syllable is the bit of the words sung on that note; ' +
    'end it with - when the word carries on to the next note, and keep the commas and full stops at the ends of lines. ' +
    'Example: C4-1:Twin- C4-1:kle G4-1:twin- G4-1:kle A4-1:lit- A4-1:tle G4-2:star,\n' +
    'Keep it under 300 notes.';
}
function openSongAdd(on) {
  const sh = $('songAddSheet');
  if (!sh) return;
  sh.hidden = !on;
  if (!on) return;
  $('songAddName').value = '';
  $('songAddText').value = '';
  $('songAddNote').textContent = '';
}
if ($('btnSongAdd')) $('btnSongAdd').onclick = () => openSongAdd(true);
if ($('btnSongAddClose')) $('btnSongAddClose').onclick = () => openSongAdd(false);
if ($('songAddSheet')) $('songAddSheet').addEventListener('click', e => { if (e.target === $('songAddSheet')) openSongAdd(false); });
if ($('btnSongAskAi')) $('btnSongAskAi').onclick = () => {
  const p = songPrompt($('songAddName').value.trim());
  try { if (navigator.clipboard) navigator.clipboard.writeText(p).catch(() => {}); } catch (e) { /* no clipboard */ }
  window.open('https://claude.ai/new?q=' + encodeURIComponent(p), '_blank', 'noopener');
};
if ($('btnSongCopy')) $('btnSongCopy').onclick = async () => {
  const p = songPrompt($('songAddName').value.trim());
  try { await navigator.clipboard.writeText(p); $('songAddNote').textContent = '✓ Copied. Paste it into any AI chat, then paste its answer below.'; }
  catch (e) { $('songAddText').value = p; $('songAddNote').textContent = 'Copy the text below into an AI chat, then replace it with the answer.'; }
};
if ($('btnSongSave')) $('btnSongSave').onclick = () => {
  const s = songParse($('songAddText').value);
  if (!s) { $('songAddNote').textContent = 'No notes found. Paste the AI’s answer (lines like C4-1:Twin-).'; return; }
  const typed = cleanText($('songAddName').value.trim());
  if (typed && s.name === 'New song') s.name = clipText(typed, 40, 80);
  const list = songbookLoad();
  list.unshift(s);
  if (songbookKeep(list)) { openSongAdd(false); openSongs(true); toast('Added: ' + s.name + ' (' + s.notes.length + ' notes)', 2200); }
};

/* The middle of the call bar: the Morse key on the voice screen, the talk
   button on the Morse screen. Swiping it up switches screens; the lever
   beside it shows that, and tapping the lever switches too. */
function morseScreen() { return !ui.callKeyer.hidden || pulseBig; }
/* Pulse big (0.98 / 0.45): Pulse takes the console's place; the middle
   button talks meanwhile (as on the Morse screen). ⤢ / ⤡ on Pulse's tab
   row, or a swipe up on the middle button, switch back. Not kept between
   calls. */
var pulseBig = false;
function setPulseBig(on) {
  pulseBig = !!on && ui.callKeyer.hidden;
  ui.views.live.classList.toggle('pulse-big', pulseBig);
  const b = $('btnPulseSize');
  if (b) {
    b.innerHTML = pulseBig
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    b.setAttribute('aria-pressed', String(pulseBig));
    b.setAttribute('aria-label', pulseBig ? 'Make Pulse smaller' : 'Make Pulse bigger');
  }
  updateBarMain();
  if (typeof stageShow === 'function' && stg.tab) stageShow(stg.tab);
}
var barFaceKey = '';
function updateBarMain() {
  const b = $('barMain');
  if (!b) return;
  const m = morseScreen();
  b.classList.toggle('as-talk', m);
  b.classList.toggle('live', m && live);
  b.classList.toggle('muted', m && mode === 'open' && openMuted);
  const label = !m ? 'MORSE' : mode === 'open' ? (openMuted ? 'MUTED' : 'FREE') : live ? 'LIVE' : 'PTT';
  const key = (m ? 't' : 'k') + label;
  if (key !== barFaceKey) {
    barFaceKey = key;
    $('barMainFace').innerHTML = m
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg><small>' + label + '</small>'
      : '<b>\u00b7\u2013</b><small>MORSE</small>';
    b.setAttribute('aria-label', m
      ? 'Talk (' + (mode === 'open' ? 'Hands-free' : 'PTT') + '). Swipe up for the voice screen'
      : 'Morse key: tap for a dot, hold for a dash. Swipe up for the Morse screen');
  }
  if ($('leverText')) $('leverText').textContent = m ? 'Voice' : 'Morse';
  ui.btnMorse.setAttribute('aria-label', m
    ? 'Switch to the voice screen (or swipe the middle button up)'
    : 'Switch to the Morse screen (or swipe the middle button up)');
}
function switchCallScreen() {
  if (pulseBig) setPulseBig(false);
  openCallKeyer(ui.callKeyer.hidden, true);
  ui.btnMorse.classList.remove('shift');
  void ui.btnMorse.offsetWidth;
  ui.btnMorse.classList.add('shift');
  setTimeout(() => ui.btnMorse.classList.remove('shift'), 450);
}
(function bindBarMain() {
  const b = $('barMain');
  if (!b) return;
  let startY = 0, active = false, asTalk = false;
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch (err) {}
    startY = e.clientY;
    active = true;
    asTalk = morseScreen();
    audio();
    if (asTalk) talkDown();
    else if (callKeyer) { callKeyer.keyDown(); stageShow('morse', true); }
    b.classList.add('pressed');
  });
  b.addEventListener('pointermove', e => {
    if (!active || startY - e.clientY < 40) return;
    active = false;
    b.classList.remove('pressed');
    if (asTalk) talkRelease('swipe');
    else if (callKeyer) callKeyer.keyCancel();
    if (pulseBig) setPulseBig(false); else switchCallScreen();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => b.addEventListener(type, () => {
    if (!active) return;
    active = false;
    b.classList.remove('pressed');
    if (asTalk) talkRelease(type);
    else if (callKeyer) callKeyer.keyUp();
  }));
})();

/* Talk button. Hold mode must treat every possible interruption as a release,
   or the microphone can be left open without anyone noticing. */
ui.talk.addEventListener('contextmenu', e => e.preventDefault());
/* Shared by the big talk button and, on the Morse screen, the middle of the
   call bar. */
function talkDown() {
  /* A press is a user gesture, the moment iOS lets audio restart. */
  audio();
  if (mode === 'hold') setLive(true);
}
function talkRelease(type) {
  if (mode === 'hold') { setLive(false); return; }
  if (type !== 'pointerup') return;
  if (mode === 'latch') setLive(!live);
  else if (mode === 'open') { openMuted = !openMuted; setLive(!openMuted); updateTalk(); sendProfileSoon(); }
}
ui.talk.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { ui.talk.setPointerCapture(e.pointerId); } catch (err) {}
  talkDown();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
  ui.talk.addEventListener(type, () => talkRelease(type));
});

/* Ping has three strengths: a tap, a half-second hold for the urgent triple,
   and SOS - which needs either 15 seconds of holding, or a yes after five of them or ten quick
   jabs, so it cannot be set off by accident. */
const ALARM_HOLD_MS = 15000, SOS_ASK_MS = 5000;   // owner, 28 December: 15 s, asking from 5
const ALARM_TAPS = 10;
const ALARM_TAP_WINDOW = 5000;

var pingDownAt = 0;
function countRapidTap() {
  const now = Date.now();
  pingTaps = pingTaps.filter(t => now - t < ALARM_TAP_WINDOW);
  pingTaps.push(now);
  if (pingTaps.length >= ALARM_TAPS) {
    pingTaps = [];
    return true;
  }
  return false;
}

ui.ping.addEventListener('contextmenu', e => e.preventDefault());
ui.ping.addEventListener('pointerdown', e => {
  e.preventDefault();
  ui.ping.classList.add('pressed');
  if (songRun && songRun.mode === 'play' && songRun.mine.size) {
    /* In a song, Ping plays this phone's next note, wherever it is tapped. */
    audio();
    songTap();
    setTimeout(() => ui.ping.classList.remove('pressed'), 140);
    return;
  }
  if (pingKind !== 'ping') {
    /* An instrument: a note now, here and on every phone; held, it carries
       on the way the real one would (padStrike). */
    const r = ui.ping.getBoundingClientRect();
    const n = Math.max(0, Math.min(5, Math.floor((1 - (e.clientY - r.top) / r.height) * 6)));
    try { ui.ping.setPointerCapture(e.pointerId); } catch (err) {}
    audio();
    padStrike(e.pointerId, n, e.clientX - r.left, e.clientY - r.top, touchForce(e));
    setTimeout(() => ui.ping.classList.remove('pressed'), 140);
    return;
  }
  try { ui.ping.setPointerCapture(e.pointerId); } catch (err) {}
  urgentArmed = false;
  clearTimeout(holdTimer);
  clearTimeout(alarmTimer);
  holdTimer = setTimeout(() => { urgentArmed = true; sendPing(1); if (ui.ping.parentNode) ui.ping.parentNode.classList.add('urgent'); pingRipple('urgent'); }, 550);
  pingHoldOn(ui.ping);
  if (ui.ping.parentNode) { ui.ping.parentNode.classList.remove('urgent'); ui.ping.parentNode.classList.add('holding'); }
  alarmTimer = setTimeout(() => {
    urgentArmed = true;
    ui.ping.classList.remove('arming');
    if (sendPing(2)) pingSos(ui.ping);
  }, ALARM_HOLD_MS);
  ui.ping.classList.add('arming');
  pingDownAt = Date.now();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
  ui.ping.addEventListener(type, e => {
    padRelease(e.pointerId);
    ui.ping.classList.remove('pressed');
    if (ui.ping.parentNode) ui.ping.parentNode.classList.remove('holding', 'urgent');
    if (pingKind !== 'ping' || (songRun && songRun.mode === 'play' && songRun.mine.size)) return;
    clearTimeout(holdTimer);
    clearTimeout(alarmTimer);
    ui.ping.classList.remove('arming');
    if (!ui.ping.classList.contains('sos')) pingTipOff(urgentArmed ? 500 : 0);
    const held = pingDownAt ? Date.now() - pingDownAt : 0;
    pingDownAt = 0;
    if (held >= SOS_ASK_MS && held < ALARM_HOLD_MS) pingAskSos(ui.ping, sendPing);
    if (type === 'pointerup' && !urgentArmed) {
      if (countRapidTap()) pingAskSos(ui.ping, sendPing);
      else sendPing(0);
    }
    urgentArmed = false;
  });
});

