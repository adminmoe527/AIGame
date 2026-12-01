// Headless Monte Carlo: plays N full games with random legal choices and reports outcome distributions.
// Usage: node test/sim.js [N]
global.window = global;
['data', 'engine', 'events', 'endings'].forEach(f => require('../js/' + f + '.js'));
const SG = global.SG, N = +process.argv[2] || 2000;
let s = 12345; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const pick = a => a[Math.floor(r() * a.length)];
const worlds = {}, verdicts = {}, seen = {}, causes = {}; let turns = 0, dead = 0, quiet = 0, events = 0, years = [];
for (let n = 0; n < N; n++) {
  const stats = {}; SG.STATS.forEach(x => { stats[x.id] = 8 + Math.floor(r() * 8); });
  const G = SG.newGame({ name: 'T', age: 18 + Math.floor(r() * 45), city: pick(SG.CITIES).id, setting: pick(SG.SETTINGS).id, bg: pick(SG.BACKGROUNDS).id, circ: pick(SG.CIRCUMSTANCES).id, fam: pick(SG.FAMILY).id, stats, skills: [pick(SG.SKILLS).id, pick(SG.SKILLS).id, pick(SG.SKILLS).id], seed: 'mc' + n });
  let guard = 0;
  while (G.phase !== 'end' && guard++ < 500) {
    if (G.phase === 'event') {
      const v = SG.view(G); if (!v.text || /undefined|\{[a-zA-Z]+\}/.test(v.text)) throw new Error('bad text ' + v.id + ': ' + v.text);
      seen[v.id] = (seen[v.id] || 0) + 1; events++; if (v.id === 'quiet') quiet++;
      if (r() < 0.4) SG.probe(G, pick(['social', 'mind', 'grit']));
      const ok = v.choices.filter(c => !c.locked); if (!ok.length) throw new Error('no legal choice in ' + v.id);
      const res = SG.choose(G, pick(ok).i);
      if (!res.text || /undefined|NaN|\{[a-zA-Z]+\}/.test(res.text)) throw new Error('bad result ' + v.id + ': ' + res.text);
      res.deltas.forEach(d => { if (/NaN|undefined/.test(d.t)) throw new Error('bad delta ' + v.id + ' ' + d.t); });
    } else {
      const fl = SG.focusList(G).filter(x => !x.locked && (!x.sub || x.sub.some(y => !y.locked)) && (x.id !== 'move' || r() < 0.05));
      const f = pick(fl); SG.doFocus(G, f.id, f.sub ? pick(f.sub.filter(y => !y.locked)).id : undefined);
    }
    for (const k of ['health', 'stress', 'money', 'stake', 'bond', 'net']) if (!Number.isFinite(G.p[k])) throw new Error('non-finite ' + k);
  }
  if (G.phase !== 'end') throw new Error('game did not end, seed mc' + n);
  JSON.parse(JSON.stringify(G));
  const e = G.ending; worlds[e.world] = (worlds[e.world] || 0) + 1; verdicts[e.verdict] = (verdicts[e.verdict] || 0) + 1;
  if (e.dead) { dead++; const c = G.p.lastHarm.slice(0, 40); causes[c] = (causes[c] || 0) + 1; }
  e.paras.concat([e.worldText, e.closing || '']).forEach(t => { if (/undefined|NaN|\{[a-zA-Z]+\}/.test(t)) throw new Error('bad ending text: ' + t); });
  turns += G.turn; years.push(e.year);
  ['cap','align','ineq','gov','stab','tension','open','econ'].forEach(k=>{(global.M=global.M||{})[k]=(global.M[k]||[]).concat(Math.round(G.w[k]))});
}
const pct = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${(v / N * 100).toFixed(1).padStart(5)}%  ${k}`).join('\n');
console.log(`games ${N}  avg turns ${(turns / N).toFixed(1)}  died ${(dead / N * 100).toFixed(1)}%  quiet-event share ${(quiet / events * 100).toFixed(1)}%`);
years.sort(); console.log('end year p10/p50/p90', years[Math.floor(N * .1)], years[Math.floor(N * .5)], years[Math.floor(N * .9)]);
console.log('WORLD OUTCOMES\n' + pct(worlds)); console.log('VERDICTS\n' + pct(verdicts)); console.log('DEATH CAUSES\n' + pct(causes));
const never = SG.EVENTS.filter(e => !seen[e.id]).map(e => e.id);
console.log('events per game:', Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / N).toFixed(2)).join(', '));
console.log('never seen:', never.join(', ') || 'none');
if (never.length) process.exitCode = 1;

console.log('final world p10/p50/p90:', Object.entries(global.M).map(([k,a])=>{a.sort((x,y)=>x-y);return k+' '+a[Math.floor(N*.1)]+'/'+a[Math.floor(N*.5)]+'/'+a[Math.floor(N*.9)]}).join('  '));
