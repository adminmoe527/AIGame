// THRESHOLD — generated ambient sound (Web Audio, no audio files).
// Layers follow the simulation: mains hum at the local grid frequency, traffic/room tone, wind, rain,
// drone and server noise that grow with automation, unrest, and a slow pad whose harmony tracks the state of the world.
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const HZ60 = ['United States', 'Canada', 'Mexico', 'Brazil', 'Taiwan', 'South Korea'];
  const CHORDS = { calm: [1, 1.5, 2, 2.5], uneasy: [1, 1.5, 1.782, 2.378], dread: [1, 1.414, 1.888, 2.119], vast: [1, 1.5, 2.25, 3] };
  const A = SG.audio = { ctx: null, muted: false, n: {} };
  try { A.muted = localStorage.getItem('threshold.mute') === '1'; } catch (e) { /* no storage */ }
  A.init = function () {
    if (A.ctx) { if (A.ctx.state !== 'running') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = A.ctx = new AC(), n = A.n, G = v => { const g = c.createGain(); g.gain.value = v; return g; };
    n.master = G(A.muted ? 0 : 1); const comp = c.createDynamicsCompressor(); n.master.connect(comp); comp.connect(c.destination);
    const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.6; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7; const g = G(0); s.connect(fl); fl.connect(g); g.connect(n.master); s.start(); return { g, fl }; };
    const osc = (type, f, dest) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); o.start(); return o; };
    n.room = noise('lowpass', 1100); n.wind = noise('bandpass', 700, 0.5); n.rain = noise('highpass', 2600); n.crowd = noise('bandpass', 720, 1.1); n.server = noise('bandpass', 2100, 9);
    const lfo = (f, depth, param) => { const o = c.createOscillator(), g = G(depth); o.frequency.value = f; o.connect(g); g.connect(param); o.start(); };
    lfo(0.09, 0.06, n.wind.g.gain); lfo(0.31, 0.08, n.crowd.g.gain);
    n.humG = G(0); n.humG.connect(n.master); n.hum = [1, 2, 3, 4, 6].map((k, i) => { const g = G([0.6, 1, 0.7, 0.4, 0.2][i]); g.connect(n.humG); return osc('sine', 50 * k, g); });
    n.buzzG = G(0); const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 620; bf.Q.value = 2; bf.connect(n.buzzG); n.buzzG.connect(n.master); osc('sawtooth', 142, bf); osc('sawtooth', 187, bf); lfo(31, 0.5, bf.detune);
    n.padG = G(0); const pf = c.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 1700; const dl = c.createDelay(1.5), fb = G(0.42); dl.delayTime.value = 0.83;
    pf.connect(n.padG); pf.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(n.padG); n.padG.connect(n.master); n.padF = pf;
    n.pad = CHORDS.calm.map((r, i) => { const g = G(0.25); g.connect(pf); const o = osc(i % 2 ? 'triangle' : 'sine', 220 * r, g); lfo(0.05 + i * 0.03, 4, o.detune); return o; });
    if (c.state !== 'running') c.resume();
    A.sfxG = G(0.9); A.sfxG.connect(n.master); A.buf = buf;
    if (A.last) A.set(A.last);
  };
  A.set = function (s) { // s: {country, setting, cap, auto, stab, tension, align, weather, dark, war, night}
    A.last = s; const c = A.ctx; if (!c) return; const n = A.n, t = c.currentTime, to = (p, v, k) => p.setTargetAtTime(v, t, k || 1.5);
    const dens = s.setting === 'urban' ? 1 : s.setting === 'town' ? 0.6 : 0.25, live = s.dark ? 0.25 : 1;
    to(n.room.g.gain, 0.42 * dens * live * (0.5 + s.stab / 120)); to(n.wind.g.gain, 0.14 + (1 - dens) * 0.2 + (s.weather !== 'clear' ? 0.15 : 0));
    to(n.rain.g.gain, s.weather === 'rain' ? 0.22 : 0); to(n.crowd.g.gain, s.war ? 0.4 : s.stab < 34 ? 0.3 : 0);
    const mains = HZ60.includes(s.country) ? 60 : 50; n.hum.forEach((o, i) => to(o.frequency, mains * [1, 2, 3, 4, 6][i], 0.1));
    to(n.humG.gain, s.dark ? 0 : 0.035 + s.auto / 100 * 0.07); to(n.server.g.gain, s.dark ? 0 : Math.max(0, (s.cap - 46) / 54) * 0.5); to(n.buzzG.gain, s.dark ? 0 : Math.max(0, (s.auto - 10) / 90) * 0.09 * (0.5 + dens / 2));
    const mood = s.war || s.stab < 28 || s.align < 30 ? 'dread' : s.cap >= 85 && s.align >= 52 ? 'vast' : s.tension > 62 || s.stab < 45 || s.align < 45 ? 'uneasy' : 'calm';
    const root = mood === 'vast' ? 196 : mood === 'dread' ? 164.8 : 220 - Math.min(36, (s.cap - 34) * 0.6);
    n.pad.forEach((o, i) => to(o.frequency, root * CHORDS[mood][i], 3)); to(n.padG.gain, 0.3); to(n.padF.frequency, mood === 'vast' ? 3200 : mood === 'dread' ? 900 : 1700, 3);
  };
  A.toggle = function () { A.muted = !A.muted; try { localStorage.setItem('threshold.mute', A.muted ? '1' : '0'); } catch (e) { /* no storage */ } if (A.ctx) A.n.master.gain.setTargetAtTime(A.muted ? 0 : 1, A.ctx.currentTime, 0.05); return A.muted; };
  const tone = (f, at, len, vol, type) => { const c = A.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(A.sfxG); o.start(t); o.stop(t + len + 0.05); };
  const click = (at, vol, f) => { const c = A.ctx; if (!c) return; const s = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter(), t = c.currentTime + at; s.buffer = A.buf; fl.type = 'lowpass'; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); s.connect(fl); fl.connect(g); g.connect(A.sfxG); s.start(t, Math.random() * 2, 0.09); };
  A.step = () => click(0, 0.3, 900 + Math.random() * 700);
  A.blip = () => tone(660, 0, 0.12, 0.2, 'triangle');
  A.dice = () => { for (let i = 0; i < 9; i++) click(i * 0.055, 0.4, 3200); };
  A.result = ok => { if (ok) { tone(392, 0.55, 0.5, 0.22); tone(587, 0.68, 0.8, 0.22); } else { tone(311, 0.55, 0.6, 0.22); tone(233, 0.7, 1, 0.22); } };
  A.turn = () => { tone(196, 0, 3, 0.25); tone(294.5, 0, 2.4, 0.14); tone(392.4, 0.02, 1.6, 0.08); };
})(window.SG);
