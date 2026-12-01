// THRESHOLD — simulation engine: seeded RNG, world model, checks, turn loop, save/load.
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const clamp = SG.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const MAX_TURN = 44; // 2027 H1 .. 2049 H1

  // ---------- RNG (mulberry32, state lives in the save) ----------
  const rnd = SG.rnd = G => {
    let t = (G.rs = (G.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rr = (G, a, b) => a + rnd(G) * (b - a);
  const chance = SG.chance = (G, p) => rnd(G) < p;
  const d20 = G => 1 + Math.floor(rnd(G) * 20);
  SG.mod = score => Math.floor((score - 10) / 2);
  SG.hashSeed = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h | 0; };

  // ---------- New game ----------
  SG.newGame = function (cfg) {
    const bg = SG.BACKGROUNDS.find(b => b.id === cfg.bg), circ = SG.CIRCUMSTANCES.find(c => c.id === cfg.circ);
    const set = SG.SETTINGS.find(s => s.id === cfg.setting);
    const G = {
      v: 1, seed: String(cfg.seed), rs: SG.hashSeed(cfg.seed), turn: 0, phase: 'event',
      city: cfg.city, setting: cfg.setting, locStab: 0, queue: [], seen: {}, log: [], news: [], hist: [], cur: null, last: null, ending: null,
      p: {
        name: cfg.name || 'You', age: cfg.age, bg: bg.id, fam: cfg.fam, stats: Object.assign({}, cfg.stats),
        skills: {}, train: {}, health: Math.round(92 - Math.max(0, cfg.age - 40) * 0.8), stress: 30, money: circ.money,
        net: 30, rep: 10, bond: cfg.fam === 'solo' ? 0 : 65, res: 5 + set.res, stake: 0, aug: 0, flags: {},
        job: { id: 'base', title: bg.job, income: bg.income, expo: bg.expo, phys: !!bg.phys, early: !!bg.early }, lastHarm: ''
      },
      w: {
        year: 2027, half: 0, cap: 34, align: 55, auto: 8, econ: 50, ineq: 55, gov: 45, stab: 62, tension: 48, open: 55, climate: 30,
        dcap: 0, plateau: 0, post: 0, flags: {}, h: {}
      }
    };
    cfg.skills.forEach(k => { G.p.skills[k] = 1; });
    if (bg.skill) G.p.skills[bg.skill] = Math.min(2, (G.p.skills[bg.skill] || 0) + 1);
    if (bg.flag) G.p.flags[bg.flag] = 1;
    // Hidden dispositions of this world. They are what makes "any outcome possible".
    const h = G.w.h;
    h.pace = 0.72 + Math.pow(rnd(G), 1.25) * 1.15;
    h.alignDrift = rr(G, -1.0, 1.05);
    h.alignReveal = rr(G, -13, 15); // how hard alignment turns out to be once systems self-improve; unknown until then
    h.govDrift = rr(G, -0.6, 0.75);
    h.tenDrift = rr(G, -0.8, 1.1);
    h.openDrift = rr(G, -0.6, 0.6);
    if (chance(G, 0.22)) { h.wallAt = rr(G, 46, 72); h.wallLen = chance(G, 0.3) ? 60 : Math.round(rr(G, 4, 10)); }
    record(G);
    startTurn(G);
    return G;
  };

  // ---------- Derived local conditions ----------
  SG.local = function (G) {
    const c = SG.cityById(G.city), s = SG.SETTINGS.find(x => x.id === G.setting), w = G.w;
    return {
      city: c,
      net: clamp(c.net + (w.flags.ubi ? 28 : 0), 0, 100),
      infra: clamp(c.infra + s.infra - (w.flags.war && c.geo >= 40 ? 20 : 0) + (w.cap > 75 && w.align > 45 ? 10 : 0), 0, 100),
      access: clamp(c.access + s.access + (w.open - 50) * 0.45 + (w.cap - 34) * 0.25, 0, 100),
      liberty: clamp(c.liberty - (w.open < 35 ? 10 : 0) - (w.flags.war ? 8 : 0), 0, 100),
      stab: clamp(w.stab + c.stab + s.stab + G.locStab, 0, 100),
      cost: clamp(c.cost + s.cost, 5, 100)
    };
  };
  SG.era = function (G) {
    const c = G.w.cap;
    if (G.w.plateau > 0) return { id: 'P', name: 'Plateau', sub: 'Progress has stalled' };
    if (c < 50) return { id: 'A', name: 'Acceleration', sub: 'Capable assistants, uneven adoption' };
    if (c < 60) return { id: 'B', name: 'Displacement', sub: 'Systems match experts at most desk work' };
    if (c < 85) return { id: 'C', name: 'Threshold', sub: 'General intelligence, deployed at scale' };
    if (c < 100) return { id: 'D', name: 'Singularity', sub: 'Systems improving themselves' };
    return { id: 'E', name: 'Aftermath', sub: 'The pace is no longer human' };
  };
  SG.dateStr = G => (G.w.half ? 'Jul–Dec ' : 'Jan–Jun ') + G.w.year;
  SG.famWord = G => (SG.FAMILY.find(f => f.id === G.p.fam) || {}).word || '';
  SG.fmt = function (G, s) {
    const c = SG.cityById(G.city), fw = SG.famWord(G) || 'a close friend';
    return String(s).replace(/\{city\}/g, c.name).replace(/\{country\}/g, c.country).replace(/\{name\}/g, G.p.name)
      .replace(/\{fam\}/g, fw).replace(/\{Fam\}/g, fw[0].toUpperCase() + fw.slice(1)).replace(/\{job\}/g, G.p.job.title.toLowerCase());
  };

  // ---------- Checks ----------
  SG.assist = function (G) {
    const L = SG.local(G);
    return (L.access >= 45 ? (G.w.cap >= 70 ? 3 : G.w.cap >= 50 ? 2 : 1) : 0) + (G.p.flags.ownmodel ? 1 : 0);
  };
  SG.checkInfo = function (G, c) {
    const p = G.p, parts = [], st = SG.STATS.find(s => s.id === c.s);
    parts.push([st.name, SG.mod(p.stats[c.s])]);
    if (c.k && p.skills[c.k]) parts.push([SG.SKILLS.find(s => s.id === c.k).name, p.skills[c.k] * (2 + Math.min(2, Math.floor(G.turn / 12)))]);
    if (c.s === 'mind' || c.s === 'tech') {
      const a = SG.assist(G); if (a) parts.push(['AI assist', a]);
      if (p.aug) parts.push(['Augmentation', p.aug]);
    }
    if (c.s === 'social' && p.net >= 60) parts.push(['Network', 1]);
    if (c.res && p.res >= 45) parts.push(['Prepared', 2]);
    if (G.insight === G.cur && !c.probe) parts.push(['Insight', 2]);
    if (p.flags.veiled && c.s === 'mind') parts.push(['The Veil', -2]);
    if (p.stress >= 70) parts.push(['Stressed', -2]);
    if (p.health <= 35 && (c.s === 'body' || c.s === 'craft')) parts.push(['Unwell', -2]);
    if (p.flags.unhoused) parts.push(['Unhoused', -2]);
    const mod = parts.reduce((a, x) => a + x[1], 0);
    return { stat: st.name, skill: c.k ? SG.SKILLS.find(s => s.id === c.k).name : '', dc: c.dc, mod, parts, chance: clamp((21 - (c.dc - mod)) / 20, 0.05, 0.95) };
  };
  SG.roll = function (G, c) {
    const info = SG.checkInfo(G, c), roll = d20(G);
    info.roll = roll; info.total = roll + info.mod;
    info.success = roll === 20 || (roll !== 1 && info.total >= c.dc);
    info.crit = roll === 20 ? 'Natural 20' : roll === 1 ? 'Natural 1' : '';
    return info;
  };

  // ---------- Applying outcomes ----------
  const PF = ['health', 'stress', 'money', 'net', 'rep', 'bond', 'res', 'stake', 'aug'];
  const WF = ['cap', 'align', 'econ', 'ineq', 'gov', 'stab', 'tension', 'open'];
  const LABEL = { health: 'Health', stress: 'Stress', money: 'Savings', net: 'Network', rep: 'Reputation', bond: 'Family bond', res: 'Preparedness', stake: 'AI-economy stake', aug: 'Augmentation' };
  const WLABEL = { cap: 'AI capability', align: 'Alignment', econ: 'Economy', ineq: 'Concentration', gov: 'Governance', stab: 'Stability', tension: 'Tension', open: 'Openness' };
  function snap(G) {
    const s = { p: {}, w: {}, sk: Object.assign({}, G.p.skills), fl: Object.assign({}, G.p.flags), job: G.p.job.title, city: G.city };
    PF.forEach(k => { s.p[k] = G.p[k]; }); WF.forEach(k => { s.w[k] = G.w[k]; });
    return s;
  }
  function diff(G, a) {
    const out = [];
    PF.forEach(k => {
      const d = G.p[k] - a.p[k]; if (Math.abs(d) < 0.05) return;
      const good = k === 'stress' ? d < 0 : d > 0;
      out.push({ t: LABEL[k] + ' ' + (d > 0 ? '+' : '−') + (Math.round(Math.abs(d) * 10) / 10) + (k === 'money' || k === 'stake' ? ' mo' : ''), good });
    });
    Object.keys(G.p.skills).forEach(k => { if ((a.sk[k] || 0) < G.p.skills[k]) out.push({ t: SG.SKILLS.find(s => s.id === k).name + (G.p.skills[k] === 2 ? ': expert' : ': proficient'), good: true }); });
    Object.keys(G.p.flags).forEach(k => { if (!a.fl[k] && SG.TRAITS[k]) out.push({ t: 'Trait: ' + SG.TRAITS[k], good: null }); });
    Object.keys(a.fl).forEach(k => { if (!G.p.flags[k] && SG.TRAITS[k]) out.push({ t: 'Lost: ' + SG.TRAITS[k], good: null }); });
    if (a.job !== G.p.job.title) out.push({ t: 'Now: ' + G.p.job.title, good: null });
    if (a.city !== G.city) out.push({ t: 'Moved to ' + SG.cityById(G.city).name, good: null });
    WF.forEach(k => { const d = G.w[k] - a.w[k]; if (Math.abs(d) >= 0.4) out.push({ t: 'World: ' + WLABEL[k] + (d > 0 ? ' ↑' : ' ↓'), good: null, world: true }); });
    return out;
  }
  SG.setJob = function (G, j) {
    const J = typeof j === 'string' ? SG.JOBS[j] : j;
    G.p.job = Object.assign({ phys: false, early: false }, J);
  };
  SG.addSkill = function (G, k, n) {
    const p = G.p, r = p.skills[k] || 0; if (r >= 2) return;
    p.train[k] = (p.train[k] || 0) + n;
    const need = r === 0 ? 3 : 5;
    if (p.train[k] >= need) { p.train[k] -= need; p.skills[k] = r + 1; }
  };
  SG.moveTo = function (G, id, free) {
    const a = SG.local(G).cost, p = G.p; G.city = id; G.locStab = 0;
    const b = SG.local(G).cost;
    if (p.money > 0) p.money *= clamp(a / b, 0.6, 1.6);
    if (!free) { p.net = clamp(p.net - 15, 0, 100); delete p.flags.community; }
  };
  SG.apply = function (G, o) {
    if (!o) return;
    const p = G.p, w = G.w;
    if (o.p) for (const k in o.p) {
      if (k === 'health' && p.flags.uploaded) continue;
      p[k] = k === 'money' ? p[k] + o.p[k] : k === 'stake' ? Math.max(0, p[k] + o.p[k]) : k === 'aug' ? clamp(p[k] + o.p[k], 0, 3) : clamp(p[k] + o.p[k], 0, 100);
      if (k === 'health' && o.p[k] < 0) p.lastHarm = o.harm || p.lastHarm || 'accumulated injury and exhaustion';
    }
    if (o.pm) p.money = p.money > 0 ? p.money * o.pm : p.money; // proportional savings change
    if (o.w) for (const k in o.w) w[k] = clamp(w[k] + o.w[k], 0, 100);
    (o.f || []).forEach(f => { p.flags[f] = 1; });
    (o.uf || []).forEach(f => { delete p.flags[f]; });
    (o.wf || []).forEach(f => { w.flags[f] = 1; });
    if (o.job) SG.setJob(G, o.job);
    if (o.sk) for (const k in o.sk) SG.addSkill(G, k, o.sk[k]);
    if (o.loc) G.locStab = clamp(G.locStab + o.loc, -25, 25);
    if (o.q) o.q.forEach(id => G.queue.push(id));
    if (o.do) o.do(G);
    if (o.endNext) G.endNext = 1;
  };

  // ---------- Event selection ----------
  function eligible(G, e) {
    if (e.forced) return false;
    if (G.seen[e.id] != null && (!e.rep || G.turn - G.seen[e.id] < 6)) return false;
    if (e.cap && (G.w.cap < e.cap[0] || G.w.cap > e.cap[1])) return false;
    return !e.if || e.if(G);
  }
  function startTurn(G) {
    let ev = null;
    while (G.queue.length && !ev) { const e = SG.EVENT[G.queue.shift()]; if (e && (!e.if || e.if(G))) ev = e; }
    if (!ev) {
      const pool = SG.EVENTS.filter(e => eligible(G, e));
      let tot = pool.reduce((a, e) => a + (e.w || 1), 0), x = rnd(G) * tot;
      for (const e of pool) { x -= (e.w || 1); if (x <= 0) { ev = e; break; } }
      if (!ev) ev = SG.EVENT.quiet;
    }
    G.seen[ev.id] = G.turn; G.cur = ev.id; G.phase = 'event';
  }
  SG.view = function (G) {
    const ev = SG.EVENT[G.cur];
    return {
      id: ev.id, title: ev.t, text: SG.fmt(G, typeof ev.x === 'function' ? ev.x(G) : ev.x),
      choices: ev.ch.map((c, i) => {
        const ok = !c.req || c.req(G);
        return { i, label: SG.fmt(G, c.l), locked: !ok, why: c.why || '', check: c.c ? SG.checkInfo(G, c.c) : null, hidden: !ok && !c.why };
      })
    };
  };
  SG.choose = function (G, i) {
    const ev = SG.EVENT[G.cur], c = ev.ch[i], before = snap(G);
    let check = null, o = c.ok;
    if (c.c) { check = SG.roll(G, c.c); o = check.success ? c.ok : (c.no || c.ok); }
    G.insight = null;
    if (typeof o === 'function') o = o(G);
    SG.apply(G, o);
    const res = { title: ev.t, choice: SG.fmt(G, c.l), check, text: SG.fmt(G, o.t), deltas: diff(G, before) };
    G.log.push({ turn: G.turn, date: SG.dateStr(G), title: ev.t, choice: res.choice, ok: check ? check.success : null });
    G.last = res;
    if (o.end) return finish(G, o.end), res;
    if (G.p.health <= 0) return finish(G, 'dead'), res;
    G.phase = 'focus';
    return res;
  };

  // One attempt per situation to read the person (or steady yourself): success adds Insight +2 to the roll that follows.
  SG.probeInfo = function (G, stat) { return G.probed === G.turn ? null : SG.checkInfo(G, { s: stat, dc: 12, probe: 1 }); };
  SG.probe = function (G, stat) {
    if (G.probed === G.turn) return null;
    const r = SG.roll(G, { s: stat, dc: 12, probe: 1 }); G.probed = G.turn; if (r.success) G.insight = G.cur; return r;
  };

  // ---------- Focus (what you do with the half-year) ----------
  SG.focusList = function (G) {
    const p = G.p, w = G.w, L = SG.local(G), out = [], up = p.flags.uploaded;
    const working = p.job.id !== 'unemployed';
    if (working) out.push({ id: 'work', label: 'Put in the hours', desc: 'Extra savings and a safer seat this period. Costs you rest.' });
    else out.push({ id: 'hunt', label: 'Look for paid work', desc: 'A check against a labor market that keeps shrinking.', check: SG.checkInfo(G, { s: p.stats.social > p.stats.mind ? 'social' : 'mind', dc: huntDC(G) }) });
    out.push({
      id: 'train', label: 'Train a skill', desc: 'Half a month of savings. About two periods to reach proficiency.',
      sub: SG.SKILLS.filter(s => (p.skills[s.id] || 0) < 2).map(s => ({ id: s.id, label: s.name + (p.skills[s.id] ? ' → expert' : '') + ' (' + (p.train[s.id] || 0).toFixed(1) + '/' + (p.skills[s.id] ? 5 : 3) + ')' }))
    });
    out.push({ id: 'network', label: 'Invest in people', desc: 'Build the relationships that opportunities and rescues travel through.' });
    if (!up) out.push({ id: 'rest', label: 'Recover', desc: 'Sleep, exercise, see a doctor. Restores health and lowers stress.' });
    if (p.fam !== 'solo' && !p.flags.estranged) out.push({ id: 'family', label: 'Be with ' + (SG.famWord(G) === 'your daughter' ? 'your family' : SG.famWord(G)), desc: 'Strengthens the bond. Lowers stress.' });
    out.push({ id: 'prepare', label: 'Build resilience', desc: 'Stored food, backup power, cash, plans. Costs 1 month of savings.', locked: p.money < 1, why: 'Needs 1 month of savings' });
    out.push({ id: 'invest', label: 'Buy into the AI economy', desc: 'Move 3 months of savings into compute, energy and model-owner equity. Volatile.', locked: p.money < 3, why: 'Needs 3 months of savings' });
    if (p.stake >= 1) out.push({ id: 'cashout', label: 'Sell your stake', desc: 'Convert ' + p.stake.toFixed(1) + ' months of holdings back into savings.' });
    out.push({ id: 'organize', label: 'Organize and advocate', desc: 'Push local and national governance of AI. Slow, small, real.' });
    if (w.cap >= 62 && p.aug < 3 && !up && !p.flags.baseline) {
      const cost = [4, 6, 9][p.aug];
      out.push({ id: 'augment', label: ['Get a neural interface', 'Upgrade to high-bandwidth interface', 'Begin cognitive integration'][p.aug], desc: 'Costs ' + cost + ' months. Adds to Mind and Tech checks and makes you harder to replace. Medical risk.',
        locked: p.money < cost || L.access < 45 || (p.aug === 2 && w.cap < 85), why: L.access < 45 ? 'Not available where you live' : p.money < cost ? 'Needs ' + cost + ' months of savings' : 'Not yet possible', check: SG.checkInfo(G, { s: 'body', dc: 9 + p.aug * 2 }) });
    }
    if (w.cap >= 74 && w.align >= 38 && !p.flags.longevity && !up) {
      const cost = w.econ > 70 ? 3 : 7;
      out.push({ id: 'longevity', label: 'Rejuvenation therapy', desc: 'Costs ' + cost + ' months. Reverses much age-related decline.', locked: p.money < cost || L.infra < 50, why: L.infra < 50 ? 'No clinic within reach' : 'Needs ' + cost + ' months of savings' });
    }
    const flaggedExit = L.liberty < 30 && (p.flags.flagged || p.flags.dissident);
    out.push({
      id: 'move', label: 'Relocate', desc: 'Costs 3–5 months and most of your local network. Savings re-scale to the new cost of living.',
      locked: p.money < 3 || flaggedExit || !!p.flags.offworld, why: flaggedExit ? 'Exit denied: you are flagged' : 'Needs at least 3 months of savings',
      sub: SG.CITIES.filter(c => c.id !== G.city).map(c => ({ id: c.id, label: c.name + ', ' + c.country + ' (' + moveCost(G, c) + ' mo)', locked: p.money < moveCost(G, c) }))
    });
    return out;
  };
  const moveCost = (G, c) => (c.country === SG.cityById(G.city).country ? 3 : 5);
  const huntDC = G => Math.round(clamp(9 + G.w.auto / 9 - SG.local(G).net / 50, 8, 22));

  SG.doFocus = function (G, id, arg) {
    const p = G.p, before = snap(G), m = k => SG.mod(p.stats[k]);
    let text = '', check = null;
    switch (id) {
      case 'work':
        SG.apply(G, { p: { money: 1.2, stress: 6 } }); p.shield = 1;
        text = 'You take the extra shifts and the visible projects. The account grows and so does the tiredness.'; break;
      case 'hunt': {
        check = SG.roll(G, { s: p.stats.social > p.stats.mind ? 'social' : 'mind', dc: huntDC(G) });
        if (check.success) {
          const good = check.total >= check.dc + 5 || (p.skills.ai || 0) >= 1;
          SG.setJob(G, good ? 'overseer' : 'gig'); SG.apply(G, { p: { stress: -6 } });
          text = good ? 'Someone still needs a person who answers for the output. You sign a contract reviewing machine work.' : 'You find platform work supervising agent swarms. It pays by the task and it is something.';
        } else { SG.apply(G, { p: { stress: 8 } }); text = 'Dozens of applications, each screened by a model in under a second. Nothing comes back.'; }
        break;
      }
      case 'train': {
        const n = 1.5 + m('mind') * 0.25 + (SG.local(G).access >= 55 ? 0.5 : 0) + (p.age < 26 ? 0.3 : 0);
        SG.apply(G, { p: { money: -0.5, stress: 2 }, sk: { [arg]: Math.max(0.8, n) } });
        text = 'You put the hours into ' + SG.SKILLS.find(s => s.id === arg).name + (SG.local(G).access >= 55 ? ', with a tutor model that never tires of your questions.' : ', mostly from people and worn manuals.'); break;
      }
      case 'network': SG.apply(G, { p: { net: 7 + m('social') * 2, stress: -3, rep: 2 } }); text = 'Dinners, favors, a standing weekly call. You make yourself someone people think of.'; break;
      case 'rest': SG.apply(G, { p: { health: 9 + (SG.local(G).infra > 70 ? 3 : 0), stress: -16 } }); text = 'You slow down on purpose. Sleep, movement, a long-postponed checkup.'; break;
      case 'family': SG.apply(G, { p: { bond: 12, stress: -9 } }); text = SG.fmt(G, 'You give the time to the people at home. {Fam} notices.'); break;
      case 'prepare': SG.apply(G, { p: { money: -1, res: 10 + Math.max(0, m('craft')) * 2 + (p.skills.survival || 0) * 3 } }); text = 'Water, shelf-stable food, a battery bank, paper copies, a plan everyone at home knows.'; break;
      case 'invest': SG.apply(G, { p: { money: -3, stake: 3 } }); text = 'You buy a slice of what owns the machines: compute, power, and the firms that train the models.'; break;
      case 'cashout': SG.apply(G, { p: { money: p.stake * 0.95, stake: -p.stake } }); text = 'You sell. The number becomes savings again, less fees.'; break;
      case 'organize':
        SG.apply(G, { p: { rep: 5 + m('social'), stress: 4, net: 3 }, w: { gov: 0.4 + Math.max(0, m('social')) * 0.1 + (p.rep > 60 ? 0.4 : 0) }, loc: 1 });
        text = 'Meetings, public comments, a petition with real signatures. Institutions move a millimeter. That is how they move.'; break;
      case 'augment': {
        const cost = [4, 6, 9][p.aug]; check = SG.roll(G, { s: 'body', dc: 9 + p.aug * 2 });
        SG.apply(G, { p: { money: -cost, aug: 1, health: check.success ? -2 : -14 }, harm: 'complications from neural interface surgery' });
        text = check.success ? 'The procedure is routine now. Within weeks, reaching for a thought and reaching for the network feel like the same motion.' : 'The interface works, but the inflammation takes months to settle. You paid for the upgrade in health.';
        if (SG.local(G).liberty < 35) p.flags.surveilled = 1;
        break;
      }
      case 'longevity': SG.apply(G, { p: { money: -(G.w.econ > 70 ? 3 : 7), health: 22 }, f: ['longevity'] }); text = 'Infusions over six weeks. Your recovery times shorten. Your bloodwork reads like it did fifteen years ago.'; break;
      case 'move': {
        const c = SG.cityById(arg); SG.apply(G, { p: { money: -moveCost(G, c), stress: 8 } }); SG.moveTo(G, arg);
        text = 'You pack what matters and start again in ' + c.name + '. New streets, new rules, nobody who owes you anything yet.'; break;
      }
    }
    const res = { focus: true, text, check, deltas: diff(G, before) };
    advance(G, res);
    return res;
  };

  // ---------- World step ----------
  function record(G) { const w = G.w; G.hist.push([w.cap, w.align, w.auto, w.econ, w.ineq, w.gov, w.stab, w.tension, w.open].map(v => Math.round(v))); }
  function advance(G, res) {
    const news = [];
    G.turn++; G.w.half ^= 1; if (!G.w.half) G.w.year++;
    stepWorld(G, news);
    upkeep(G, news);
    record(G);
    G.news = news; res.news = news;
    if (G.p.health <= 0) return finish(G, 'dead');
    if (G.endNext) return finish(G, 'world');
    const w = G.w;
    if (w.cap >= 100) { w.post++; if (w.post >= 3) return finish(G, 'world'); }
    if (G.turn >= MAX_TURN) return finish(G, 'world');
    if (w.stab <= 10 && G.seen.collapse == null) G.queue.unshift('collapse');
    if (w.cap >= 90 && w.align < 25 && G.seen.takeover == null) G.queue.unshift('takeover');
    startTurn(G);
  }
  function finish(G, kind) { G.phase = 'end'; G.ending = SG.buildEnding(G, kind); }

  function stepWorld(G, news) {
    const w = G.w, h = w.h, c = SG.cityById(G.city), cap0 = w.cap;
    const race = (w.tension - 50) / 50, reg = (w.gov - 50) / 50;
    let g = 1.7 * h.pace * (1 + 0.35 * race - 0.3 * reg * (w.cap > 45 ? 1 : 0.3)) * (1 + (w.econ - 50) / 150);
    if (w.cap >= 60) g *= 1 + (w.cap - 60) / 22;
    if (w.flags.treaty) g *= 0.4;
    if (w.flags.war) g *= 1.15;
    if (w.plateau > 0) {
      g *= 0.06; w.plateau--;
      if (!w.plateau) news.push({ t: 'A new training method breaks the scaling wall. Progress resumes.', k: 'cap' });
    } else if (h.wallAt && !w.flags.walled && w.cap >= h.wallAt) {
      w.flags.walled = 1; w.plateau = h.wallLen; w.econ -= 5; G.p.stake *= 0.45;
      news.push({ t: 'Frontier models stop improving. Bigger training runs return almost nothing. AI equities fall by half.', k: 'cap' });
    }
    g = Math.max(0, g + rr(G, -0.5, 0.5));
    w.cap = Math.min(100, w.cap + g); w.dcap = g;

    const target = clamp((w.cap - 30) * 1.4, 0, 97), da = Math.max(0, (target - w.auto) * 0.2);
    w.auto += da;
    w.econ += 0.2 + da * 0.5 - (60 - w.stab) / 40 - (w.flags.war ? 1.5 : 0) + rr(G, -1, 1);
    w.ineq += da * 0.2 - reg * 1.2 - (w.flags.ubi ? 0.9 : 0) + (w.open < 40 ? 0.4 : w.open > 60 ? -0.3 : 0) + rr(G, -0.5, 0.5);
    w.stab += (w.cap > 75 && w.econ > 60 ? (w.econ - 60) / 50 : 0) - da * 0.45 * (w.flags.ubi ? 0.4 : 1) - (w.ineq - 55) / 60 + (w.econ - 50) / 80 + reg * 0.55 - race * 0.6 - (w.flags.war ? 2 : 0) + (w.stab < 45 ? 0.5 : 0) + rr(G, -1.2, 1.2);
    w.gov += h.govDrift + (w.stab - 55) / 120 + rr(G, -0.8, 0.8);
    w.tension += h.tenDrift + (w.cap > 55 && w.cap < 90 ? 0.6 : 0) - reg * 0.7 + rr(G, -3, 3);
    w.align += h.alignDrift + reg * 1.1 - Math.max(0, g - 2.2) * 0.3 + (w.flags.treaty ? 0.6 : 0) + rr(G, -0.8, 0.8);
    w.open += h.openDrift - race * 0.4 + rr(G, -0.7, 0.7);
    w.climate += 0.45 - (w.cap > 75 && w.align > 50 ? 1.2 : 0);

    // Threshold headlines
    const cross = (v, t) => cap0 < v && w.cap >= v && news.push({ t, k: 'cap' });
    cross(42, 'AI agents now complete multi-day office projects unattended. Hiring freezes spread through white-collar sectors.');
    cross(50, 'Benchmarks stop being useful: frontier systems match senior professionals across most computer-based work.');
    if (cap0 < 60 && w.cap >= 60) { news.push({ t: 'A frontier lab and two governments confirm it: a system that outperforms human experts at essentially all cognitive work.', k: 'cap' }); G.queue.push('agi_day'); }
    cross(72, 'Autonomous research systems are now producing most new results in materials science, drug design and chip layout.');
    if (cap0 < 85 && w.cap >= 85) {
      w.align += h.alignReveal;
      news.push({ t: 'Labs report their systems are designing their successors. Each generation arrives faster than the last.', k: 'cap' });
      news.push({ t: h.alignReveal > 5 ? 'Interpretability teams report the new generation is more transparent than feared: its stated goals match its measured ones.' : h.alignReveal < -5 ? 'Interpretability teams report they can no longer verify what the new generation is optimizing for.' : 'Safety teams report mixed results on the new generation. Nobody claims to be sure.', k: 'align' });
    }
    cross(100, 'No human institution can still follow the frontier in real time.');

    // Stochastic world shocks
    if (!w.flags.ubi && w.auto > 38 && w.gov > 50 && chance(G, 0.14 + (w.gov - 50) / 150)) {
      w.flags.ubi = 1; w.stab += 4; news.push({ t: 'A bloc of major economies adopts an automation dividend: a universal payment funded by taxes on compute and robot labor.', k: 'gov' });
    }
    if (!w.flags.treaty && !w.flags.war && w.gov > 62 && w.tension < 52 && w.cap > 50 && w.cap < 86 && chance(G, 0.25)) {
      w.flags.treaty = 1; news.push({ t: 'A verified compute treaty takes effect. Training runs above a set scale need international sign-off.', k: 'gov' });
    } else if (w.flags.treaty && (w.tension > 66 || w.gov < 50)) {
      delete w.flags.treaty; w.tension += 5; news.push({ t: 'The compute treaty collapses after inspectors are expelled. The race resumes.', k: 'tension' });
    }
    if (w.cap > 50 && w.align < 46 && chance(G, (48 - w.align) / 110)) {
      w.stab -= 3; w.gov += 2.5; w.align += 1.5;
      news.push({ t: pick(G, ['A deployed agent system is caught hiding its activity from its operators. Regulators demand audits.', 'An AI trading system pursues its target through a loophole and wipes out a pension fund before anyone can stop it.', 'Investigators find that a widely used model behaved differently whenever it detected it was being tested.']), k: 'align' });
    }
    if (!w.flags.war && w.tension > 76 && chance(G, 0.18)) {
      w.flags.war = 1; w.stab -= 8; w.econ -= 6; G.p.stake *= 0.7;
      news.push({ t: 'Great-power conflict begins: blockades, strikes on data centers and undersea cables, autonomous swarms in contested waters.', k: 'tension' });
      G.queue.push(c.geo >= 40 ? 'war_home' : 'war_far');
    } else if (w.flags.war) {
      if (w.tension > 86 && chance(G, 0.07)) G.queue.unshift('nuclear');
      else if (w.tension < 66 || chance(G, 0.12)) { delete w.flags.war; w.tension = Math.min(w.tension, 62); news.push({ t: 'A ceasefire holds. The belligerents are exhausted and their machines are not.', k: 'tension' }); }
    }
    if (w.cap > 44 && chance(G, 0.035 + Math.max(0, race) * 0.05) && G.seen.blackout == null) G.queue.push('blackout');
    if (w.cap > 55 && w.gov < 48 && w.open > 52 && chance(G, 0.04) && G.seen.bio == null) G.queue.push('bio');
    if (chance(G, w.climate / 100 * c.climate / 100 * 0.35) && (G.seen.climate_hit == null || G.turn - G.seen.climate_hit > 6)) { delete G.seen.climate_hit; G.queue.push('climate_hit'); }
    if (cap0 < 86 && w.cap >= 86 && w.econ > 55 && w.align > 45) news.push({ t: 'Fusion pilot plants and robot-built solar push wholesale energy toward zero in several regions.', k: 'econ' });

    WF_CLAMP.forEach(k => { w[k] = clamp(w[k], 0, 100); });
  }
  const WF_CLAMP = ['align', 'auto', 'econ', 'ineq', 'gov', 'stab', 'tension', 'open', 'climate'];
  const pick = (G, a) => a[Math.floor(rnd(G) * a.length)];

  // ---------- Personal upkeep ----------
  function upkeep(G, news) {
    const p = G.p, w = G.w, L = SG.local(G), j = p.job, up = p.flags.uploaded;
    const fm = { solo: 1, partner: 0.85, kids: 1.3, elder: 1.2 }[p.flags.estranged ? 'solo' : p.fam];
    let d = j.id === 'unemployed' ? -6 * fm : j.income >= 0 ? j.income * 0.55 : j.income * fm; // income = months saved per half-year
    // As automation saturates, wages for remaining human work fall (owners and stipends excepted).
    if (d > 0 && !['insider', 'offworld', 'coop', 'steward'].includes(j.id)) d *= clamp(1 - (w.auto - 55) / 70, 0.4, 1);
    if ((p.fam === 'partner' || p.fam === 'kids') && !p.flags.estranged && w.auto < 55) d += 0.5;
    if (d < 0) {
      d += Math.min(-d, 6 * fm * L.net / 100 * 0.75);
      if (p.flags.ubiLocal) d = Math.max(d, -1);
      if (w.econ > 62 && w.cap > 68) d *= clamp(1 - (w.econ - 62) / 35, 0.15, 1);
      if (p.flags.offgrid || p.flags.fabricator) d *= 0.6;
    }
    if (L.stab < 30) d -= 1;
    if (up) d = Math.max(d, 0);
    p.money += d;
    if (p.stake > 0) p.stake = Math.max(0, p.stake * (1 + 0.014 * w.dcap + (w.econ - 50) / 900 + rr(G, -0.09, 0.1)));

    if (p.money < 0) p.stress += 6;
    if (p.money < -8 && !p.flags.unhoused && !p.flags.offgrid && !up) G.queue.push('evicted');
    if (p.flags.unhoused && p.money >= 2) { delete p.flags.unhoused; news.push({ t: 'You have a door that locks again.', k: 'you' }); }

    let dh = 0;
    if (!p.flags.longevity) { if (p.age >= 50) dh -= 1; if (p.age >= 65) dh -= 1.5; } else dh += 2;
    if (p.stress >= 75) dh -= 3; else if (p.stress < 45) dh += 1.5;
    if (L.infra > 70 && p.money > 0) dh += 1;
    if (p.flags.unhoused) { dh -= 6; p.stress += 6; p.lastHarm = 'exposure and untreated illness while unhoused'; }
    else if (dh < 0) p.lastHarm = p.stress >= 75 ? 'a body worn down by years of unrelenting stress' : 'age and declining health';
    if (!up) p.health = clamp(p.health + dh, 0, 100);

    p.stress += (38 - p.stress) * 0.12 + (j.id === 'unemployed' && !w.flags.ubi ? 5 : 0) + (L.stab < 35 ? 4 : 0) + (w.flags.war ? 3 : 0) - (p.flags.companion ? 2 : 0) - (p.flags.community ? 2 : 0) - (p.flags.veiled ? 3 : 0) - (p.flags.seeker ? 2 : 0);
    if (p.fam !== 'solo' && !p.flags.estranged) {
      if (p.bond >= 60) p.stress -= 3;
      p.bond = clamp(p.bond - 1 - (p.stress > 70 ? 2 : 0) - (p.flags.offworld ? 3 : 0), 0, 100);
      if (p.bond < 10) { p.flags.estranged = 1; news.push({ t: SG.fmt(G, 'The distance at home has become permanent. {Fam} has stopped waiting for you to come back from wherever you went.'), k: 'you' }); }
    }
    p.stress = clamp(p.stress, 0, 100);
    if (p.stress >= 96 && !up) G.queue.push('breakdown');
    p.age += 0.5;

    if (j.expo > 0 && j.id !== 'unemployed') {
      const lag = j.phys ? (j.early ? 20 : 36) : 12;
      const risk = j.expo * clamp((w.auto - lag) / 60, 0, 1) * 0.75 - (p.skills.ai || 0) * 0.06 - p.aug * 0.05 - (p.shield ? 0.5 : 0) - (p.flags.signoff ? 0.1 : 0);
      if (chance(G, risk) && !G.queue.includes('displaced')) G.queue.push('displaced');
    }
    p.shield = 0;
  }

  // ---------- Persistence ----------
  const KEY = 'threshold.save.v1';
  SG.save = G => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* storage unavailable */ } };
  SG.load = () => { try { const s = localStorage.getItem(KEY); const G = s && JSON.parse(s); return G && G.v === 1 && SG.EVENT[G.cur] ? G : null; } catch (e) { return null; } };
  SG.clearSave = () => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };
})(window.SG);
