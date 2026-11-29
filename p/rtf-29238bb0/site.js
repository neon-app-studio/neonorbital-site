/* Run the Floor guide. MIT. No dependencies. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const capture = window.__capture === true; // set by tools/record-trailer.mjs only
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Reveal on scroll */
  const reveal = $$('.reveal');
  if (capture) {
    /* the recorder adds .in itself, scene by scene */
  } else if (reduce || !('IntersectionObserver' in window)) {
    reveal.forEach(el => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveal.forEach(el => io.observe(el));
  }

  /* Section highlight in the nav */
  const links = $$('.top nav a');
  const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(en => {
        const a = byId.get(en.target.id);
        if (a && en.isIntersecting) { links.forEach(l => l.removeAttribute('aria-current')); a.setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    byId.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* Tabs (WAI-ARIA pattern, arrow keys move between tabs) */
  $$('[data-tabs]').forEach(box => {
    const tabs = $$('[role="tab"]', box);
    const select = t => {
      tabs.forEach(x => {
        const on = x === t;
        x.setAttribute('aria-selected', on);
        x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        let n = null;
        if (k) n = tabs[(i + k + tabs.length) % tabs.length];
        if (e.key === 'Home') n = tabs[0];
        if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n); n.focus(); }
      });
    });
  });

  /* Floor board clip: play only when visible, never with reduced motion */
  const vid = $('#board-video');
  if (vid) {
    if (reduce || capture) { vid.controls = true; }
    else if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { if (en.isIntersecting) vid.play().catch(() => { vid.controls = true; }); else vid.pause(); }, { threshold: 0.4 }).observe(vid);
    }
  }

  /* The floor map: a packet travels the route, nodes light up as it arrives */
  const svg = $('#floor-svg');
  if (!svg) return;
  const P = { owner: [280, 58], lead: [280, 198], researcher: [92, 300], builder: [172, 396], reviewer: [388, 396], scribe: [468, 300] };
  const legs = [
    ['owner', 'lead', 'owner → lead: request, checked at G0'],
    ['lead', 'researcher', 'lead → researcher: assign, find the facts'],
    ['researcher', 'lead', 'researcher → lead: return, every claim sourced'],
    ['lead', 'builder', 'lead → builder: assign, scope and criteria'],
    ['builder', 'reviewer', 'builder → reviewer: evidence passes G2'],
    ['reviewer', 'lead', 'reviewer → lead: verdict at G3'],
    ['lead', 'scribe', 'lead → scribe: log the outcome'],
    ['scribe', 'lead', 'scribe → lead: the record is current'],
    ['lead', 'owner', 'lead → owner: ready for G4 approval']
  ];
  const SPEED = 0.16, DWELL = 520; // px per ms, ms resting inside a node
  let t = 0; const timeline = [];
  legs.forEach(([a, b, label]) => {
    const [x1, y1] = P[a], [x2, y2] = P[b];
    const move = Math.hypot(x2 - x1, y2 - y1) / SPEED;
    timeline.push({ a, b, label, start: t, depart: t + DWELL, arrive: t + DWELL + move });
    t += DWELL + move;
  });
  const TOTAL = t + DWELL;
  const tr = ([x, y]) => `translate(${x}px, ${y}px)`;
  const frames = [];
  timeline.forEach(s => {
    frames.push({ offset: s.start / TOTAL, transform: tr(P[s.a]), easing: 'linear' });
    frames.push({ offset: s.depart / TOTAL, transform: tr(P[s.a]), easing: 'cubic-bezier(.5,0,.3,1)' });
  });
  frames.push({ offset: timeline.at(-1).arrive / TOTAL, transform: tr(P.owner) });
  frames.push({ offset: 1, transform: tr(P.owner) });

  const packet = $('.packet:not(.trail)', svg), trail = $('.packet.trail', svg);
  const caption = $('#ticker');
  const legAt = ms => { const m = ((ms % TOTAL) + TOTAL) % TOTAL; return timeline.findLast(s => s.start <= m) || timeline[0]; };
  let lastLabel = '';
  const setTicker = ms => { const l = legAt(ms).label; if (l !== lastLabel) { caption.textContent = l; lastLabel = l; } };

  if (reduce || !packet.animate) {
    packet.style.transform = tr(P.lead); trail.style.display = 'none';
    caption.textContent = 'owner → lead → specialists → reviewer → lead → owner';
    return;
  }
  const anims = [];
  const opts = { duration: TOTAL, iterations: Infinity };
  anims.push(packet.animate(frames, opts));
  anims.push(trail.animate(frames, { ...opts, delay: 110 }));
  // node glow keyframes
  const arrivals = {};
  timeline.forEach(s => (arrivals[s.b] ||= []).push(s.arrive));
  Object.entries(arrivals).forEach(([id, times]) => {
    const rect = $(`.node[data-node="${id}"] rect`, svg);
    const base = getComputedStyle(rect);
    const off = { stroke: base.stroke, fill: base.fill };
    const on = { stroke: '#22d3ee', fill: '#0f2830' };
    const kf = [{ offset: 0, ...off }];
    times.forEach(a => {
      const s = Math.max(0, (a - 60) / TOTAL), p = a / TOTAL, e = Math.min(1, (a + 900) / TOTAL);
      kf.push({ offset: s, ...off }, { offset: p, ...on }, { offset: e, ...off });
    });
    kf.push({ offset: 1, ...off });
    anims.push(rect.animate(kf, opts));
  });

  let raf = 0;
  const loop = () => { setTicker(anims[0].currentTime || 0); raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(([en]) => {
    if (en.isIntersecting) { anims.forEach(a => a.play()); raf = requestAnimationFrame(loop); }
    else { anims.forEach(a => a.pause()); cancelAnimationFrame(raf); }
  });
  if (!capture) io.observe(svg);

  /* Hooks used by tools/record-trailer.mjs to capture exact frames */
  window.__floor = {
    total: TOTAL,
    seek(ms) { cancelAnimationFrame(raf); io.disconnect(); anims.forEach(a => { a.pause(); a.currentTime = ms; }); setTicker(ms); }
  };
})();
