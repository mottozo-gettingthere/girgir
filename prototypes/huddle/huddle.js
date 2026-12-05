/* Huddle: a voice room card, in plain JS (no React, no framer-motion).

   Join and your orb pops in beside theirs, the others shuffle up to make
   room, and a small wave plays in the middle of whoever is talking. Leave
   and the room closes up again.

   Ported from the idea of Bencho's "Huddle" block (bencho.dev). Written
   from scratch for Girgir: the row moves with a FLIP animation on the Web
   Animations API, and the spring is a precomputed CSS linear() easing, so
   nothing runs between moves (kind to the battery).

   Use:  const room = Huddle(document.getElementById('x'), { people: [...] });
         room.join(); room.leave(); room.mute(true); room.destroy(); */
(function (global) {
  'use strict';

  /* ── the spring (stiffness 500, damping 18, mass 1: the lively one) ── */
  var SPRING = { k: 500, c: 18, m: 1 };
  var SPRING_MS = 700;

  function springSamples(n) {
    var w0 = Math.sqrt(SPRING.k / SPRING.m);
    var z = SPRING.c / (2 * Math.sqrt(SPRING.k * SPRING.m));
    var wd = w0 * Math.sqrt(1 - z * z);
    var out = [];
    for (var i = 0; i <= n; i++) {
      var t = (i / n) * (SPRING_MS / 1000);
      var y = 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
      out.push(i === n ? 1 : Math.round(y * 1000) / 1000);
    }
    return out;
  }

  var HAS_LINEAR = !!(global.CSS && CSS.supports && CSS.supports('animation-timing-function', 'linear(0, 1)'));
  var SPRING_EASE = HAS_LINEAR
    ? 'linear(' + springSamples(40).join(', ') + ')'
    : 'cubic-bezier(.34, 1.56, .64, 1)';   /* a close overshoot where linear() is missing */

  function calm() {
    return global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ── an orb: a gradient disc from a hue, or a photo if one is given ── */
  function orbBackground(hue) {
    return 'radial-gradient(circle at 30% 25%, hsl(' + (hue - 20) + ' 90% 68%), transparent 60%),' +
           'linear-gradient(145deg, hsl(' + hue + ' 88% 64%), hsl(' + (hue + 34) + ' 84% 58%))';
  }
  function hueOf(name) {
    var h = 0;
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return h;
  }

  var ICONS = {
    mic: '<svg viewBox="0 0 256 256" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M128 176a48.05 48.05 0 0 0 48-48V64a48 48 0 0 0-96 0v64a48.05 48.05 0 0 0 48 48Zm80-48a8 8 0 0 0-16 0 64 64 0 0 1-128 0 8 8 0 0 0-16 0 80.11 80.11 0 0 0 72 79.6V232a8 8 0 0 0 16 0v-24.4A80.11 80.11 0 0 0 208 128Z"/></svg>',
    muted: '<svg viewBox="0 0 256 256" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M213.92 210.62 51.92 34.62a8 8 0 1 0-11.84 10.76L80 88.8V128a48 48 0 0 0 76.78 38.4l9.64 10.6A63.87 63.87 0 0 1 64 128a8 8 0 0 0-16 0 80.11 80.11 0 0 0 72 79.6V232a8 8 0 0 0 16 0v-24.4a79.6 79.6 0 0 0 38.52-15.24l32.56 35.82a8 8 0 1 0 11.84-10.76ZM176 128V64a48 48 0 0 0-93.5-15.2l93.46 102.8A48.13 48.13 0 0 0 176 128Zm32 0a8 8 0 0 1 16 0 79.7 79.7 0 0 1-8.47 35.8 8 8 0 0 1-14.31-7.1A63.8 63.8 0 0 0 208 128Z"/></svg>',
    more: '<svg viewBox="0 0 256 256" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="60" cy="128" r="20"/><circle cx="128" cy="128" r="20"/><circle cx="196" cy="128" r="20"/></svg>'
  };

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function Huddle(root, opts) {
    opts = opts || {};
    var title = opts.title || 'Huddle';
    var others = (opts.people || [{ name: 'Ines' }, { name: 'Tom' }]).slice();
    var you = opts.you || { name: 'You', hue: 22 };
    var every = opts.talkEveryMs || 1700;   /* a demo: who is talking changes by itself */
    var demoTalk = opts.demoTalk !== false;

    var joined = false, muted = false, talking = 0, timer = 0;
    var nodes = {};                           /* name -> element */

    root.classList.add('hdl');
    root.innerHTML = '';
    var head = el('div', 'hdl-head', '<span class="hdl-title"></span>');
    head.firstChild.textContent = title;
    var room = el('div', 'hdl-room');
    var keys = el('div', 'hdl-keys');
    var status = el('span', 'hdl-sr');          /* for screen readers: who is in */
    status.setAttribute('role', 'status');
    root.appendChild(head); root.appendChild(room); root.appendChild(keys); root.appendChild(status);

    function people() { return joined ? others.concat([you]) : others; }

    function makePerson(p) {
      var d = el('div', 'hdl-person');
      var orb = el('span', 'hdl-orb');
      if (p.face) {
        var img = new Image();
        img.src = p.face; img.alt = ''; img.width = 52; img.height = 52; img.draggable = false;
        orb.appendChild(img);
      } else {
        orb.style.background = orbBackground(p.hue != null ? p.hue : hueOf(p.name));
      }
      orb.appendChild(el('span', 'hdl-wave', '<i></i><i></i><i></i><i></i>'));
      orb.lastChild.setAttribute('aria-hidden', 'true');
      var nm = el('span', 'hdl-name'); nm.textContent = p.name;
      d.appendChild(orb); d.appendChild(nm);
      d._p = p;
      return d;
    }

    /* ── FLIP: measure, change, measure, play the difference ── */
    function rects() {
      var r = new Map();
      Object.keys(nodes).forEach(function (k) { r.set(k, nodes[k].getBoundingClientRect()); });
      return r;
    }
    function animateMove(node, from) {
      var to = node.getBoundingClientRect();
      var dx = from.left - to.left, dy = from.top - to.top;
      if (!dx && !dy) return;
      node.animate(
        [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
        { duration: SPRING_MS, easing: SPRING_EASE }
      );
    }

    function addPerson(p, animate) {
      var d = makePerson(p);
      nodes[p.name] = d;
      room.appendChild(d);
      if (animate && !calm()) {
        d.animate(
          [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }],
          { duration: SPRING_MS, easing: SPRING_EASE }
        );
      }
      return d;
    }

    function removePerson(name) {
      var d = nodes[name];
      if (!d) return;
      delete nodes[name];
      if (calm()) { d.remove(); return; }
      /* "pop the layout": lift it out where it stands so the others close
         up at once, then let it shrink away */
      var rr = d.getBoundingClientRect(), pr = room.getBoundingClientRect();
      d.style.position = 'absolute';
      d.style.left = (rr.left - pr.left) + 'px';
      d.style.top = (rr.top - pr.top) + 'px';
      d.style.width = rr.width + 'px';
      d.style.pointerEvents = 'none';
      var a = d.animate(
        [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.4)' }],
        { duration: 160, easing: 'ease-out', fill: 'forwards' }
      );
      a.onfinish = function () { d.remove(); };
    }

    function paintTalking() {
      var list = people();
      list.forEach(function (p, i) {
        var d = nodes[p.name];
        if (!d) return;
        d.toggleAttribute('data-talking', joined && talking === i);
        d.toggleAttribute('data-muted', joined && p === you && muted);
      });
    }

    function paintKeys() {
      keys.innerHTML = '';
      if (joined) {
        var m = el('button', 'hdl-go hdl-mute', '<span>' + (muted ? ICONS.muted : ICONS.mic) + '</span>');
        m.type = 'button';
        m.setAttribute('aria-pressed', String(muted));
        m.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
        if (muted) m.setAttribute('data-muted', '');
        m.onclick = function () { api.mute(!muted); };
        var more = el('button', 'hdl-go hdl-more', '<span>' + ICONS.more + '</span>');
        more.type = 'button';
        more.setAttribute('aria-label', 'More options');
        more.onclick = function () { if (opts.onMore) opts.onMore(); };
        keys.appendChild(m); keys.appendChild(more);
      }
      var go = el('button', 'hdl-go', '<span>' + (joined ? 'Leave' : 'Join huddle') + '</span>');
      go.type = 'button';
      if (joined) go.setAttribute('data-in', '');
      go.onclick = function () { joined ? api.leave() : api.join(); };
      keys.appendChild(go);
      root.toggleAttribute('data-live', joined);
    }

    /* who is talking only shows while you are in the room; while you are
       muted the wave never lands on you. Nothing runs until you join. */
    function startTalk() {
      stopTalk();
      if (!demoTalk) return;
      timer = setInterval(function () {
        if (document.hidden) return;              /* no work off screen */
        var me = others.length;
        var n = (talking + 1 + Math.floor(Math.random() * 2)) % (me + 1);
        if (muted && n === me) n = 0;
        talking = n;
        paintTalking();
      }, every);
    }
    function stopTalk() { if (timer) clearInterval(timer); timer = 0; }

    function change(fn) {
      var before = rects();
      fn();
      if (calm()) return;
      Object.keys(nodes).forEach(function (k) {
        var was = before.get(k);
        if (was) animateMove(nodes[k], was);
      });
    }

    var api = {
      join: function () {
        if (joined) return;
        joined = true; talking = 0;
        change(function () { addPerson(you, true); paintKeys(); });
        paintTalking(); startTalk();
        status.textContent = 'You joined the huddle';
        if (opts.onChange) opts.onChange({ joined: true });
      },
      leave: function () {
        if (!joined) return;
        joined = false; muted = false; talking = 0;
        stopTalk();
        change(function () { removePerson(you.name); paintKeys(); });
        paintTalking();
        status.textContent = 'You left the huddle';
        if (opts.onChange) opts.onChange({ joined: false });
      },
      mute: function (on) {
        if (!joined) return;
        muted = !!on;
        if (muted && talking === others.length) talking = 0;
        paintKeys(); paintTalking();
        status.textContent = muted ? 'Muted' : 'Unmuted';
        if (opts.onChange) opts.onChange({ joined: joined, muted: muted });
      },
      destroy: function () { stopTalk(); root.innerHTML = ''; root.classList.remove('hdl'); }
    };

    others.forEach(function (p) { addPerson(p, false); });
    paintKeys(); paintTalking();
    return api;
  }

  global.Huddle = Huddle;
})(window);
