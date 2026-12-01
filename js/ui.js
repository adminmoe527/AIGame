// THRESHOLD — interface: screens, character creator, turn flow, instruments.
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
  const sign = n => (n >= 0 ? '+' : '−') + Math.abs(n);
  let G = null, globe, sky, story, cfg, weather = 'clear';

  // ---------- boot ----------
  SG.boot = function () {
    story = $('#story'); globe = new SG.Globe($('#globe-gl'), $('#globe-2d')); SG.play3d.init({ chips, rollHTML, checkLine, animateDie, rollWeather, renderGame, weather: () => weather, refresh: () => { syncVisuals(); renderWorld(); renderSheet(); hud(); } });
    const bs = $('#btn-sound'), bm = $('#btn-mode');
    const lab = () => { bs.textContent = SG.audio.muted ? 'Unmute sound' : 'Mute sound'; bs.title = SG.audio.muted ? 'Sound is off' : 'Sound is on'; };
    lab(); bs.onclick = () => { SG.audio.init(); SG.audio.toggle(); lab(); if (!SG.audio.muted) SG.audio.blip(); };
    addEventListener('pointerdown', () => { if (G || cfg) SG.audio.init(); }); addEventListener('keydown', () => { if (SG.audio.ctx) SG.audio.init(); });
    bm.hidden = !SG.play3d.available(); bm.textContent = SG.play3d.is3d() ? 'Text mode' : '3D mode';
    bm.onclick = () => { SG.play3d.setMode(!SG.play3d.is3d()); bm.textContent = SG.play3d.is3d() ? 'Text mode' : '3D mode'; if (G && G.phase !== 'end') renderGame(); };
    globe.onPick = id => { if (cfg && !G) { cfg.city = id; renderCreator(); } };
    $('#btn-new').addEventListener('click', e => {
      const b = e.currentTarget; if (!G || b.dataset.arm) { delete b.dataset.arm; b.textContent = 'New life'; G = null; SG.clearSave(); startCreator(); }
      else { b.dataset.arm = 1; b.textContent = 'Discard this life?'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'New life'; }, 3500); }
    });
    document.addEventListener('keydown', e => {
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = parseInt(e.key, 10); if (!n) return;
      const root = story.hidden ? $('#dlg') : story, b = root && !root.hidden ? root.querySelectorAll('button.choice:not([disabled])')[n - 1] : null; if (b) b.click();
    });
    let last = performance.now() / 1000;
    (function frame() {
      const t = performance.now() / 1000, dt = Math.min(0.1, t - last); last = t;
      const c = SG.clock; c.utc = (c.utc + dt * c.rate) % 24; c.days += dt * c.rate / 24;
      globe.draw(t); SG.play3d.frame(t, dt);
      requestAnimationFrame(frame);
    })();
    const saved = SG.load();
    renderIntro(saved);
  };

  function mode(m) { document.body.dataset.mode = m; if (m !== 'game') SG.play3d.hide(); }
  function hud() { const era = SG.era(G); $('#hud').innerHTML = `<b>${SG.dateStr(G)}</b><span class="era era-${era.id}">${era.name}</span><span class="muted hide-s">${era.sub}</span>`; }
  function syncVisuals() {
    const c = SG.cityById(G ? G.city : cfg.city);
    globe.markers = G ? [{ id: c.id, lat: c.lat, lon: c.lon, name: c.name, home: true }].concat(G.w.flags.war ? SG.CITIES.filter(x => x.geo >= 50 && x.id !== c.id).map(x => ({ id: x.id, lat: x.lat, lon: x.lon, war: true })) : [])
      : SG.CITIES.map(x => ({ id: x.id, lat: x.lat, lon: x.lon, name: x.name, sel: x.id === cfg.city, home: x.id === cfg.city }));
    globe.focus(c.lat, c.lon);
    if (!G) { SG.clock.utc = ((13 - c.lon / 15) % 24 + 24) % 24; globe.state = { lights: 1, tech: 0, sats: 14, platforms: 0, ring: 0 }; return; }
    const w = G.w, L = SG.local(G);
    SG.clock.doy = w.half ? 274 : 91;
    globe.state = {
      lights: (0.75 + w.econ / 100 * 0.6 + Math.max(0, w.cap - 60) / 40 * 0.9) * (w.stab < 25 ? 0.55 : 1) * (w.flags.nuclear ? 0.12 : 1),
      tech: SG.clamp((w.cap - 50) / 45, 0, 1), sats: 14 + (w.cap - 34) * 3.6, platforms: w.cap >= 72 ? Math.floor((w.cap - 72) / 5) + 1 : 0, ring: w.cap >= 88 ? Math.round((w.cap - 88) * 14) : 0
    };
    SG.play3d.sync(G, weather);
  }
  function rollWeather() {
    const c = SG.cityById(G.city), winter = (c.lat > 42 && G.w.half === 1) || (c.lat < -42 && G.w.half === 0), r = Math.random();
    weather = winter && r < 0.3 ? 'snow' : r < 0.22 ? 'rain' : 'clear';
  }

  // ---------- intro ----------
  function renderIntro(saved) {
    mode('intro'); cfg = cfg || defaultCfg(); syncVisuals(); SG.clock.utc = ((19.5 - SG.cityById(cfg.city).lon / 15) % 24 + 24) % 24;
    story.innerHTML = `<div class="intro">
      <p class="eyebrow">A life simulation · 2027 onward</p>
      <h1>Threshold</h1>
      <p class="lede">You are one person, somewhere on Earth, in the years when machine intelligence overtakes our own. Choose where you live and what you can do. Then live through it, one half-year at a time.</p>
      <p>Every period brings a situation and a decision. Outcomes turn on a twenty-sided die plus your attributes and skills, as in a tabletop role-playing game. Meanwhile a world model runs underneath: capability, automation, inequality, governance, stability, geopolitical tension, and whether the systems being built want what we want. Each world starts with hidden dispositions, so no two runs end alike. Fourteen kinds of ending are possible, from shared abundance to extinction, and you can die before seeing any of them.</p>
      <p class="fine">This is a scenario model, not a forecast. Place ratings are modelling assumptions. Coastlines, city positions, sunlight and orbits on the instruments are real.</p>
      <div class="row">
        <button class="primary" id="go-new">Begin a new life</button>
        ${saved ? `<button id="go-cont">Continue as ${esc(saved.p.name)}, ${SG.dateStr(saved)}</button>` : ''}
      </div></div>`;
    $('#go-new').onclick = () => { SG.audio.init(); startCreator(); };
    if (saved) $('#go-cont').onclick = () => { SG.audio.init(); G = saved; rollWeather(); SG.clock.utc = ((17.5 - SG.cityById(G.city).lon / 15) % 24 + 24) % 24; renderGame(); };
  }
  function defaultCfg() {
    const stats = {}; SG.STATS.forEach(s => { stats[s.id] = 10; });
    return { name: '', age: 32, city: 'nyc', setting: 'urban', bg: 'swe', circ: 'stable', fam: 'solo', stats, skills: [], seed: 'T-' + Math.floor(10000 + Math.random() * 89999) };
  }

  // ---------- character creator ----------
  function startCreator() { G = null; cfg = cfg || defaultCfg(); SG.clock.utc = ((13 - SG.cityById(cfg.city).lon / 15) % 24 + 24) % 24; renderCreator(); }
  function renderCreator() {
    mode('create'); syncVisuals();
    const bg = SG.BACKGROUNDS.find(b => b.id === cfg.bg), circ = SG.CIRCUMSTANCES.find(c => c.id === cfg.circ), city = SG.cityById(cfg.city);
    const spent = SG.STATS.reduce((a, s) => a + COST[cfg.stats[s.id]], 0), left = circ.pts - spent;
    cfg.skills = cfg.skills.filter(k => k !== bg.skill); const maxSk = 3 + (bg.extraSkills || 0); cfg.skills = cfg.skills.slice(0, maxSk);
    const cards = (list, key, f) => `<div class="cards">${list.map(o => `<button type="button" class="card${cfg[key] === o.id ? ' on' : ''}" data-k="${key}" data-v="${o.id}"><b>${o.name}</b><span>${f ? f(o) : o.desc}</span></button>`).join('')}</div>`;
    const bar = (label, v) => `<div class="mini"><span>${label}</span><i><u style="width:${v}%"></u></i><em>${v}</em></div>`;
    const sc = scrollY, st = story.scrollTop;
    story.innerHTML = `<form class="creator" id="creator" autocomplete="off">
      <h2>Who are you when it starts?</h2>
      <div class="frow">
        <label>Name<input id="c-name" maxlength="24" value="${esc(cfg.name)}" placeholder="Your name"></label>
        <label>Age in 2027<input id="c-age" type="number" min="18" max="75" value="${cfg.age}"></label>
        <label>World seed<input id="c-seed" maxlength="20" value="${esc(cfg.seed)}"></label>
      </div>
      <p class="fine">The seed fixes the hidden dispositions of the world and every die roll. Same seed and same choices replay the same history.</p>

      <h3>Where you live <small>click a city on the globe, or choose here</small></h3>
      <div class="frow"><label class="grow">City<select id="c-city">${SG.CITIES.map(c => `<option value="${c.id}"${c.id === cfg.city ? ' selected' : ''}>${c.name}, ${c.country}</option>`).join('')}</select></label></div>
      <div class="citycard"><div><b>${city.name}</b> <span class="muted">${Math.abs(city.lat).toFixed(1)}°${city.lat >= 0 ? 'N' : 'S'} ${Math.abs(city.lon).toFixed(1)}°${city.lon >= 0 ? 'E' : 'W'}</span></div>
        <div class="minis">${bar('Safety net', city.net)}${bar('Infrastructure', city.infra)}${bar('AI access', city.access)}${bar('Civil liberties', city.liberty)}${bar('Cost of living', city.cost)}${bar('Climate hazard', city.climate)}${bar('Conflict exposure', city.geo)}</div>
        <p class="fine">Scenario assumptions on a 0–100 scale, not published statistics.</p></div>
      ${cards(SG.SETTINGS, 'setting')}

      <h3>What you do</h3>
      ${cards(SG.BACKGROUNDS, 'bg', o => o.desc + ' <i class="tag">' + (o.skill ? SG.SKILLS.find(s => s.id === o.skill).name : '+1 skill pick') + '</i>')}

      <h3>Your circumstances</h3>
      ${cards(SG.CIRCUMSTANCES, 'circ')}
      ${cards(SG.FAMILY, 'fam')}

      <h3>Attributes <small class="${left < 0 ? 'bad' : ''}">${left} of ${circ.pts} points left</small></h3>
      <div class="stats">${SG.STATS.map(s => { const v = cfg.stats[s.id]; return `<div class="stat"><div><b>${s.name}</b><span>${s.desc}</span></div><div class="step"><button type="button" data-st="${s.id}" data-d="-1" ${v <= 8 ? 'disabled' : ''} aria-label="Lower ${s.name}">−</button><output>${v}</output><button type="button" data-st="${s.id}" data-d="1" ${v >= 15 || COST[v + 1] - COST[v] > left ? 'disabled' : ''} aria-label="Raise ${s.name}">+</button><em>${sign(SG.mod(v))}</em></div></div>`; }).join('')}</div>
      <p class="fine">Scores run 8–15. The modifier is added to every d20 roll that uses the attribute. Higher scores cost more points.</p>

      <h3>Skills <small>${cfg.skills.length} of ${maxSk} chosen${bg.skill ? ', plus ' + SG.SKILLS.find(s => s.id === bg.skill).name + ' from your work' : ''}</small></h3>
      <div class="skills">${SG.SKILLS.map(s => { const fixed = s.id === bg.skill, on = cfg.skills.includes(s.id); return `<button type="button" class="chip${on || fixed ? ' on' : ''}" data-sk="${s.id}" ${fixed || (!on && cfg.skills.length >= maxSk) ? 'disabled' : ''} title="${esc(s.desc)}">${s.name}<small>${SG.STATS.find(x => x.id === s.stat).name}</small></button>`; }).join('')}</div>

      <div class="row end"><span class="fine">${left < 0 ? 'Too many attribute points spent.' : cfg.skills.length < maxSk ? 'Choose ' + (maxSk - cfg.skills.length) + ' more skill' + (maxSk - cfg.skills.length > 1 ? 's' : '') + '.' : left > 0 ? left + ' attribute points unspent.' : 'Ready.'}</span>
      <button class="primary" id="c-go" ${left < 0 || cfg.skills.length < maxSk ? 'disabled' : ''}>Begin in January 2027</button></div>
    </form>`;
    story.scrollTop = st; window.scrollTo(0, sc);
    const f = $('#creator');
    $('#c-name').oninput = e => { cfg.name = e.target.value.replace(/[<>&{}]/g, ''); };
    $('#c-seed').oninput = e => { cfg.seed = e.target.value; };
    $('#c-age').onchange = e => { cfg.age = SG.clamp(parseInt(e.target.value, 10) || 32, 18, 75); e.target.value = cfg.age; };
    $('#c-city').onchange = e => { cfg.city = e.target.value; renderCreator(); };
    f.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.k) { cfg[b.dataset.k] = b.dataset.v; renderCreator(); }
      else if (b.dataset.st) { cfg.stats[b.dataset.st] += +b.dataset.d; renderCreator(); }
      else if (b.dataset.sk) { const k = b.dataset.sk, i = cfg.skills.indexOf(k); if (i >= 0) cfg.skills.splice(i, 1); else cfg.skills.push(k); renderCreator(); }
    });
    f.addEventListener('submit', e => {
      e.preventDefault(); cfg.name = (cfg.name || '').trim() || 'You'; cfg.seed = cfg.seed || 'T-1';
      SG.audio.init(); G = SG.newGame(cfg); SG.save(G); rollWeather(); SG.clock.utc = ((17.5 - SG.cityById(G.city).lon / 15) % 24 + 24) % 24; renderGame(); story.scrollTop = 0; window.scrollTo(0, 0);
    });
  }

  // ---------- game ----------
  function renderGame() {
    mode(G.phase === 'end' ? 'end' : 'game'); syncVisuals(); renderWorld(); renderSheet();
    const era = SG.era(G);
    $('#hud').innerHTML = `<b>${SG.dateStr(G)}</b><span class="era era-${era.id}">${era.name}</span><span class="muted hide-s">${era.sub}</span>`;
    if (G.phase === 'end') return renderEnding();
    if (SG.play3d.active()) return SG.play3d.enter(G);
    SG.play3d.hide();
    if (G.phase === 'focus') return renderFocus(G.last, false);
    renderEvent();
  }
  const chips = d => d && d.length ? `<div class="deltas">${d.map(x => `<span class="${x.good === true ? 'good' : x.good === false ? 'bad' : x.world ? 'world' : ''}">${esc(x.t)}</span>`).join('')}</div>` : '';
  const checkLine = c => `<span class="chk" title="${esc(c.parts.map(p => p[0] + ' ' + sign(p[1])).join(', '))}">${c.stat}${c.skill ? ' + ' + c.skill : ''} ${sign(c.mod)} <b>vs DC ${c.dc}</b> · ${Math.round(c.chance * 100)}%</span>`;
  function rollHTML(c) {
    return `<div class="roll ${c.success ? 'ok' : 'no'}"><div class="die" data-final="${c.roll}">${c.roll}</div><div><div class="rl">d20 <b>${c.roll}</b> ${c.parts.map(p => `<span title="${esc(p[0])}">${sign(p[1])} <small>${esc(p[0])}</small></span>`).join(' ')} = <b>${c.total}</b> vs DC ${c.dc}</div><div class="rv">${c.crit ? c.crit + ' · ' : ''}${c.success ? 'Success' : 'Failure'}</div></div></div>`;
  }
  function animateDie(root) {
    const d = root.querySelector('.die'); if (!d || reduce) return;
    const fin = d.dataset.final; let n = 0; root.classList.add('rolling');
    const iv = setInterval(() => { d.textContent = 1 + Math.floor(Math.random() * 20); if (++n > 9) { clearInterval(iv); d.textContent = fin; root.classList.remove('rolling'); } }, 55);
  }
  function renderEvent(prev) {
    const v = SG.view(G), news = G.news || [];
    story.innerHTML = `<article class="turn">
      ${prev ? `<section class="past"><p class="eyebrow">Your half-year</p><p>${esc(prev.text)}</p>${prev.check ? rollHTML(prev.check) : ''}${chips(prev.deltas)}</section>` : ''}
      ${news.length ? `<section class="news"><p class="eyebrow">The world, ${SG.dateStr(G)}</p><ul>${news.map(n => `<li class="n-${n.k}">${esc(n.t)}</li>`).join('')}</ul></section>` : ''}
      <section class="event"><p class="eyebrow">${SG.dateStr(G)} · ${esc(SG.cityById(G.city).name)}</p><h2>${esc(v.title)}</h2><p class="body">${esc(v.text)}</p>
      <div class="choices">${v.choices.filter(c => !c.hidden).map((c, n) => `<button class="choice" data-i="${c.i}" ${c.locked ? 'disabled' : ''}><kbd>${n + 1}</kbd><span><span class="cl">${esc(c.label)}</span>${c.locked ? `<span class="chk lock">${esc(c.why)}</span>` : c.check ? checkLine(c.check) : ''}</span></button>`).join('')}</div></section></article>`;
    if (prev && prev.check) animateDie(story);
    story.querySelectorAll('button.choice').forEach(b => { b.onclick = () => { const res = SG.choose(G, +b.dataset.i); SG.save(G); if (G.phase === 'end') { renderGame(); } else { syncVisuals(); renderWorld(); renderSheet(); renderFocus(res, true); } story.scrollTop = 0; }; });
  }
  function renderFocus(res, anim) {
    const list = SG.focusList(G);
    story.innerHTML = `<article class="turn">
      ${res && !res.focus ? `<section class="result"><p class="eyebrow">${esc(res.title)}</p><p class="picked">${esc(res.choice)}</p>${res.check ? rollHTML(res.check) : ''}<p class="body">${esc(res.text)}</p>${chips(res.deltas)}</section>` : ''}
      <section class="focus"><h3>How do you spend the rest of ${SG.dateStr(G)}?</h3>
      <div class="choices two">${list.map((f, n) => `<div class="fwrap"><button class="choice" data-f="${f.id}" ${f.locked ? 'disabled' : ''}><kbd>${n + 1}</kbd><span><span class="cl">${esc(f.label)}</span><span class="chk${f.locked ? ' lock' : ''}">${esc(f.locked ? f.why : f.desc)}</span>${f.check && !f.locked ? checkLine(f.check) : ''}</span></button>
        ${f.sub ? `<div class="sub" hidden><select id="sub-${f.id}" aria-label="${esc(f.label)}">${f.sub.map(s => `<option value="${s.id}" ${s.locked ? 'disabled' : ''}>${esc(s.label)}</option>`).join('')}</select><button class="primary" data-go="${f.id}">Confirm</button></div>` : ''}</div>`).join('')}</div></section></article>`;
    if (anim && res && res.check) animateDie(story);
    const go = (id, arg) => { const r = SG.doFocus(G, id, arg); SG.save(G); rollWeather(); if (G.phase === 'end') renderGame(); else { mode('game'); syncVisuals(); renderWorld(); renderSheet(); const era = SG.era(G); $('#hud').innerHTML = `<b>${SG.dateStr(G)}</b><span class="era era-${era.id}">${era.name}</span><span class="muted hide-s">${era.sub}</span>`; renderEvent(r); } story.scrollTop = 0; window.scrollTo(0, 0); };
    story.querySelectorAll('button[data-f]').forEach(b => { b.onclick = () => { const f = list.find(x => x.id === b.dataset.f); if (f.sub) { story.querySelectorAll('.sub').forEach(s => { s.hidden = true; }); const s = b.parentNode.querySelector('.sub'); s.hidden = false; const first = s.querySelector('option:not([disabled])'); if (first) s.querySelector('select').value = first.value; } else go(f.id); }; });
    story.querySelectorAll('button[data-go]').forEach(b => { b.onclick = () => { const v = $('#sub-' + b.dataset.go).value; if (v) go(b.dataset.go, v); }; });
  }

  // ---------- instruments ----------
  const spark = (idx) => {
    const h = G.hist.slice(-24), n = h.length; if (n < 2) return '';
    const pts = h.map((r, i) => (i / (n - 1) * 56 + 2).toFixed(1) + ',' + (18 - r[idx] / 100 * 16).toFixed(1));
    const last = pts[n - 1].split(',');
    return `<svg class="spark" viewBox="0 0 62 20" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none"/><circle cx="${last[0]}" cy="${last[1]}" r="2"/></svg>`;
  };
  function renderWorld() {
    const w = G.w, p = G.p;
    const g = (name, v, idx, cls, tip, ticks) => `<div class="gauge ${cls || ''}" title="${esc(tip)}"><span class="gn">${name}</span><i>${(ticks || []).map(t => `<s style="left:${t}%"></s>`).join('')}<u style="width:${SG.clamp(v, 0, 100)}%"></u></i><em>${Math.round(v)}</em>${spark(idx)}</div>`;
    // Nobody can read alignment off a dial. Show a public estimate band, narrower for people with inside knowledge.
    const unc = SG.clamp(22 - (p.skills.ai || 0) * 4 - (p.flags.insider ? 8 : 0), 6, 22), off = ((SG.hashSeed(G.seed + 'a' + G.turn) >>> 0) / 4294967296 - 0.5) * unc, mid = SG.clamp(w.align + off, unc / 2, 100 - unc / 2);
    $('#world').innerHTML = `<h3>World model</h3>
      ${g('AI capability', w.cap, 0, 'machine', 'Frontier capability. 60: outperforms experts at cognitive work. 85: systems improve themselves.', [60, 85])}
      ${g('Automation', w.auto, 2, '', 'Share of paid work that machines now do.')}
      <div class="gauge" title="Whether advanced systems reliably pursue what their makers intend. This is an estimate: the true value is not observable from outside."><span class="gn">Alignment est.</span><i><u class="band" style="left:${mid - unc / 2}%;width:${unc}%"></u></i><em>${Math.round(mid - unc / 2)}–${Math.round(mid + unc / 2)}</em></div>
      ${g('Economy', w.econ, 3, '', 'Material output and abundance.')}
      ${g('Concentration', w.ineq, 4, '', 'How concentrated wealth and control of AI are.')}
      ${g('Governance', w.gov, 5, '', 'Capacity of institutions to coordinate and enforce.')}
      ${g('Stability', w.stab, 6, '', 'Social order. Below 10, states fail.')}
      ${g('Tension', w.tension, 7, '', 'Great-power rivalry. High values risk war.')}
      ${g('Openness', w.open, 8, '', 'How widely frontier AI is available.')}
      <p class="flags">${[w.flags.ubi && 'Automation dividend', w.flags.treaty && 'Compute treaty', w.flags.war && 'Great-power war', w.plateau > 0 && 'Capability plateau', w.flags.rollback && 'Pause enforced'].filter(Boolean).map(x => `<span>${x}</span>`).join('')}</p>
      <p class="fine">${Math.round(globe.state.sats)} satellites drawn at true 550 km scale; they dim in Earth's shadow. Lit area follows real settlement data.</p>`;
  }
  function renderSheet() {
    const p = G.p, L = SG.local(G), c = L.city, set = SG.SETTINGS.find(s => s.id === G.setting);
    const bar = (name, v, cls, txt) => `<div class="gauge ${cls || ''}"><span class="gn">${name}</span><i><u style="width:${SG.clamp(v, 0, 100)}%"></u></i><em>${txt != null ? txt : Math.round(v)}</em></div>`;
    const traits = Object.keys(p.flags).filter(k => SG.TRAITS[k]);
    $('#sheet').innerHTML = `<h3>${esc(p.name)} <small>${Math.floor(p.age)}</small></h3>
      <p class="where">${esc(p.job.title)}<br><span class="muted">${c.name}, ${c.country} · ${set.name}</span></p>
      ${bar('Health', p.health, p.health < 35 ? 'crit' : 'human')}${bar('Stress', p.stress, p.stress >= 70 ? 'crit' : 'human')}
      <div class="money"><div><span>Savings</span><b class="${p.money < 0 ? 'bad' : ''}">${p.money < 0 ? '−' : ''}${Math.abs(p.money).toFixed(1)} mo</b></div><div><span>AI-economy stake</span><b>${p.stake.toFixed(1)} mo</b></div></div>
      ${bar('Network', p.net, 'human')}${bar('Reputation', p.rep, 'human')}${p.fam !== 'solo' ? bar('Family bond', p.bond, 'human') : ''}${bar('Preparedness', p.res, 'human')}
      ${p.aug ? `<p class="flags"><span>Neural interface, level ${p.aug}</span></p>` : ''}
      <h4>Attributes</h4><div class="attrs">${SG.STATS.map(s => `<div title="${esc(s.desc)}"><span>${s.name}</span><b>${p.stats[s.id]}</b><em>${sign(SG.mod(p.stats[s.id]))}</em></div>`).join('')}</div>
      <h4>Skills</h4><div class="sk">${SG.SKILLS.filter(s => p.skills[s.id] || p.train[s.id]).map(s => `<div><span>${s.name}</span><em>${p.skills[s.id] === 2 ? 'Expert' : p.skills[s.id] === 1 ? 'Proficient' : 'Learning ' + (p.train[s.id] || 0).toFixed(1) + '/3'}</em></div>`).join('') || '<div class="muted">None yet</div>'}</div>
      ${SG.assist(G) ? `<p class="fine">AI assist: ${sign(SG.assist(G))} on Mind and Tech checks here.</p>` : '<p class="fine">No usable AI assistance where you live.</p>'}
      ${traits.length ? `<h4>Traits</h4><p class="flags">${traits.map(k => `<span>${SG.TRAITS[k]}</span>`).join('')}</p>` : ''}
      <h4>Where you live</h4>${bar('Safety net', L.net)}${bar('Infrastructure', L.infra)}${bar('AI access', L.access)}${bar('Civil liberties', L.liberty)}${bar('Local stability', L.stab, L.stab < 30 ? 'crit' : '')}`;
  }

  // ---------- ending ----------
  const SERIES = [['AI capability', 0, '#3987e5'], ['Alignment (true)', 1, '#199d77'], ['Stability', 6, '#c98a1f'], ['Concentration', 4, '#d55181']];
  function chart() {
    const H = G.hist, n = H.length, W = 640, Ht = 240, l = 34, r = 118, t = 12, b = 26, x = i => l + i / Math.max(1, n - 1) * (W - l - r), y = v => t + (1 - v / 100) * (Ht - t - b);
    let ends = SERIES.map(s => ({ s, y: y(H[n - 1][s[1]]) })).sort((a, c) => a.y - c.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    const years = []; for (let i = 0; i < n; i += 2) if ((2027 + i / 2) % (n > 30 ? 4 : 2) === 1 || n < 14) years.push(i);
    return `<figure class="chart"><figcaption>How this world went <span class="legend">${SERIES.map(s => `<span><i style="background:${s[2]}"></i>${s[0]}</span>`).join('')}</span></figcaption>
      <svg viewBox="0 0 ${W} ${Ht}" id="endchart" role="img" aria-label="World indices over time">
      ${[0, 25, 50, 75, 100].map(v => `<line class="grid" x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${l - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`).join('')}
      ${years.map(i => `<text class="ax" x="${x(i)}" y="${Ht - 8}" text-anchor="middle">${2027 + i / 2}</text>`).join('')}
      ${SERIES.map(s => `<polyline fill="none" stroke="${s[2]}" stroke-width="2" stroke-linejoin="round" points="${H.map((row, i) => x(i).toFixed(1) + ',' + y(row[s[1]]).toFixed(1)).join(' ')}"/><circle cx="${x(n - 1)}" cy="${y(H[n - 1][s[1]])}" r="4" fill="${s[2]}" stroke="var(--panel)" stroke-width="2"/>`).join('')}
      ${ends.map(e => `<text class="dl" x="${W - r + 10}" y="${e.y + 4}">${e.s[0]} ${H[n - 1][e.s[1]]}</text>`).join('')}
      <line id="xh" class="xh" y1="${t}" y2="${Ht - b}" x1="-9" x2="-9"/><rect id="hit" x="${l}" y="${t}" width="${W - l - r}" height="${Ht - t - b}" fill="transparent"/></svg><div class="tip" id="tip" hidden></div>
      <details><summary>Table view</summary><div class="tablewrap"><table><thead><tr><th>Period</th>${SERIES.map(s => `<th>${s[0]}</th>`).join('')}</tr></thead><tbody>${H.map((row, i) => `<tr><td>${(i % 2 ? 'Jul–Dec ' : 'Jan–Jun ') + (2027 + Math.floor(i / 2))}</td>${SERIES.map(s => `<td>${row[s[1]]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></figure>`;
  }
  function renderEnding() {
    const e = G.ending;
    story.innerHTML = `<article class="ending">
      ${G.last ? `<section class="result"><p class="eyebrow">${esc(G.last.title || 'Your last half-year')}</p>${G.last.check ? rollHTML(G.last.check) : ''}<p class="body">${esc(G.last.text)}</p></section>` : ''}
      <p class="eyebrow">${e.year} · ${esc(G.p.name)}, aged ${e.age}</p>
      <h1>${esc(e.worldTitle)}</h1><p class="verdict ${e.dead ? 'bad' : ''}">${esc(e.verdict)}</p>
      <p class="lede">${esc(e.worldText)}</p>
      ${e.paras.map(p => `<p>${esc(p)}</p>`).join('')}
      ${e.closing ? `<p class="closing">${esc(e.closing)}</p>` : ''}
      ${chart()}
      <details class="log"><summary>Your ${G.log.length} decisions</summary><ol>${G.log.map(l => `<li><span class="muted">${l.date}</span> <b>${esc(l.title)}</b> ${esc(l.choice)}${l.ok === true ? ' <i class="good">success</i>' : l.ok === false ? ' <i class="bad">failed</i>' : ''}</li>`).join('')}</ol></details>
      <p class="fine">World seed <b>${esc(G.seed)}</b>. Pace of progress in this world: ${G.w.h.pace < 0.95 ? 'slow' : G.w.h.pace < 1.35 ? 'moderate' : 'fast'}. Alignment turned out ${(a => a > 0.4 ? 'easier than' : a < -0.4 ? 'harder than' : 'about as hard as')(G.w.h.alignDrift + G.w.h.alignReveal / 12)} feared.${G.w.h.wallAt ? ' A scaling wall was waiting at capability ' + Math.round(G.w.h.wallAt) + '.' : ''}</p>
      <div class="row"><button class="primary" id="again">Live another life</button><button id="same">Replay this world with a new character</button></div></article>`;
    $('#again').onclick = () => { SG.clearSave(); G = null; cfg = Object.assign(defaultCfg(), { name: cfg ? cfg.name : '' }); startCreator(); };
    $('#same').onclick = () => { const seed = G.seed; SG.clearSave(); G = null; cfg = Object.assign(defaultCfg(), { seed }); startCreator(); };
    const svg = $('#endchart'), hit = $('#hit'), tip = $('#tip'), xh = $('#xh'), n = G.hist.length;
    hit.addEventListener('pointermove', ev => {
      const r = hit.getBoundingClientRect(), i = Math.round((ev.clientX - r.left) / r.width * (n - 1)), row = G.hist[SG.clamp(i, 0, n - 1)];
      const X = 34 + i / Math.max(1, n - 1) * (640 - 34 - 118); xh.setAttribute('x1', X); xh.setAttribute('x2', X);
      tip.hidden = false; tip.innerHTML = `<b>${(i % 2 ? 'Jul–Dec ' : 'Jan–Jun ') + (2027 + Math.floor(i / 2))}</b>` + SERIES.map(s => `<div><i style="background:${s[2]}"></i>${s[0]}<em>${row[s[1]]}</em></div>`).join('');
      const fr = svg.getBoundingClientRect(); tip.style.left = Math.min(fr.width - 170, Math.max(0, ev.clientX - fr.left + 12)) + 'px';
    });
    hit.addEventListener('pointerleave', () => { tip.hidden = true; xh.setAttribute('x1', -9); xh.setAttribute('x2', -9); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', SG.boot); else SG.boot();
})(window.SG);
