/* Floor board. Reads window.FLOOR_BOARD (data.js), made by scripts/floorboard.py. MIT. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const capture = window.__capture === true; // set only by tools/record-board.mjs
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const LANES = ['owner', 'lead', 'researcher', 'builder', 'reviewer', 'scribe', 'shipped'];
  const STATUSES = ['active', 'blocked', 'escalated', 'parked', 'shipped'];
  const STEP_MS = 700;

  let data = window.FLOOR_BOARD;
  if (!data) { $('log-title').textContent = 'No data.js found. Run scripts/floorboard.py first.'; return; }
  let step = data.events.length - 1;
  let filter = 'all';
  let timer = 0;
  const cards = new Map(); // job id -> element

  const timeOf = ts => { const m = /T(\d\d:\d\d)/.exec(ts); return m ? m[1] : ts; };
  const zoneOf = ts => (/Z$|[+-]00:?00$/.test(ts) ? 'UTC' : (/([+-]\d\d:?\d\d)$/.exec(ts) || [, ''])[1]);
  const roleName = id => (data.roles.find(r => r.id === id) || { name: id }).name;
  const jobTitle = id => (data.jobs.find(j => j.id === id) || { title: '' }).title;

  /* State of every job at event index k: the last history entry at or before k. */
  function stateAt(k) {
    const out = [];
    for (const j of data.jobs) {
      let s = null;
      for (const h of j.history) { if (h.i <= k) s = h; else break; }
      if (s) {
        let note = '';
        for (const h of j.history) { if (h.i > k) break; if (h.note) note = h.note; }
        out.push({ id: j.id, title: j.title, ...s, note });
      }
    }
    return out;
  }
  const stoppedAt = k => { let s = null; for (const x of data.stops) { if (x.i <= k) s = x; } return s && s.stopped ? s : null; };

  /* Build the lanes once. */
  const lanesBox = $('lanes');
  const laneLists = {};
  for (const id of LANES) {
    const sec = el('section', 'lane'); sec.dataset.role = id;
    const hid = `lane-${id}`; sec.setAttribute('aria-labelledby', hid);
    const h = el('div', 'lane-h');
    const left = el('div');
    const h3 = el('h3', null, id === 'shipped' ? 'shipped' : id); h3.id = hid;
    left.append(h3);
    const role = data.roles.find(r => r.id === id);
    if (role && role.kind === 'human') left.append(el('span', 'lane-kind', 'human'));
    const c = el('span', 'count', '0');
    h.append(left, c);
    const ul = el('ul', 'cards');
    sec.append(h, ul); lanesBox.append(sec);
    laneLists[id] = { ul, count: c };
  }

  function makeCard(j) {
    const li = el('li'); li.dataset.job = j.id;
    const art = el('article', 'job'); art.setAttribute('aria-labelledby', `job-${j.id}`);
    const top = el('div', 'job-top');
    top.append(el('span', 'job-id', j.id), el('span', 'tag'));
    const h4 = el('h4', null, j.title); h4.id = `job-${j.id}`;
    const pips = el('ol', 'pips');
    for (const g of data.gates) { const p = el('li', null, g.id); p.dataset.g = g.id; pips.append(p); }
    art.append(top, h4, pips); li.append(art);
    return li;
  }

  function updateCard(li, j) {
    const art = li.firstChild;
    art.dataset.s = j.status;
    const tag = art.querySelector('.tag');
    tag.dataset.s = j.status;
    tag.textContent = '';
    if (j.status === 'escalated') tag.append(el('span', 'sr-only', 'escalated to '), document.createTextNode(j.level));
    else tag.textContent = j.status;
    const pips = art.querySelector('.pips');
    const words = [];
    for (const p of pips.children) {
      const r = j.gates[p.dataset.g] || 'none';
      p.dataset.r = r;
      words.push(`${p.dataset.g} ${r === 'none' ? 'not checked' : r === 'pass' ? 'passed' : 'failed'}`);
    }
    pips.setAttribute('aria-label', `Gates: ${words.join(', ')}`);
  }

  function render(animate = true) {
    const k = step;
    const ev = data.events[k];
    const jobs = stateAt(k);
    const motion = animate && !reduce;

    // FLIP: remember where every card is before moving it.
    const before = new Map();
    if (motion) cards.forEach((li, id) => before.set(id, li.getBoundingClientRect()));

    const seen = new Set();
    const perLane = Object.fromEntries(LANES.map(l => [l, []]));
    for (const j of jobs) perLane[j.holder || 'shipped'].push(j);
    for (const lane of LANES) {
      const { ul, count } = laneLists[lane];
      const list = perLane[lane];
      list.forEach(j => {
        seen.add(j.id);
        let li = cards.get(j.id);
        if (!li) { li = makeCard(j); cards.set(j.id, li); }
        updateCard(li, j);
        ul.append(li);
      });
      ul.querySelectorAll('.empty').forEach(n => n.remove());
      if (!list.length) ul.append(el('li', 'empty', 'No jobs'));
      count.textContent = list.length;
      count.append(el('span', 'sr-only', list.length === 1 ? ' job' : ' jobs'));
    }
    cards.forEach((li, id) => { if (!seen.has(id)) { li.remove(); cards.delete(id); } });

    if (motion) {
      cards.forEach((li, id) => {
        const a = before.get(id), b = li.getBoundingClientRect();
        if (!a) { li.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2,.7,.2,1)' }); return; }
        const dx = a.left - b.left, dy = a.top - b.top;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          li.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,.7,.2,1)' });
        }
      });
      const hot = ev && ev.job && cards.get(ev.job);
      if (hot) {
        const amber = ev.type === 'escalated' || ev.type === 'blocked' || ev.result === 'fail';
        const ring = amber ? 'rgba(251,191,36,.55)' : 'rgba(34,211,238,.55)';
        hot.firstChild.animate([{ boxShadow: `0 0 0 0 ${ring}` }, { boxShadow: `0 0 0 6px rgba(0,0,0,0)` }], { duration: 900, easing: 'ease-out' });
      }
    }

    // Stats
    for (const s of STATUSES) $(`n-${s}`).textContent = jobs.filter(j => j.status === s).length;

    // Stop the line
    const stop = stoppedAt(k);
    $('stopbar').hidden = !stop;
    if (stop) $('stop-note').textContent = stop.note || '';

    // Now
    $('step').max = data.events.length - 1;
    $('step').value = k;
    $('now-count').textContent = `Event ${k + 1} of ${data.events.length}`;
    $('now-time').textContent = ev ? `${timeOf(ev.ts)} ${zoneOf(ev.ts)}` : '';
    const nt = $('now-text'); nt.textContent = '';
    if (ev) {
      if (ev.job) { nt.append(el('span', 'j', ev.job), document.createTextNode(jobTitle(ev.job)), el('span', 'sep', '·')); }
      nt.append(document.createTextNode(ev.summary));
    }
    $('step').setAttribute('aria-valuetext', ev ? `Event ${k + 1}: ${ev.summary}` : '');

    renderAttention(jobs);
    renderTimeline(k);
  }

  function renderAttention(jobs) {
    const box = $('attention'); box.textContent = '';
    const need = jobs.filter(j => ['escalated', 'blocked', 'parked'].includes(j.status) || Object.values(j.gates).includes('fail'));
    const rank = { escalated: 0, blocked: 1, active: 2, parked: 3 };
    need.sort((a, b) => rank[a.status] - rank[b.status]);
    $('att-count').textContent = need.length;
    if (!need.length) { box.append(el('li', 'att-none', 'Nothing stuck right now.')); return; }
    for (const j of need) {
      const li = el('li');
      const failed = Object.entries(j.gates).filter(([, r]) => r === 'fail').map(([g]) => g);
      const label = j.status === 'escalated' ? j.level : j.status === 'active' ? `${failed.join(', ')} failed` : j.status;
      const tag = el('span', 'tag', label); tag.dataset.s = j.status === 'active' ? 'blocked' : j.status;
      const t = el('span', 'att-job'); t.append(el('b', null, j.id), document.createTextNode(j.title));
      const where = j.holder ? `With ${j.holder}` : 'Shipped';
      li.append(tag, t, el('span', 'att-meta', j.note ? `${where}. ${j.note}` : where));
      box.append(li);
    }
  }

  function typeChip(ev) {
    if (ev.type === 'handoff') return ['handoff', ev.kind];
    if (ev.type === 'gate') return [ev.result === 'fail' ? 'gate-fail' : 'gate', `${ev.gate} ${ev.result}`];
    if (ev.type === 'escalated') return ['esc', ev.level];
    if (ev.type === 'resolved') return ['gate', 'resolved'];
    if (ev.type === 'blocked') return ['esc', 'blocked'];
    if (ev.type === 'unblocked') return ['gate', 'unblocked'];
    if (ev.type === 'shipped') return ['ship', 'shipped'];
    if (ev.type === 'stop_line') return ['stop', 'stop'];
    if (ev.type === 'restart') return ['gate', 'restart'];
    return ['new', 'new job'];
  }
  const matches = ev => filter === 'all' || (filter === 'handoff' && ev.type === 'handoff') || (filter === 'gate' && ev.type === 'gate') ||
    (filter === 'esc' && ['escalated', 'resolved', 'blocked', 'unblocked', 'stop_line', 'restart'].includes(ev.type));

  function renderTimeline(k) {
    const box = $('timeline'); box.textContent = '';
    const list = data.events.slice(0, k + 1).filter(matches).reverse();
    box.start = list.length;
    for (const ev of list) {
      const li = el('li'); if (ev.i === k) li.className = 'is-now';
      const [t, label] = typeChip(ev);
      const chip = el('span', 'tl-type', label); chip.dataset.t = t;
      const body = el('span', 'tl-body');
      if (ev.job) body.append(el('b', null, ev.job));
      body.append(document.createTextNode(ev.job ? `${jobTitle(ev.job)}: ${ev.summary}` : ev.summary));
      if (ev.note) body.append(el('span', 'tl-note', ev.note));
      const time = el('time', 'tl-time', timeOf(ev.ts)); time.dateTime = ev.ts;
      li.append(time, chip, body);
      box.append(li);
    }
  }

  /* Replay */
  const playBtn = $('play');
  function stop() { clearInterval(timer); timer = 0; playBtn.setAttribute('aria-pressed', 'false'); $('play-label').textContent = 'Replay'; }
  function play() {
    if (step >= data.events.length - 1) { step = 0; render(); }
    playBtn.setAttribute('aria-pressed', 'true'); $('play-label').textContent = 'Pause';
    timer = setInterval(() => { if (step >= data.events.length - 1) return stop(); step++; render(); }, STEP_MS);
  }
  playBtn.addEventListener('click', () => (timer ? stop() : play()));
  $('step').addEventListener('input', e => { stop(); step = +e.target.value; render(false); });
  document.querySelectorAll('.chip-btn').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.f;
    document.querySelectorAll('.chip-btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderTimeline(step);
  }));

  /* Header */
  $('log-title').textContent = data.title;
  $('sample-pill').hidden = !data.sample;
  $('sample-note').hidden = !data.sample;

  /* Live: when served over http, reload data.json every 5 seconds. */
  if (!capture && location.protocol.startsWith('http')) {
    $('live-pill').classList.add('is-live');
    $('live-text').textContent = 'Live, checks every 5 s';
    setInterval(async () => {
      try {
        const r = await fetch('data.json', { cache: 'no-store' });
        if (!r.ok) return;
        const next = await r.json();
        if (next.events.length === data.events.length) return;
        const atEnd = step >= data.events.length - 1 && !timer;
        data = next;
        if (atEnd) step = data.events.length - 1;
        render();
      } catch { /* keep the last good data */ }
    }, 5000);
  } else {
    $('live-text').textContent = 'Static file';
  }

  render(false);

  window.__board = { steps: data.events.length, setStep(k) { stop(); step = k; render(true); } };
})();
