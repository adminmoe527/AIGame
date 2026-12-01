// THRESHOLD — local view from the player's location.
// Sun position is computed from latitude, longitude, day of year and the shared UTC clock
// (same clock that drives the terminator on the globe). Particles obey gravity, drag and wind.
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const rgb = (c, a) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a == null ? 1 : a) + ')';
  // Sky colour keys by solar altitude (degrees): [zenith, horizon]
  const KEYS = [[-18, [4, 7, 16], [8, 12, 26]], [-8, [10, 18, 44], [38, 44, 78]], [-2, [28, 44, 96], [226, 120, 70]], [4, [52, 92, 168], [244, 172, 104]], [14, [48, 110, 200], [170, 204, 236]], [60, [30, 96, 196], [140, 190, 236]]];
  function skyCols(alt) {
    if (alt <= KEYS[0][0]) return [KEYS[0][1], KEYS[0][2]];
    for (let i = 1; i < KEYS.length; i++) if (alt <= KEYS[i][0]) { const t = (alt - KEYS[i - 1][0]) / (KEYS[i][0] - KEYS[i - 1][0]); return [mix(KEYS[i - 1][1], KEYS[i][1], t), mix(KEYS[i - 1][2], KEYS[i][2], t)]; }
    return [KEYS[5][1], KEYS[5][2]];
  }
  SG.solar = function (lat, lon) { // altitude (deg), hour angle (deg), local solar time (h)
    const c = SG.clock, dec = -23.44 * RAD * Math.cos(2 * Math.PI * (c.doy + 10) / 365);
    const lst = ((c.utc + lon / 15) % 24 + 24) % 24, H = (lst - 12) * 15 * RAD, p = lat * RAD;
    return { alt: Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H)) / RAD, H: (lst - 12) * 15, lst };
  };

  SG.Sky = function (canvas) {
    this.c = canvas; this.s = { lat: 0, lon: 0, setting: 'urban', seed: 1, cap: 34, auto: 8, infra: 70, stab: 60, war: false, weather: 'clear', dark: false };
    this.parts = []; this.drones = []; this.launch = null; this.b = null; this.last = 0;
  };
  SG.Sky.prototype.set = function (s) { const k = this.s.seed + this.s.setting; Object.assign(this.s, s); if (k !== this.s.seed + this.s.setting) this.b = null; };
  SG.Sky.prototype.build = function (w, h) {
    let x = this.s.seed * 9301 + 49297; const r = () => (x = (x * 9301 + 49297) % 233280) / 233280;
    const hz = h * 0.8, b = [], set = this.s.setting, n = set === 'urban' ? 46 : set === 'town' ? 30 : 9;
    for (let i = 0; i < n; i++) {
      const bw = set === 'rural' ? 10 + r() * 8 : 7 + r() * 16, bx = r() * w, mid = 1 - Math.abs(bx / w - 0.5) * 1.3;
      const bh = set === 'urban' ? 14 + r() * r() * 95 * (0.4 + mid) : set === 'town' ? 8 + r() * 22 : 6 + r() * 5;
      const win = []; for (let wy = 4; wy < bh - 2; wy += 5) for (let wx = 2; wx < bw - 2; wx += 4) win.push([wx, wy, r()]);
      b.push({ x: bx, w: bw, h: bh, win, d: r(), tw: r() });
    }
    b.sort((p, q) => p.d - q.d);
    const hills = []; for (let i = 0; i <= 24; i++) hills.push(hz - (set === 'rural' ? 10 + r() * 16 : 2 + r() * 5));
    const stars = []; for (let i = 0; i < 90; i++) stars.push([r() * w, r() * hz, 0.4 + r() * 0.6, r() * 6]);
    this.b = { b, hills, stars, w, h, hz, towers: [r() * 0.3 + 0.1, r() * 0.3 + 0.6, r() * 0.2 + 0.4] };
  };
  SG.Sky.prototype.draw = function (time) {
    const c = this.c, s = this.s, dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return null;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); this.b = null; }
    if (!this.b) this.build(w, h);
    const g = c.getContext('2d'), B = this.b, hz = B.hz, dt = cl(time - this.last, 0, 0.05); this.last = time;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const so = SG.solar(s.lat, s.lon), alt = so.alt, night = cl((-alt - 2) / 8, 0, 1), dayl = cl((alt + 6) / 14, 0, 1);
    let [zen, hor] = skyCols(alt);
    const haze = cl((45 - s.stab) / 45, 0, 1) * 0.5 + (s.weather !== 'clear' ? 0.45 : 0); // smoke and overcast flatten the sky
    const grey = mix([20, 22, 28], [150, 152, 158], dayl); zen = mix(zen, grey, haze); hor = mix(hor, mix(grey, [120, 96, 80], cl((45 - s.stab) / 45, 0, 1)), haze);
    const gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, rgb(zen)); gr.addColorStop(1, rgb(hor)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // stars
    if (night > 0 && haze < 0.6) B.stars.forEach(st => { g.fillStyle = 'rgba(235,240,255,' + (night * st[2] * (0.75 + 0.25 * Math.sin(time * 2 + st[3])) * (1 - haze)) + ')'; g.fillRect(st[0], st[1], 1.2, 1.2); });
    // orbital swarm: an equatorial belt appears at altitude (90 - |lat|) toward the equator, sunlit after dusk
    if (s.cap >= 85 && night > 0.2 && haze < 0.6) {
      const top = hz - (90 - Math.abs(s.lat)) / 90 * hz * 0.92; g.fillStyle = 'rgba(170,215,255,' + 0.75 * night + ')';
      for (let i = 0; i < 70; i++) { const u = ((i / 70 + time * 0.004) % 1), xx = u * w, yy = hz - (hz - top) * Math.sin(u * Math.PI); g.fillRect(xx, yy + ((i * 7) % 3) - 1, 1.3, 1.3); }
    }
    // sun: x from hour angle (looking toward the equator), y from altitude
    if (alt > -6) {
      const sx = w / 2 + (s.lat >= 0 ? 1 : -1) * so.H / 100 * (w / 2), sy = hz - alt / 75 * hz, low = cl(1 - alt / 20, 0, 1);
      const sc = mix([255, 250, 235], [255, 150, 70], low), rg = g.createRadialGradient(sx, sy, 0, sx, sy, 60);
      rg.addColorStop(0, rgb(sc, 0.9 * (1 - haze * 0.7))); rg.addColorStop(0.12, rgb(sc, 0.45 * (1 - haze))); rg.addColorStop(1, rgb(sc, 0));
      g.fillStyle = rg; g.fillRect(sx - 60, sy - 60, 120, 120); g.fillStyle = rgb(sc, 1 - haze * 0.6); g.beginPath(); g.arc(sx, sy, 5, 0, 7); g.fill();
    }
    // terrain and buildings
    const sil = mix([10, 13, 20], [52, 62, 78], dayl * (1 - haze * 0.4)), tech = cl((s.cap - 50) / 45, 0, 1);
    g.fillStyle = rgb(mix(sil, hor, 0.35)); g.beginPath(); g.moveTo(0, h);
    B.hills.forEach((y, i) => g.lineTo(i / 24 * w, y)); g.lineTo(w, h); g.fill();
    const power = s.dark ? 0 : cl(s.infra / 100, 0.15, 1) * (s.stab < 25 ? 0.45 : 1), wcol = mix([255, 196, 110], [190, 225, 255], tech);
    if (s.cap >= 70 && s.setting !== 'rural') B.towers.forEach((tx, i) => { // robot-built towers of the late era
      const th = (58 + i * 16) * cl((s.cap - 70) / 15, 0.15, 1); g.fillStyle = rgb(mix(sil, hor, 0.2)); g.fillRect(tx * w, hz - th, 7, th);
      if (night > 0.1 && power > 0.3) { g.fillStyle = rgb(wcol, 0.7 * night); for (let y = 3; y < th - 2; y += 4) g.fillRect(tx * w + 2, hz - th + y, 3, 1.4); }
    });
    B.b.forEach(b => {
      g.fillStyle = rgb(mix(sil, hor, 0.3 * (1 - b.d))); g.fillRect(b.x, hz - b.h, b.w, b.h + 2);
      if (night > 0.1) b.win.forEach(wn => { if (wn[2] < power * 0.62) { g.fillStyle = rgb(wcol, night * (0.55 + 0.4 * wn[2])); g.fillRect(b.x + wn[0], hz - b.h + wn[1], 1.8, 2.2); } });
    });
    g.fillStyle = rgb(mix([6, 8, 13], [30, 38, 46], dayl)); g.fillRect(0, hz, w, h - hz);
    // data centre with cooling plume (appears once compute build-out reaches the area)
    const P = this.parts;
    if (s.cap >= 46 && s.setting !== 'urban') { g.fillStyle = rgb(mix(sil, [20, 26, 36], 0.5)); g.fillRect(w * 0.72, hz - 9, 54, 10); if (night > 0.1 && power > 0) { g.fillStyle = rgb([150, 210, 255], 0.8 * night); g.fillRect(w * 0.72 + 3, hz - 4, 48, 1.2); } if (Math.random() < 0.3) P.push({ x: w * 0.72 + 10 + Math.random() * 34, y: hz - 9, vx: 0, vy: -9, life: 5, k: 'steam' }); }
    // unrest: fires and buoyant smoke
    if (s.stab < 34 || s.war) for (let i = 0; i < (s.war ? 3 : s.stab < 22 ? 2 : 1); i++) {
      const fx = w * (0.2 + 0.3 * i + 0.05 * Math.sin(s.seed + i)); if (Math.random() < 0.5) P.push({ x: fx + Math.random() * 6, y: hz - 6, vx: 0, vy: -7, life: 7, k: 'smoke' });
      const fg = g.createRadialGradient(fx + 3, hz - 4, 0, fx + 3, hz - 4, 16); fg.addColorStop(0, 'rgba(255,140,50,' + (0.55 + 0.25 * Math.sin(time * 9 + i)) + ')'); fg.addColorStop(1, 'rgba(255,90,30,0)'); g.fillStyle = fg; g.fillRect(fx - 14, hz - 20, 34, 22);
    }
    // precipitation: rain ~9 m/s terminal velocity, snow ~1 m/s; scene scale ~4 px per metre near field
    const wind = 6 * Math.sin(time * 0.13 + s.seed);
    if (s.weather === 'rain') for (let i = 0; i < 5; i++) P.push({ x: Math.random() * (w + 60) - 30, y: -4, vx: wind * 3, vy: 230, life: 1.2, k: 'rain' });
    if (s.weather === 'snow' && Math.random() < 0.8) P.push({ x: Math.random() * w, y: -3, vx: wind, vy: 26, life: 8, k: 'snow' });
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.life -= dt;
      if (p.k === 'smoke' || p.k === 'steam') { p.vy += (-2 - p.vy * 0.4) * dt; p.vx += (wind - p.vx) * 0.5 * dt; } // buoyancy vs drag, entrained by wind
      if (p.k === 'snow') p.vx += (wind + 8 * Math.sin(time * 2 + p.y * 0.1) - p.vx) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0 || p.y > hz + 2) { P.splice(i, 1); continue; }
      if (p.k === 'rain') { g.strokeStyle = rgb(mix([120, 140, 170], [200, 215, 235], dayl), 0.5); g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - 7); g.stroke(); }
      else if (p.k === 'snow') { g.fillStyle = 'rgba(240,244,250,.85)'; g.fillRect(p.x, p.y, 1.6, 1.6); }
      else { const a = cl(p.life / 6, 0, 1) * (p.k === 'smoke' ? 0.34 : 0.16), rr = (p.k === 'smoke' ? 4 : 3) + (7 - p.life) * 1.6; g.fillStyle = p.k === 'smoke' ? 'rgba(28,24,24,' + a + ')' : rgb(mix([60, 66, 80], [235, 238, 245], dayl), a); g.beginPath(); g.arc(p.x, p.y, rr, 0, 7); g.fill(); }
    }
    if (P.length > 500) P.splice(0, P.length - 500);
    // drones: constant-altitude lanes, count follows automation
    const nd = s.dark ? 0 : Math.round(cl((s.auto - 10) / 6, 0, 14) * (s.setting === 'rural' ? 0.4 : 1));
    while (this.drones.length < nd) this.drones.push({ x: Math.random() * w, y: hz - 14 - Math.random() * 60, v: (12 + Math.random() * 22) * (Math.random() < 0.5 ? -1 : 1), ph: Math.random() * 6 });
    this.drones.length = Math.min(this.drones.length, nd);
    this.drones.forEach(d => { d.x += d.v * dt; if (d.x < -5) d.x = w + 5; if (d.x > w + 5) d.x = -5; const yy = d.y + Math.sin(time * 1.3 + d.ph) * 1.2; g.fillStyle = rgb(mix([230, 235, 245], [18, 22, 30], dayl)); g.fillRect(d.x - 2, yy, 4, 1.2); if (Math.sin(time * 6 + d.ph) > 0.6) { g.fillStyle = d.v > 0 ? '#57e38a' : '#ff5a4d'; g.fillRect(d.x, yy + 1.2, 1.4, 1.4); } });
    // orbital launches: constant thrust with a gravity turn; frequency rises with capability
    if (!this.launch && s.cap >= 66 && !s.dark && Math.random() < dt * (0.02 + (s.cap - 66) * 0.004)) this.launch = { x: w * (0.15 + Math.random() * 0.7), y: hz, vx: 0, vy: -4, t: 0, tr: [] };
    const L = this.launch; if (L) {
      L.t += dt; const pitch = cl(L.t / 9, 0, 1) * 1.15, a = 16; L.vx += Math.sin(pitch) * a * dt; L.vy += (-Math.cos(pitch) * a + 3) * dt; L.x += L.vx * dt; L.y += L.vy * dt; L.tr.push([L.x, L.y]); if (L.tr.length > 240) L.tr.shift();
      g.lineWidth = 1.4; for (let i = 1; i < L.tr.length; i++) { g.strokeStyle = 'rgba(255,236,210,' + (i / L.tr.length) * 0.5 + ')'; g.beginPath(); g.moveTo(L.tr[i - 1][0], L.tr[i - 1][1]); g.lineTo(L.tr[i][0], L.tr[i][1]); g.stroke(); }
      g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(L.x, L.y, 1.8, 0, 7); g.fill(); if (L.y < -10 || L.x > w + 10) this.launch = null;
    }
    return so;
  };
})(window.SG);
