// THRESHOLD — first-person 3D district.
// Sun direction, colour and shadow length are computed from the city's latitude/longitude, the in-game
// date and the shared UTC clock. The district is generated from the city, its setting and the state of the world.
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const RAD = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  // Solar position: altitude and azimuth (deg, azimuth clockwise from north), local solar time (h).
  SG.solar = function (lat, lon, hOff) {
    const c = SG.clock, dec = -23.44 * RAD * Math.cos(2 * Math.PI * (c.doy + 10) / 365);
    const lst = ((c.utc + lon / 15) % 24 + 24) % 24, H = ((hOff != null ? hOff : (lst - 12) * 15)) * RAD, p = lat * RAD, d = hOff != null ? -lat * 0.15 * RAD : dec;
    const sa = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H), alt = Math.asin(sa);
    const az = Math.atan2(-Math.sin(H) * Math.cos(d), Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(H));
    return { alt: alt / RAD, az: az / RAD, lst, dir: [Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az)] };
  };
  const KEYS = [[-18, [4, 7, 16], [8, 12, 26]], [-8, [10, 18, 44], [38, 44, 78]], [-2, [28, 44, 96], [226, 120, 70]], [4, [52, 92, 168], [244, 172, 104]], [14, [48, 110, 200], [170, 204, 236]], [60, [30, 96, 196], [140, 190, 236]]];
  function skyCols(alt) {
    const m = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    if (alt <= KEYS[0][0]) return [KEYS[0][1], KEYS[0][2]];
    for (let i = 1; i < KEYS.length; i++) if (alt <= KEYS[i][0]) { const t = (alt - KEYS[i - 1][0]) / (KEYS[i][0] - KEYS[i - 1][0]); return [m(KEYS[i - 1][1], KEYS[i][1], t), m(KEYS[i - 1][2], KEYS[i][2], t)]; }
    return [KEYS[5][1], KEYS[5][2]];
  }

  // Places you can walk to. f: front-face direction (which way the door looks).
  const PLACES = SG.PLACES = {
    home: { name: 'Home', x: -15, z: 34, w: 14, d: 12, f: 'e', col: 0xd9a25f },
    shed: { name: 'Storage', x: -11, z: 50, w: 6, d: 6, f: 'e', col: 0x9aa3ad, low: 1 },
    work: { name: 'Workplace', x: 28, z: -16, w: 20, d: 14, f: 's', col: 0x7fb7e6 },
    civic: { name: 'Civic Hall', x: -30, z: -16, w: 20, d: 14, f: 's', col: 0xd6d0c2 },
    clinic: { name: 'Clinic', x: 56, z: -15, w: 14, d: 12, f: 's', col: 0x7fd6b8 },
    transit: { name: 'Transit', x: -58, z: -14, w: 16, d: 10, f: 's', col: 0xe6c15a, low: 1 },
    cafe: { name: 'Café', x: 18, z: 13, w: 10, d: 8, f: 'n', col: 0xe08a5a, low: 1 },
    bank: { name: 'Exchange', x: 34, z: 13, w: 10, d: 8, f: 'n', col: 0x9fb4d9, low: 1 },
    library: { name: 'Learning Centre', x: -24, z: 14, w: 14, d: 10, f: 'n', col: 0xc7a6e0, low: 1 }
  };
  const door = SG.doorOf = id => { const p = PLACES[id]; return p.f === 's' ? [p.x, p.z + p.d / 2 + 1.6] : p.f === 'n' ? [p.x, p.z - p.d / 2 - 1.6] : [p.x + p.w / 2 + 1.6, p.z]; };

  SG.World3D = function (host) {
    const T = window.THREE; this.ok = false; if (!T) return;
    try { this.r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { return; }
    const r = this.r; r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(r.domElement); this.host = host; this.T = T; this.ok = true;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(68, 1, 0.1, 2400); this.cam.rotation.order = 'YXZ';
    this.pl = { x: -5, z: 34, yaw: -Math.PI / 2, pitch: 0, bob: 0 }; this.keys = {}; this.enabled = false; this.targets = []; this.near = null; this.cols = [];
    this.st = { cap: 34, auto: 8, stab: 60, infra: 70, war: false, dark: false, weather: 'clear', liberty: 80, lat: 40, lon: 0 };
    this.onStep = null; this.slow = 0; this.key = '';
    // sky dome
    this.skyU = { zen: { value: new T.Color() }, hor: { value: new T.Color() }, sun: { value: new T.Vector3(0, 1, 0) }, sunCol: { value: new T.Color() }, night: { value: 0 }, haze: { value: 0 } };
    const sky = new T.Mesh(new T.SphereGeometry(2000, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 zen,hor,sun,sunCol;uniform float night,haze;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 n=normalize(d);float y=clamp(n.y,0.,1.);vec3 c=mix(hor,zen,pow(y,.5));if(n.y<0.)c=hor*(1.+n.y*1.5);
float s=max(dot(n,sun),0.);c+=sunCol*(smoothstep(.99988,.99996,s)*6.+pow(s,350.)*.9+pow(s,10.)*.22)*(1.-haze*.8);
float st=step(.9987,h(floor(n*260.)))*night*(1.-haze)*smoothstep(0.,.15,n.y);c+=vec3(st*.9);
gl_FragColor=vec4(c,1.);}`
    }));
    sky.frustumCulled = false; this.scene.add(sky); this.sky = sky;
    this.sun = new T.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -75; sc.right = sc.top = 75; sc.near = 1; sc.far = 420; this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight(0xffffff, 0x3a342c, 0.5); this.scene.add(this.hemi);
    this.lamp = new T.PointLight(0xffc98a, 0, 26, 1.6); this.scene.add(this.lamp);
    this.scene.fog = new T.Fog(0x808890, 60, 520);
    const self = this, el = r.domElement; el.tabIndex = 0;
    addEventListener('keydown', e => { if (!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) self.keys[e.code] = 1; });
    addEventListener('keyup', e => { self.keys[e.code] = 0; });
    addEventListener('blur', () => { self.keys = {}; });
    let drag = false;
    el.addEventListener('mousedown', () => { if (!self.enabled) return; drag = true; if (el.requestPointerLock) { try { const q = el.requestPointerLock(); if (q && q.catch) q.catch(() => { }); } catch (e) { /* optional */ } } });
    addEventListener('mouseup', () => { drag = false; });
    addEventListener('mousemove', e => {
      if (!self.enabled || !(document.pointerLockElement === el || drag)) return;
      self.pl.yaw -= (e.movementX || 0) * 0.0023; self.pl.pitch = cl(self.pl.pitch - (e.movementY || 0) * 0.0023, -1.2, 1.2);
    });
  };
  const W = SG.World3D.prototype;
  W.release = function () { if (document.pointerLockElement === this.r.domElement && document.exitPointerLock) document.exitPointerLock(); this.keys = {}; };

  // ---------- textures ----------
  function facade(T, lit) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = lit ? '#000' : '#cfd2d6'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      if (lit) { if (Math.random() < 0.55) { g.fillStyle = Math.random() < 0.8 ? '#ffe2ad' : '#cfe6ff'; g.globalAlpha = 0.5 + Math.random() * 0.5; g.fillRect(x * 64 + 14, y * 64 + 12, 36, 34); g.globalAlpha = 1; } }
      else { g.fillStyle = '#3d4a5c'; g.fillRect(x * 64 + 14, y * 64 + 12, 36, 34); g.fillStyle = '#b9bdc2'; g.fillRect(x * 64 + 10, y * 64 + 48, 44, 3); }
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function label(T, text, bg) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 96); g.fillStyle = '#10151d'; g.font = '600 54px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text.toUpperCase(), 256, 52, 480); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  function puff(T) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  }

  // ---------- district generation ----------
  W.build = function (o) {
    const T = this.T, key = o.seed + '|' + o.setting; if (key === this.key) return; this.key = key;
    if (this.g) { this.scene.remove(this.g); this.g.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
    const g = this.g = new T.Group(); this.scene.add(g); this.cols = []; this.dyn = null; this.fx = [];
    let s = Math.abs(Math.round(o.seed * 1000)) % 233280 + 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const urban = o.setting === 'urban', rural = o.setting === 'rural', alat = Math.abs(o.lat), hot = o.climate > 62 && alat < 35, cold = alat > 55;
    this.puffTex = this.puffTex || puff(T);
    const std = (c, extra) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9, metalness: 0 }, extra || {}));
    const box = (w, h, d, m, x, y, z, shadow) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = shadow !== false; b.receiveShadow = true; g.add(b); return b; };
    // ground, roads, pavements
    const gcol = cold ? 0x6f786c : hot ? 0x9a8258 : rural ? 0x4f6a3a : 0x55664a;
    const ground = new T.Mesh(new T.PlaneGeometry(2400, 2400), std(gcol)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
    const road = std(rural ? 0x7a6a52 : 0x2c3036), pave = std(rural ? 0x7a6c56 : 0x6c7178);
    box(240, 0.04, 10, road, 0, 0.02, 0, false); box(8, 0.04, 240, road, 0, 0.021, 0, false);
    if (!rural) { [[0, -6.5, 240, 3], [0, 6.5, 240, 3]].forEach(p => box(p[2], 0.14, p[3], pave, p[0], 0.07, p[1], false)); [[-5.5, 0, 3, 240], [5.5, 0, 3, 240]].forEach(p => box(p[2], 0.14, p[3], pave, p[0], 0.071, p[1], false)); for (let x = -116; x < 118; x += 8) if (Math.abs(x) > 6) box(3, 0.02, 0.18, std(0xd8d8d0), x, 0.05, 0, false); }
    // building materials (shared, tinted)
    this.fTex = this.fTex || facade(T, false); this.eTex = this.eTex || facade(T, true);
    const tints = hot ? [0xe8d5b5, 0xd9b98f, 0xf0e6d2, 0xc9a37a, 0xe3c9a8] : cold ? [0xb0b8c4, 0xc9cfd6, 0x9aa6b5, 0xd6d0c2, 0x8f9aa8] : [0xb9a79a, 0xc8ccd2, 0xa5907e, 0xd9d4c8, 0x8f9aa8];
    this.bm = tints.map(c => new T.MeshStandardMaterial({ color: c, map: this.fTex, emissiveMap: this.eTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 }));
    const roof = std(0x4a4f57);
    const building = (x, z, w, d, h, mi) => {
      const geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv;
      for (let f = 0; f < 6; f++) { const su = (f < 2 ? d : w) / 12, sv = h / 12; for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * su, uv.getY(k) * sv); } }
      const m = this.bm[mi % this.bm.length], b = new T.Mesh(geo, [m, m, roof, roof, m, m]); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; g.add(b);
      this.cols.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]); return b;
    };
    const hmax = urban ? 12 + o.infra * 0.45 : rural ? 5 : 11;
    // landmark buildings with signs, doors and awnings
    this.signs = [];
    Object.keys(PLACES).forEach((id, i) => {
      const p = PLACES[id], h = p.low || rural ? 4.6 + (id === 'shed' ? -1.4 : 0) : id === 'home' ? (urban ? 21 : 7) : cl(hmax * 0.5, 9, 26);
      building(p.x, p.z, p.w, p.d, h, i);
      const dz = p.f === 's' ? 1 : p.f === 'n' ? -1 : 0, dx = p.f === 'e' ? 1 : 0, fx = p.x + dx * (p.w / 2 + 0.06), fz = p.z + dz * (p.d / 2 + 0.06), ry = p.f === 's' ? 0 : p.f === 'n' ? Math.PI : Math.PI / 2;
      const sign = new T.Mesh(new T.PlaneGeometry(Math.min(p.w - 1, 6.4), 1.2), new T.MeshBasicMaterial({ map: label(T, p.name, '#' + p.col.toString(16).padStart(6, '0')), fog: true }));
      sign.position.set(fx, 3.55, fz); sign.rotation.y = ry; g.add(sign); this.signs.push(sign);
      const dr = box(dx ? 0.12 : 1.5, 2.3, dx ? 1.5 : 0.12, std(0x1b2029), fx, 1.15, fz, false); dr.receiveShadow = false;
      box(dx ? 1.6 : 3.2, 0.14, dx ? 3.2 : 1.6, std(p.col), fx + dx * 0.8, 2.7, fz + dz * 0.8);
    });
    // filler blocks
    const lm = Object.keys(PLACES).map(id => PLACES[id]), clash = (x, z, w, d) => Math.abs(z) < 9 + d / 2 || Math.abs(x) < 8 + w / 2 || lm.some(p => Math.abs(p.x - x) < (p.w + w) / 2 + 2.5 && Math.abs(p.z - z) < (p.d + d) / 2 + 2.5);
    const trees = [];
    for (let i = 0; i < (rural ? 26 : 150); i++) {
      const w = 9 + rnd() * 12, d = 9 + rnd() * 12, x = (rnd() - 0.5) * 230, z = (rnd() - 0.5) * 230; if (clash(x, z, w, d)) continue;
      if (this.cols.some(c => x + w / 2 + 3 > c[0] && x - w / 2 - 3 < c[1] && z + d / 2 + 3 > c[2] && z - d / 2 - 3 < c[3])) { if (rnd() < 0.3) trees.push([x, z]); continue; }
      const near = 1 - Math.min(1, Math.hypot(x, z) / 150), h = rural ? 3.5 + rnd() * 3 : 6 + rnd() * rnd() * hmax * (0.6 + near * 1.6);
      building(x, z, w, d, h, Math.floor(rnd() * 5));
    }
    if (urban) for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, R = 170 + rnd() * 160, h = 30 + rnd() * rnd() * (60 + o.infra * 1.4); const b = new T.Mesh(new T.BoxGeometry(18 + rnd() * 16, h, 18 + rnd() * 16), this.bm[i % 5]); b.position.set(Math.cos(a) * R, h / 2, Math.sin(a) * R); g.add(b); }
    // trees: conifers in the cold, palms in the tropics, broadleaf elsewhere
    const trunk = std(0x5a4632), leaf = std(cold ? 0x2f5a3a : hot ? 0x4f7a3a : 0x3f7a3a);
    for (let i = 0; i < (rural ? 150 : urban ? 26 : 60); i++) { const x = (rnd() - 0.5) * 220, z = (rnd() - 0.5) * 220; if (Math.abs(z) < 8 || Math.abs(x) < 7) continue; trees.push([x, z]); }
    [[-9, 26], [-9, 42], [9, 30], [9, 46], [12, -9], [44, -9], [-14, -9], [-44, -9], [26, 9], [-10, 9]].forEach(p => trees.push(p));
    trees.forEach(p => {
      if (this.cols.some(c => p[0] > c[0] - 1.5 && p[0] < c[1] + 1.5 && p[1] > c[2] - 1.5 && p[1] < c[3] + 1.5)) return;
      const th = 2.2 + rnd() * 1.6; box(0.3, hot ? th * 2 : th, 0.3, trunk, p[0], (hot ? th * 2 : th) / 2, p[1]);
      const cr = cold ? new T.Mesh(new T.ConeGeometry(1.5, 4.2, 7), leaf) : new T.Mesh(new T.SphereGeometry(hot ? 1.6 : 1.9, 7, 5), leaf);
      cr.position.set(p[0], hot ? th * 2 + 0.3 : cold ? th + 1.9 : th + 1.2, p[1]); if (hot) cr.scale.y = 0.35; cr.castShadow = true; g.add(cr); this.cols.push([p[0] - 0.3, p[0] + 0.3, p[1] - 0.3, p[1] + 0.3]);
    });
    // street lamps
    this.lampM = new T.MeshStandardMaterial({ color: 0x222831, emissive: 0xffd9a0, emissiveIntensity: 0 }); const pole = std(0x30363f);
    this.lamps = []; for (let x = -100; x <= 100; x += 25) this.lamps.push([x, -5.4], [x + 12, 5.4]); for (let z = -100; z <= 100; z += 25) if (Math.abs(z) > 10) this.lamps.push([-4.6, z], [4.6, z + 12]);
    if (!rural) this.lamps.forEach(p => { box(0.14, 5, 0.14, pole, p[0], 2.5, p[1], false); const l = new T.Mesh(new T.SphereGeometry(0.22, 8, 6), this.lampM); l.position.set(p[0], 5.05, p[1]); g.add(l); });
    this.camM = new T.MeshBasicMaterial({ color: 0xff3b30 });
    this.pl.x = door('home')[0]; this.pl.z = door('home')[1]; this.pl.yaw = -Math.PI / 2; this.pl.pitch = 0;
    this.rnd = rnd; this.std = std;
  };

  // ---------- figures ----------
  W.person = function (robot, seed) {
    const T = this.T, g = new T.Group(), cols = [0x4a6fa5, 0x8a5a44, 0x5d7a5a, 0x9a8f7a, 0x7a4f6a, 0x3d4a5c, 0xa86f3d, 0x5a5f66], skins = [0xe0b090, 0xc68f6a, 0x8d5a3c, 0xf0c8a8, 0x6a4530];
    const k = Math.floor(seed * 97) % 8, body = this.std(robot ? 0xe8ebef : cols[k], robot ? { roughness: 0.35, metalness: 0.4 } : null), dark = this.std(robot ? 0x20252e : 0x2a2f38);
    const add = (geo, m, x, y, z, parent) => { const b = new T.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = true; (parent || g).add(b); return b; };
    add(new T.CylinderGeometry(0.19, 0.23, 0.68, 8), body, 0, 1.14, 0);
    add(new T.SphereGeometry(0.135, 10, 8), robot ? dark : this.std(skins[Math.floor(seed * 53) % 5]), 0, 1.66, 0);
    if (robot) add(new T.BoxGeometry(0.2, 0.045, 0.03), new T.MeshBasicMaterial({ color: 0x7fe0ff }), 0, 1.67, 0.125);
    g.legs = [-0.1, 0.1].map(x => { const p = new T.Group(); p.position.set(x, 0.8, 0); g.add(p); add(new T.BoxGeometry(0.13, 0.8, 0.15), dark, 0, -0.4, 0, p); return p; });
    g.arms = [-0.27, 0.27].map(x => { const p = new T.Group(); p.position.set(x, 1.42, 0); g.add(p); add(new T.BoxGeometry(0.09, 0.62, 0.1), body, 0, -0.31, 0, p); return p; });
    if (robot) g.scale.setScalar(1.06);
    return g;
  };
  W.setActor = function (a) { // the person (or machine) the current situation is with
    if (this.actor) { this.scene.remove(this.actor); this.actor = null; }
    if (!a || !this.ok) return;
    const m = this.person(a.kind === 'robot', a.seed || 0.37); m.position.set(a.x, 0, a.z); m.rotation.y = a.face || 0; this.scene.add(m); this.actor = m;
  };

  // ---------- per-turn state: traffic, robots, drones, unrest, era structures ----------
  W.update = function (st) {
    const T = this.T; Object.assign(this.st, st); if (!this.g) return;
    if (this.dyn) this.scene.remove(this.dyn); const d = this.dyn = new T.Group(); this.scene.add(d);
    const rnd = this.rnd, s = this.st, urban = s.setting === 'urban', rural = s.setting === 'rural', dens = urban ? 1 : rural ? 0.3 : 0.6;
    this.walkers = []; this.cars = []; this.drones = []; this.fires = []; this.smoke = [];
    const calm = cl(s.stab / 60, 0.25, 1), nh = Math.round(12 * dens * calm * (s.dark ? 0.4 : 1) * (s.cap > 88 ? 0.7 : 1)), nr = s.dark ? 0 : Math.round(cl((s.auto - 28) / 7, 0, 10) * (rural ? 0.5 : 1));
    for (let i = 0; i < nh + nr; i++) {
      const robot = i >= nh, m = this.person(robot, rnd()), along = rnd() < 0.6, side = rnd() < 0.5 ? -1 : 1;
      const w = { m, robot, ax: along ? 'x' : 'z', off: side * (along ? 6.5 : 5.5), p: (rnd() - 0.5) * 150, v: (robot ? 1.25 : 0.9 + rnd() * 0.6) * (rnd() < 0.5 ? -1 : 1), ph: rnd() * 6, seed: rnd() };
      d.add(m); this.walkers.push(w);
    }
    const human = Math.round(6 * dens * (1 - cl((s.cap - 36) / 30, 0, 1)) * calm), auto = s.dark ? 0 : Math.round(cl((s.cap - 36) / 7, 0, 7) * dens), carCols = [0x8a2f2f, 0x2f4a7a, 0xcfd2d6, 0x30343a, 0x6a6f3a];
    for (let i = 0; i < human + auto; i++) {
      const robo = i >= human, c = new T.Group(), dir = i % 2 ? 1 : -1;
      const b = new T.Mesh(new T.BoxGeometry(4.2, 0.8, 1.85), this.std(robo ? 0xf2f4f7 : carCols[i % 5], { roughness: 0.4, metalness: 0.3 })); b.position.y = 0.65; b.castShadow = true; c.add(b);
      const cab = new T.Mesh(new T.BoxGeometry(2.3, 0.62, 1.7), this.std(0x1a2029, { roughness: 0.2 })); cab.position.set(-0.1, 1.33, 0); c.add(cab);
      if (robo) { const l = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.16, 10), new T.MeshBasicMaterial({ color: 0x7fe0ff })); l.position.set(0, 1.74, 0); c.add(l); }
      const hl = new T.Mesh(new T.BoxGeometry(0.06, 0.16, 1.5), new T.MeshBasicMaterial({ color: 0xfff2cc })); hl.position.set(2.11, 0.7, 0); c.add(hl);
      c.rotation.y = dir > 0 ? 0 : Math.PI; d.add(c); this.cars.push({ m: c, x: (rnd() - 0.5) * 230, dir, v: robo ? 9 : 7 + rnd() * 4, z: dir > 0 ? 2.4 : -2.4 });
    }
    const nd = s.dark ? 0 : Math.round(cl((s.auto - 10) / 5, 0, 16) * (rural ? 0.5 : 1)) + (s.liberty < 45 ? 3 : 0);
    for (let i = 0; i < nd; i++) {
      const m = new T.Group(), b = new T.Mesh(new T.BoxGeometry(0.6, 0.12, 0.6), this.std(0x1c2028)); m.add(b);
      const l = new T.Mesh(new T.SphereGeometry(0.07, 6, 4), new T.MeshBasicMaterial({ color: i % 2 ? 0x57e38a : 0xff5a4d })); l.position.y = -0.1; m.add(l); m.light = l;
      d.add(m); this.drones.push({ m, r: 20 + rnd() * 70, a: rnd() * 6.28, v: (0.08 + rnd() * 0.12) * (rnd() < 0.5 ? -1 : 1), y: 14 + rnd() * 30, cx: (rnd() - 0.5) * 60, cz: (rnd() - 0.5) * 60 });
    }
    if (s.liberty < 45 && !rural) this.lamps.forEach((p, i) => { if (i % 2) return; const c = new T.Mesh(new T.BoxGeometry(0.22, 0.16, 0.34), this.std(0x15181d)); c.position.set(p[0], 4.4, p[1]); d.add(c); const e = new T.Mesh(new T.SphereGeometry(0.035, 6, 4), this.camM); e.position.set(p[0], 4.4, p[1] + 0.18); d.add(e); });
    // unrest and war: burning wrecks with buoyant smoke
    if (s.stab < 34 || s.war) [[14, 2.2], [-34, -2.4], [3, 22]].slice(0, s.war ? 3 : s.stab < 22 ? 2 : 1).forEach(p => {
      const wr = new T.Mesh(new T.BoxGeometry(4, 1.1, 1.8), new T.MeshStandardMaterial({ color: 0x15120f, emissive: 0xff5a1a, emissiveIntensity: 0.7 })); wr.position.set(p[0], 0.6, p[1]); wr.rotation.y = 0.4; d.add(wr);
      const li = new T.PointLight(0xff7a2a, 2, 30, 1.8); li.position.set(p[0], 2, p[1]); d.add(li); this.fires.push({ li, wr });
      for (let i = 0; i < 12; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: this.puffTex, color: 0x18140f, transparent: true, depthWrite: false, opacity: 0.5 })); d.add(sp); this.smoke.push({ sp, x: p[0], z: p[1], t: i / 12 * 9, dark: true }); }
    });
    // data-centre campus, visible once the compute build-out reaches the area
    if (s.cap >= 46) {
      const dc = new T.Mesh(new T.BoxGeometry(60, 11, 34), this.std(0x8d949c, { roughness: 0.6 })); dc.position.set(150, 5.5, -70); dc.castShadow = true; d.add(dc);
      for (let i = 0; i < 6; i++) { const u = new T.Mesh(new T.BoxGeometry(5, 2, 5), this.std(0x5a6068)); u.position.set(128 + i * 9, 12, -70); d.add(u); if (!s.dark) for (let k = 0; k < 3; k++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: this.puffTex, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.25 })); d.add(sp); this.smoke.push({ sp, x: 128 + i * 9, z: -70, y0: 13, t: k * 3 + i, dark: false }); } }
      const strip = new T.Mesh(new T.BoxGeometry(60.2, 0.3, 34.2), new T.MeshBasicMaterial({ color: 0x7fd0ff })); strip.position.set(150, 2, -70); d.add(strip); this.dcStrip = strip;
    }
    // late-era towers, assembled by machines
    this.towerM = new T.MeshStandardMaterial({ color: 0x1b2330, emissiveMap: this.eTex, emissive: 0x9fd4ff, emissiveIntensity: 0, roughness: 0.3, metalness: 0.6 });
    if (s.cap >= 70 && !rural) for (let i = 0; i < 4; i++) { const h = (150 + i * 45) * cl((s.cap - 68) / 16, 0.2, 1), a = 0.6 + i * 1.5, b = new T.Mesh(new T.BoxGeometry(16, h, 16), this.towerM); b.position.set(Math.cos(a) * 210, h / 2, Math.sin(a) * 210); d.add(b); }
    // orbital swarm along the geostationary belt, sunlit after dusk
    if (s.cap >= 85) {
      const pos = []; for (let hh = -85; hh <= 85; hh += 1.4) { const v = SG.solar(s.lat, s.lon, hh).dir; if (v[1] > 0.02) pos.push(v[0] * 1500, v[1] * 1500 + (hh * 7 % 5), v[2] * 1500); }
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); this.beltM = new T.PointsMaterial({ color: 0xbfe3ff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }); d.add(new T.Points(bg, this.beltM));
    } else this.beltM = null;
    // precipitation
    if (s.weather !== 'clear') {
      const n = 1400, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 44; pos[i * 3 + 1] = Math.random() * 22; pos[i * 3 + 2] = (Math.random() - 0.5) * 44; }
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(pos, 3));
      this.rain = new T.Points(bg, new T.PointsMaterial({ color: s.weather === 'snow' ? 0xffffff : 0xa9bcd4, size: s.weather === 'snow' ? 0.09 : 0.05, transparent: true, opacity: 0.75, depthWrite: false })); this.rain.frustumCulled = false; d.add(this.rain);
    } else this.rain = null;
    this.launch = null; this.launchM = new T.Sprite(new T.SpriteMaterial({ map: this.puffTex, color: 0xfff0d0, transparent: true, depthWrite: false, fog: false })); this.launchM.visible = false; this.launchM.scale.setScalar(26); d.add(this.launchM);
  };

  W.project = function (x, y, z) {
    const v = new this.T.Vector3(x, y, z), dist = Math.hypot(x - this.pl.x, z - this.pl.z); v.project(this.cam);
    const w = this.host.clientWidth, h = this.host.clientHeight; return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, behind: v.z > 1, dist };
  };

  // ---------- frame ----------
  W.frame = function (time, dt) {
    if (!this.ok || !this.g) return null;
    const T = this.T, r = this.r, host = this.host, w = host.clientWidth, h = host.clientHeight; if (!w || !h) return null;
    const dpr = Math.min(this.slow > 40 ? 1 : 1.5, window.devicePixelRatio || 1);
    if (this.w !== w || this.h !== h || this.dpr !== dpr) { this.w = w; this.h = h; this.dpr = dpr; r.setPixelRatio(dpr); r.setSize(w, h, false); r.domElement.style.width = r.domElement.style.height = '100%'; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    if (dt > 0.045) this.slow++; else if (this.slow > 0) this.slow -= 0.25;
    if (this.slow > 90 && r.shadowMap.enabled) { r.shadowMap.enabled = false; this.sun.castShadow = false; this.g.traverse(m => { if (m.material) [].concat(m.material).forEach(x => { x.needsUpdate = true; }); }); }
    const p = this.pl, k = this.keys, s = this.st;
    // movement: walk 1.6 m/s is realistic but tedious at this scale; 4.5 m/s jog, 8 m/s sprint
    if (this.enabled) {
      if (k.ArrowLeft) p.yaw += dt * 1.9; if (k.ArrowRight) p.yaw -= dt * 1.9;
      const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), sd = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), sp = (k.ShiftLeft || k.ShiftRight ? 8 : 4.5) * dt;
      if (f || sd) {
        const n = Math.hypot(f, sd), fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), mx = (fx * f - fz * sd) / n * sp, mz = (fz * f + fx * sd) / n * sp;
        const hit = (x, z) => this.cols.some(c => x > c[0] - 0.45 && x < c[1] + 0.45 && z > c[2] - 0.45 && z < c[3] + 0.45);
        if (!hit(p.x + mx, p.z)) p.x += mx; if (!hit(p.x, p.z + mz)) p.z += mz;
        p.x = cl(p.x, -112, 112); p.z = cl(p.z, -112, 112);
        const b0 = Math.floor(p.bob / Math.PI); p.bob += sp * 2.1; if (Math.floor(p.bob / Math.PI) !== b0 && this.onStep) this.onStep();
      }
    }
    this.cam.position.set(p.x, 1.68 + Math.sin(p.bob * 2) * 0.035, p.z); this.cam.rotation.set(p.pitch, p.yaw, 0);
    // sun, sky and light
    const so = SG.solar(s.lat, s.lon), alt = so.alt, day = cl((alt + 4) / 14, 0, 1), night = cl((-alt - 2) / 8, 0, 1);
    const haze = cl(cl((45 - s.stab) / 45, 0, 1) * 0.5 + (s.weather !== 'clear' ? 0.5 : 0), 0, 0.85);
    let [zen, hor] = skyCols(alt); const grey = [lerp(20, 150, day), lerp(22, 152, day), lerp(28, 158, day)];
    zen = zen.map((v, i) => lerp(v, grey[i], haze)); hor = hor.map((v, i) => lerp(v, grey[i] * (i === 2 ? 0.9 : 1), haze));
    const U = this.skyU; U.zen.value.setRGB(zen[0] / 255, zen[1] / 255, zen[2] / 255).convertSRGBToLinear(); U.hor.value.setRGB(hor[0] / 255, hor[1] / 255, hor[2] / 255).convertSRGBToLinear();
    U.sun.value.set(so.dir[0], so.dir[1], so.dir[2]); U.night.value = night; U.haze.value = haze;
    const low = cl(1 - alt / 22, 0, 1); U.sunCol.value.setRGB(1, lerp(0.96, 0.55, low), lerp(0.88, 0.25, low));
    this.sky.position.copy(this.cam.position);
    const up = alt > -1, ld = up ? so.dir : [-so.dir[0], Math.max(0.35, -so.dir[1]), -so.dir[2]]; // below the horizon: faint moonlight from the opposite sky
    this.sun.position.set(p.x + ld[0] * 200, ld[1] * 200, p.z + ld[2] * 200); this.sun.target.position.set(p.x, 0, p.z);
    this.sun.intensity = up ? cl(Math.sin(Math.max(0, alt) * RAD) * 2.6 + 0.12, 0, 2.3) * (1 - haze * 0.75) : 0.1; this.sun.color.setRGB(1, up ? lerp(0.97, 0.6, low) : 0.9, up ? lerp(0.92, 0.35, low) : 1.2);
    this.hemi.color.copy(U.zen.value).lerp(new T.Color(1, 1, 1), 0.35); this.hemi.intensity = 0.2 + 0.55 * day + haze * 0.1;
    this.scene.fog.color.copy(U.hor.value); this.scene.fog.near = lerp(70, 18, haze); this.scene.fog.far = lerp(620, 190, haze);
    r.toneMappingExposure = lerp(1.15, 0.95, day);
    const power = s.dark ? 0 : cl(s.infra / 100, 0.2, 1) * (s.stab < 25 ? 0.5 : 1), lit = cl((3 - alt) / 7, 0, 1) * power, tech = cl((s.cap - 50) / 45, 0, 1);
    this.bm.forEach(m => { m.emissiveIntensity = lit * 0.9; m.emissive.setRGB(1, lerp(0.86, 0.95, tech), lerp(0.62, 1.15, tech)); });
    this.lampM.emissiveIntensity = lit * 2.2; this.lamp.intensity = lit * 1.5; this.lamp.position.set(p.x, 4.6, p.z);
    if (this.towerM) this.towerM.emissiveIntensity = lit * 1.4; if (this.beltM) this.beltM.opacity = night * (1 - haze) * 0.9; if (this.dcStrip) this.dcStrip.visible = !s.dark;
    this.camM.color.setHex(Math.sin(time * 5) > 0 ? 0xff3b30 : 0x400a08);
    // people and machines
    this.walkers.forEach(a => {
      a.p += a.v * dt; if (a.p > 95) { a.p = 95; a.v *= -1; } if (a.p < -95) { a.p = -95; a.v *= -1; }
      const x = a.ax === 'x' ? a.p : a.off, z = a.ax === 'x' ? a.off : a.p; a.x = x; a.z = z; a.m.position.set(x, 0, z); a.m.rotation.y = a.ax === 'x' ? (a.v > 0 ? Math.PI / 2 : -Math.PI / 2) : (a.v > 0 ? 0 : Math.PI);
      const sw = Math.sin(time * (a.robot ? 6.2 : 5 + a.seed * 2) + a.ph) * (a.robot ? 0.45 : 0.6); a.m.legs[0].rotation.x = sw; a.m.legs[1].rotation.x = -sw; a.m.arms[0].rotation.x = -sw * 0.7; a.m.arms[1].rotation.x = sw * 0.7;
    });
    if (this.actor) { this.actor.arms[0].rotation.x = Math.sin(time * 1.3) * 0.06; this.actor.rotation.z = Math.sin(time * 0.8) * 0.012; }
    this.cars.forEach(c => { c.x += c.v * c.dir * dt; if (c.x > 120) c.x = -120; if (c.x < -120) c.x = 120; c.m.position.set(c.x, 0, c.z); });
    this.drones.forEach((d, i) => { d.a += d.v * dt; d.m.position.set(d.cx + Math.cos(d.a) * d.r, d.y + Math.sin(time + i) * 0.4, d.cz + Math.sin(d.a) * d.r); d.m.light.visible = Math.sin(time * 6 + i) > 0.3; });
    this.fires.forEach((f, i) => { f.li.intensity = 1.6 + Math.sin(time * 11 + i) * 0.5 + Math.sin(time * 23) * 0.3; f.wr.material.emissiveIntensity = 0.5 + Math.sin(time * 9 + i) * 0.25; });
    const wind = Math.sin(time * 0.13) * 1.5;
    this.smoke.forEach(q => { q.t = (q.t + dt) % 9; const u = q.t / 9; q.sp.position.set(q.x + wind * q.t * (q.dark ? 1 : 0.6) + Math.sin(q.t * 1.7 + q.x) * 0.5, (q.y0 || 1.2) + q.t * (q.dark ? 2.6 : 1.8), q.z + Math.cos(q.t + q.z) * 0.4); q.sp.scale.setScalar(2 + q.t * 1.5); q.sp.material.opacity = (q.dark ? 0.55 : 0.22) * (1 - u) * (q.dark ? 1 : 0.3 + 0.7 * day + 0.2); });
    if (this.rain) { const a = this.rain.geometry.attributes.position, v = (s.weather === 'snow' ? 1.3 : 9) * dt, n = a.count; for (let i = 0; i < n; i++) { let y = a.getY(i) - v; if (y < 0) y += 22; a.setY(i, y); if (s.weather === 'snow') a.setX(i, a.getX(i) + Math.sin(time + i) * dt * 0.4); } a.needsUpdate = true; this.rain.position.set(p.x, 0, p.z); }
    // orbital launches: constant thrust with a gravity turn
    if (!this.launch && s.cap >= 66 && !s.dark && Math.random() < dt * (0.012 + (s.cap - 66) * 0.003)) this.launch = { x: p.x + (Math.random() - 0.5) * 900, y: 0, z: p.z - 700 - Math.random() * 300, vx: 0, vy: 2, t: 0 };
    const L = this.launch; if (L) { L.t += dt; const pitch = cl(L.t / 16, 0, 1) * 1.1; L.vx += Math.sin(pitch) * 12 * dt; L.vy += (Math.cos(pitch) * 12 - 3) * dt; L.x += L.vx * dt; L.y += L.vy * dt; this.launchM.visible = true; this.launchM.position.set(L.x, L.y, L.z); this.launchM.material.opacity = cl(1.2 - L.y / 900, 0, 1); if (L.y > 1100) { this.launch = null; this.launchM.visible = false; } }
    // nearest interactable in front of the player
    let best = null, bd = 1e9; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const consider = (t, x, z, rad) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < rad && d < bd && (d < 1.2 || (dx * fx + dz * fz) / d > 0.15)) { bd = d; best = t; } };
    this.targets.forEach(t => consider(t, t.x, t.z, t.r || 3.4));
    if (this.enabled) this.walkers.forEach(a => consider({ walker: a, label: a.robot ? 'a service robot' : 'a passer-by' }, a.x, a.z, 2.6));
    this.near = this.enabled ? best : null;
    r.render(this.scene, this.cam);
    return so;
  };
})(window.SG);
