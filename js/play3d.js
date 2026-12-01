// THRESHOLD — first-person play: walk the district, talk to people, choose where to spend your time.
// Wraps the same engine calls as text mode (SG.view / SG.choose / SG.focusList / SG.doFocus).
window.SG = window.SG || {};
SG.play3d = (function () {
  'use strict';
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TOD = [8.5, 13, 17.4, 20.6, 7.2, 15, 18.6, 22];
  let W = null, ui = null, G = null, stage = '', scene = null, marks = [], on3d = true, shown = false, toastT = 0;
  const view = () => $('#view'), dlg = () => $('#dlg');

  function init(api) {
    ui = api; W = new SG.World3D($('#v3d')); if (!W.ok) { on3d = false; return false; }
    W.onStep = () => SG.audio.step();
    try { if (localStorage.getItem('threshold.text') === '1') on3d = false; } catch (e) { /* no storage */ }
    addEventListener('keydown', e => {
      if (!shown || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.code === 'KeyE' && W.enabled && W.near) { e.preventDefault(); use(W.near); }
      else if (e.code === 'KeyF' && stage === 'focus') { e.preventDefault(); menu(null); }
      else if (e.code === 'Enter' && !dlg().hidden) { const b = dlg().querySelector('button.primary:not([disabled])'); if (b) { e.preventDefault(); b.click(); } }
      else if (e.code === 'Escape' && stage === 'menu') focus();
      else if (e.code === 'Space' || /^Arrow/.test(e.code)) e.preventDefault();
    });
    $('#obj-skip').onclick = () => { if (stage === 'goto') talk(); else if (stage === 'focus') menu(null); };
    return true;
  }
  const active = () => !!(W && W.ok && on3d);
  function setMode(v) { on3d = v && W && W.ok; try { localStorage.setItem('threshold.text', on3d ? '0' : '1'); } catch (e) { /* no storage */ } }
  function hide() { if (!shown) return; shown = false; view().hidden = true; $('#story').hidden = false; W.enabled = false; W.release(); SG.clock.rate = 0.2; }
  function show() { shown = true; view().hidden = false; $('#story').hidden = true; SG.clock.rate = 0.05; }

  function sync(g, weather) {
    G = g; const c = SG.cityById(G.city), w = G.w, L = SG.local(G);
    SG.audio.set({ country: c.country, setting: G.setting, cap: w.cap, auto: w.auto, stab: L.stab, tension: w.tension, align: w.align, weather, dark: G.cur === 'blackout' || !!w.flags.nuclear, war: !!w.flags.war && c.geo >= 40 });
    if (!active()) return;
    W.build({ seed: c.lat * 7 + c.lon, setting: G.setting, lat: c.lat, infra: c.infra, climate: c.climate });
    const veil = !!G.p.flags.veiled; // the Veil edits what you are shown
    W.update({ cap: w.cap, auto: w.auto, stab: veil ? Math.max(L.stab, 62) : L.stab, infra: L.infra, war: !veil && !!w.flags.war && c.geo >= 40, dark: G.cur === 'blackout' || !!w.flags.nuclear, weather, liberty: L.liberty, lat: c.lat, lon: c.lon, setting: G.setting });
    r_filter();
  }
  function r_filter() { const f = G.p.flags; $('#v3d').style.filter = f.uploaded ? 'saturate(1.5) hue-rotate(-14deg) contrast(1.06)' : f.veiled ? 'saturate(1.35) brightness(1.1) sepia(.2)' : ''; }

  function enter(g) {
    G = g; show(); scene = SG.SCENES[G.cur];
    if (G.phase === 'focus') return focus();
    brief(null);
  }
  function card(html, cls) { const d = dlg(); d.className = 'dlg ' + (cls || ''); d.innerHTML = html; d.hidden = false; d.scrollTop = 0; W.enabled = false; W.release(); $('#prompt').hidden = true; $('#markers').innerHTML = ''; marks = []; }
  function objective(text, skip) { $('#obj-text').textContent = text; const b = $('#obj-skip'); b.hidden = !skip; b.textContent = skip || ''; $('#objective').hidden = !text; }

  // --- start of a half-year: what happened, what is waiting for you
  function brief(prev) {
    stage = 'brief'; scene = SG.SCENES[G.cur]; const c = SG.cityById(G.city), news = G.news || [], era = SG.era(G);
    SG.clock.utc = ((TOD[G.turn % 8] - c.lon / 15) % 24 + 24) % 24;
    const who = SG.fmt(G, scene.who), place = SG.PLACES[scene.at];
    const lead = scene.at === 'phone' ? 'Your phone lights up: ' + who + '.' : scene.at === 'self' ? '' : who + ' is waiting for you at ' + (scene.at === 'home' ? 'your door' : 'the ' + place.name) + '.';
    setActor();
    objective('', '');
    card(`<p class="eyebrow">${SG.dateStr(G)} · ${esc(c.name)} · ${era.name}</p>
      ${prev ? `<section class="past"><p class="eyebrow">Your half-year</p><p>${esc(prev.text)}</p>${prev.check ? ui.rollHTML(prev.check) : ''}${ui.chips(prev.deltas)}</section>` : ''}
      ${news.length ? `<section class="news"><p class="eyebrow">The world</p><ul>${news.map(n => `<li class="n-${n.k}">${esc(n.t)}</li>`).join('')}</ul></section>` : ''}
      ${lead ? `<p class="lead">${esc(lead)}</p>` : ''}
      <div class="row"><button class="primary" id="b-go">${scene.at === 'phone' ? 'Answer' : scene.at === 'self' ? 'Continue' : 'Step outside'}</button><span class="fine">Enter</span></div>`, 'brief');
    if (prev && prev.check) ui.animateDie(dlg());
    $('#b-go').onclick = () => { SG.audio.blip(); if (scene.at === 'phone' || scene.at === 'self') talk(); else goTo(); };
  }
  function setActor() {
    if (!scene || !SG.PLACES[scene.at]) return W.setActor(null);
    const d = SG.doorOf(scene.at), p = SG.PLACES[scene.at], ax = d[0] + (p.f === 'e' ? 0 : 1.3), az = d[1] + (p.f === 'e' ? 1.3 : 0);
    scene.pos = [ax, az]; W.setActor({ x: ax, z: az, face: p.f === 's' ? 0 : p.f === 'n' ? Math.PI : Math.PI / 2, kind: scene.kind, seed: (SG.hashSeed(G.cur) >>> 0) / 4294967296 });
  }
  function goTo() {
    stage = 'goto'; dlg().hidden = true; W.enabled = true;
    if (/^thread_/.test(G.cur) && goTo.done !== G.turn) { const v = $('#v3d'); v.classList.remove('glitch'); void v.offsetWidth; v.classList.add('glitch'); } goTo.done = G.turn; const who = SG.fmt(G, scene.who), place = SG.PLACES[scene.at];
    W.targets = [{ id: 'actor', x: scene.pos[0], z: scene.pos[1], label: 'Talk to ' + who.charAt(0).toLowerCase() + who.slice(1), r: 3.8 }];
    setMarks([{ x: scene.pos[0], z: scene.pos[1], y: 2.5, label: who, sub: place.name, main: true }]);
    objective(who + ' · ' + place.name, 'Talk now');
  }
  // --- the conversation: the situation, your options, the roll
  let convo = null; // { log: [[q, a]], open: [topics], probe: result }
  function talk() {
    stage = 'talk'; if (!convo || convo.id !== G.cur || convo.turn !== G.turn) convo = { id: G.cur, turn: G.turn, log: [], open: (SG.ASK[G.cur] || []).slice(), probe: null };
    const v = SG.view(G), who = SG.fmt(G, scene.who), pstat = scene.at === 'self' ? 'grit' : scene.kind === 'robot' || scene.at === 'phone' ? 'mind' : 'social', pi = SG.probeInfo(G, pstat);
    objective('', '');
    card(`<p class="speaker">${esc(who)}</p>${scene.say ? `<p class="say">“${esc(SG.fmt(G, scene.say))}”</p>` : ''}
      <h2>${esc(v.title)}</h2><p class="body">${esc(v.text)}</p>
      ${convo.log.length ? `<div class="log">${convo.log.map(l => `<p class="you">${esc(l[0])}</p><p class="them">${esc(l[1])}</p>`).join('')}</div>` : ''}
      ${convo.probe ? `<div class="probe">${ui.rollHTML(convo.probe)}<p class="fine">${convo.probe.success ? 'You see what is being asked of you and where the give is. Insight +2 on your roll here.' : 'You cannot get a read. No penalty.'}</p></div>` : ''}
      ${convo.open.length || pi ? `<div class="asks"><span class="eyebrow">Ask</span>${convo.open.map((t, n) => `<button class="ask" data-a="${n}">${esc(SG.fmt(G, t[0]))}</button>`).join('')}${pi ? `<button class="ask probe-b" id="b-probe">${scene.at === 'self' ? 'Steady yourself and think it through' : 'Read ' + (scene.kind === 'robot' || scene.at === 'phone' ? 'the situation' : 'them')} ${ui.checkLine(pi)}</button>` : ''}</div>` : ''}
      <p class="eyebrow">Decide</p>
      <div class="choices">${v.choices.filter(c => !c.hidden).map((c, n) => `<button class="choice" data-i="${c.i}" ${c.locked ? 'disabled' : ''}><kbd>${n + 1}</kbd><span><span class="cl">${esc(c.label)}</span>${c.locked ? `<span class="chk lock">${esc(c.why)}</span>` : c.check ? ui.checkLine(c.check) : ''}</span></button>`).join('')}</div>`, 'talk');
    const d = dlg(), toLog = () => { const l = d.querySelector('.log p.you:last-of-type, .probe'); if (l) d.scrollTop = Math.max(0, l.offsetTop - 60); };
    d.querySelectorAll('button.ask[data-a]').forEach(b => { b.onclick = () => { const t = convo.open.splice(+b.dataset.a, 1)[0]; convo.log.push([SG.fmt(G, t[0]), SG.fmt(G, t[1])]); if (t[2]) convo.open = t[2].concat(convo.open); SG.audio.blip(); talk(); toLog(); }; });
    const pb = $('#b-probe'); if (pb) pb.onclick = () => { convo.probe = SG.probe(G, pstat); SG.save(G); SG.audio.dice(); talk(); ui.animateDie(dlg().querySelector('.probe')); toLog(); };
    d.querySelectorAll('button.choice').forEach(b => { b.onclick = () => result(SG.choose(G, +b.dataset.i)); });
  }
  function street(a) {
    const prevStage = stage, t = SG.streetTalk(G), log = [], open = t.ask.slice(), first = G.chatTurn !== G.turn;
    if (first) { G.chatTurn = G.turn; G.p.net = Math.min(100, G.p.net + 1); SG.save(G); ui.refresh(); }
    const draw = () => {
      const keepMarks = marks, keepTargets = W.targets; stage = 'street';
      card(`<p class="speaker">${t.who}</p><p class="say">${esc(t.say)}</p>${first ? '<div class="deltas"><span class="good">Network +1</span></div>' : ''}
        ${log.length ? `<div class="log">${log.map(l => `<p class="you">${esc(l[0])}</p><p class="them">${esc(l[1])}</p>`).join('')}</div>` : ''}
        <div class="asks">${open.map((q, n) => `<button class="ask" data-a="${n}">${esc(q[0])}</button>`).join('')}</div>
        <div class="row"><button class="primary" id="b-go">Walk on</button><span class="fine">Enter</span></div>`, 'talk');
      dlg().querySelectorAll('button.ask').forEach(b => { b.onclick = () => { log.push(open.splice(+b.dataset.a, 1)[0]); SG.audio.blip(); draw(); }; });
      $('#b-go').onclick = () => { if (prevStage === 'goto') goTo(); else focus(); };
      void keepMarks; void keepTargets;
    };
    SG.audio.blip(); draw();
  }
  function result(res) {
    stage = 'result'; SG.save(G); ui.refresh();
    if (res.check) { SG.audio.dice(); SG.audio.result(res.check.success); } else SG.audio.blip();
    card(`<p class="speaker">${esc(res.title)}</p><p class="picked">${esc(res.choice)}</p>${res.check ? ui.rollHTML(res.check) : ''}<p class="body">${esc(res.text)}</p>${ui.chips(res.deltas)}
      <div class="row"><button class="primary" id="b-go">Continue</button><span class="fine">Enter</span></div>`, 'talk');
    if (res.check) ui.animateDie(dlg());
    $('#b-go').onclick = () => { if (G.phase === 'end') ui.renderGame(); else { W.setActor(null); r_filter(); sync(G, ui.weather()); focus(); } };
  }
  // --- the rest of the half-year: go somewhere and do something
  function focus() {
    stage = 'focus'; dlg().hidden = true; W.enabled = true; const list = SG.focusList(G), by = {};
    list.forEach(f => { (by[SG.FOCUS_AT[f.id]] = by[SG.FOCUS_AT[f.id]] || []).push(f); });
    W.targets = []; const m = [];
    Object.keys(by).forEach(id => { const d = SG.doorOf(id), p = SG.PLACES[id], open = by[id].filter(f => !f.locked); W.targets.push({ place: id, x: d[0], z: d[1], label: p.name + ': ' + by[id].map(f => f.label.toLowerCase()).join(' / '), r: 3.6 }); m.push({ x: d[0], z: d[1], y: 3.1, label: p.name, sub: (open.length ? open : by[id]).map(f => f.label).join(' · '), dim: !open.length }); });
    setMarks(m);
    objective('Spend the rest of ' + SG.dateStr(G) + ': walk to a place and press E', 'Choose from here (F)');
  }
  function menu(place) {
    stage = 'menu'; const list = SG.focusList(G).filter(f => !place || SG.FOCUS_AT[f.id] === place);
    objective('', '');
    card(`<p class="speaker">${place ? esc(SG.PLACES[place].name) : 'The rest of ' + SG.dateStr(G)}</p>
      <div class="choices two">${list.map((f, n) => `<div class="fwrap"><button class="choice" data-f="${f.id}" ${f.locked ? 'disabled' : ''}><kbd>${n + 1}</kbd><span><span class="cl">${esc(f.label)}</span><span class="chk${f.locked ? ' lock' : ''}">${esc(f.locked ? f.why : f.desc)}</span>${f.check && !f.locked ? ui.checkLine(f.check) : ''}</span></button>
      ${f.sub ? `<div class="sub" hidden><select id="sub-${f.id}" aria-label="${esc(f.label)}">${f.sub.map(s => `<option value="${s.id}" ${s.locked ? 'disabled' : ''}>${esc(s.label)}</option>`).join('')}</select><button class="primary" data-go="${f.id}">Confirm</button></div>` : ''}</div>`).join('')}</div>
      <div class="row"><button id="b-back">Back to the street</button><span class="fine">Esc</span></div>`, 'talk');
    const d = dlg();
    d.querySelectorAll('button[data-f]').forEach(b => { b.onclick = () => { const f = list.find(x => x.id === b.dataset.f); if (!f.sub) return go(f.id); d.querySelectorAll('.sub').forEach(s => { s.hidden = true; }); const s = b.parentNode.querySelector('.sub'); s.hidden = false; const first = s.querySelector('option:not([disabled])'); if (first) s.querySelector('select').value = first.value; }; });
    d.querySelectorAll('button[data-go]').forEach(b => { b.onclick = () => { const v = $('#sub-' + b.dataset.go).value; if (v) go(b.dataset.go, v); }; });
    $('#b-back').onclick = focus;
  }
  function go(id, arg) {
    const res = SG.doFocus(G, id, arg); SG.save(G); SG.audio.turn(); ui.rollWeather();
    const f = $('#fade'); f.classList.add('on'); dlg().hidden = true; W.enabled = false; stage = 'fade';
    setTimeout(() => {
      if (G.phase === 'end') { f.classList.remove('on'); return ui.renderGame(); }
      ui.refresh(); scene = SG.SCENES[G.cur]; brief(res); f.classList.remove('on');
    }, 650);
  }
  function use(t) {
    if (t.id === 'actor') return talk();
    if (t.place) return menu(t.place);
    if (t.walker) {
      if (!t.walker.robot) return street(t.walker);
      const el = $('#toast'); el.innerHTML = esc(SG.chatter(G, true)); el.hidden = false; SG.audio.blip(); clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 6000);
    }
  }
  function setMarks(list) { const host = $('#markers'); host.innerHTML = ''; marks = list.map(m => { const e = document.createElement('div'); e.className = 'mark' + (m.main ? ' main' : '') + (m.dim ? ' dim' : ''); e.innerHTML = `<i></i><b>${esc(m.label)}</b><span>${esc(m.sub || '')}</span><em></em>`; host.appendChild(e); return Object.assign({ e }, m); }); }

  function frame(t, dt) {
    if (!shown || !W.ok) return;
    const so = W.frame(t, dt); if (!so) return;
    $('#clockcap').textContent = 'Local solar time ' + String(Math.floor(so.lst)).padStart(2, '0') + ':' + String(Math.floor(so.lst % 1 * 60)).padStart(2, '0') + ' · sun ' + (so.alt >= 0 ? '+' : '−') + Math.abs(so.alt).toFixed(0) + '° · bearing ' + String(Math.round(((-W.pl.yaw / Math.PI * 180) % 360 + 360) % 360)).padStart(3, '0') + '°';
    const w = W.host.clientWidth, h = W.host.clientHeight;
    const placed = [];
    marks.map(m => ({ m, p: W.project(m.x, m.y, m.z) })).sort((a, b) => (b.m.main ? 1 : 0) - (a.m.main ? 1 : 0) || a.p.dist - b.p.dist).forEach(({ m, p }) => {
      let x = p.x, y = p.y; if (p.behind) { x = w - x; y = h - 70; }
      x = Math.max(115, Math.min(w - 115, x)); y = Math.max(64, Math.min(h - 70, y));
      const clash = placed.some(q => Math.abs(q[0] - x) < 130 && Math.abs(q[1] - y) < 50); if (!clash) placed.push([x, y]); // nearer labels win; the rest show only a diamond
      m.e.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`; m.e.lastChild.textContent = Math.round(p.dist) + ' m'; m.e.classList.toggle('near', p.dist < 12 && !clash); m.e.classList.toggle('bare', clash);
    });
    const pr = $('#prompt'); if (W.near) { pr.hidden = false; pr.innerHTML = '<kbd>E</kbd> ' + esc(W.near.label.charAt(0).toUpperCase() + W.near.label.slice(1)); } else pr.hidden = true;
  }
  return { init, active, setMode, hide, sync, enter, frame, available: () => !!(W && W.ok), is3d: () => on3d };
})();
