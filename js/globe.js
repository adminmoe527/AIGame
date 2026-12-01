// THRESHOLD — Earth view.
// Physically grounded: real coastlines (Natural Earth), night lights from real populated places,
// day/night terminator from solar declination for the in-game date and the running UTC clock,
// satellites on circular low-Earth orbits (to-scale 550 km altitude, real shell inclinations)
// that go dark inside Earth's shadow.
window.SG = window.SG || {};
(function (SG) {
  'use strict';
  const RAD = Math.PI / 180;
  // Shared simulation clock: 1 real second = 12 simulated minutes.
  const clock = SG.clock = { utc: 12, doy: 91, rate: 0.2, days: 0 };
  SG.sunVec = function () { // unit vector to the sun in the Earth-fixed frame (x: lon 90E, y: north, z: lon 0)
    const dec = -23.44 * RAD * Math.cos(2 * Math.PI * (clock.doy + 10) / 365), lon = -15 * (clock.utc - 12) * RAD;
    return [Math.cos(dec) * Math.sin(lon), Math.sin(dec), Math.cos(dec) * Math.cos(lon)];
  };
  const ll = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];

  const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
varying vec2 v; uniform sampler2D T; uniform mat3 R; uniform vec3 S; uniform vec2 A;
uniform float uT, uLights, uTech, uRad;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
void main(){
 vec2 p=v*A/uRad; float r2=dot(p,p); vec3 bg=vec3(.027,.043,.075);
 if(r2>1.){ float d=sqrt(r2)-1.;
   vec3 sv=S*R; float lit=clamp(dot(normalize(vec3(p,0.)),sv)*.8+.45,0.,1.);
   vec3 halo=mix(vec3(.9,.45,.2),vec3(.35,.6,1.),lit)*exp(-d*38.)*(.15+.75*lit);
   float st=step(.9975,h(vec3(floor(gl_FragCoord.xy/1.5),1.)))*.55;
   gl_FragColor=vec4(bg+halo+st*smoothstep(.02,.1,d),1.); return; }
 vec3 nv=vec3(p,sqrt(1.-r2)); vec3 e=R*nv; vec3 sv=S*R;
 float lat=asin(clamp(e.y,-1.,1.)), lon=atan(e.x,e.z);
 vec2 uv=vec2(lon/6.2831853+.5,.5-lat/3.1415927);
 vec4 t=texture2D(T,uv); float land=smoothstep(.35,.65,t.r);
 float dl=dot(nv,sv), day=smoothstep(-.08,.18,dl), night=smoothstep(.06,-.14,dl);
 float al=abs(lat)/1.5708, k=fbm(e*6.);
 vec3 lc=mix(vec3(.10,.19,.07),vec3(.36,.30,.18),smoothstep(.38,.62,k+(1.-abs(al-.28)*3.2)*.22));
 lc=mix(lc,vec3(.86,.89,.93),smoothstep(.70,.78,al+ (lat<0.?.07:0.)+k*.05));
 vec3 oc=mix(vec3(.015,.07,.19),vec3(.03,.16,.32),nv.z);
 vec3 col=mix(oc,lc,land)*(.04+.96*day)*max(dl+.15,.12);
 float sp=pow(max(dot(reflect(-sv,nv),vec3(0,0,1)),0.),60.)*(1.-land)*day; col+=vec3(1.,.9,.7)*sp*.55;
 float cl=smoothstep(.52,.78,fbm(e*3.2+vec3(uT*.004,0.,uT*.002))); col=mix(col,vec3(.92)*(.05+.95*day)*max(dl+.2,.1),cl*.7);
 float px=1./720.; float glow=(texture2D(T,uv+vec2(px*2.,0.)).g+texture2D(T,uv-vec2(px*2.,0.)).g+texture2D(T,uv+vec2(0.,px*2.)).g+texture2D(T,uv-vec2(0.,px*2.)).g)*.25;
 vec3 lcol=mix(vec3(1.,.70,.34),vec3(.62,.84,1.),uTech);
 float L=(pow(t.g,1.6)*1.7+glow*(.35+uTech*1.3))*uLights; col+=lcol*(1.-exp(-L*1.1))*1.15*night*(1.-cl*.6);
 float fr=pow(1.-nv.z,3.); col+=mix(vec3(.95,.42,.16),vec3(.3,.55,1.),smoothstep(-.1,.35,dl))*fr*(.12+.7*smoothstep(-.3,.3,dl));
 gl_FragColor=vec4(col,1.);
}`;

  SG.Globe = function (canvas, overlay) {
    const self = this; this.canvas = canvas; this.overlay = overlay; this.lat = 20; this.lon = 0; this.tLat = 20; this.tLon = 0;
    this.state = { lights: 1, tech: 0, sats: 14, war: false, platforms: 0, ring: 0 }; this.markers = []; this.onPick = null; this.home = null;
    this.sats = []; const rs = (function () { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let i = 0; i < 260; i++) this.sats.push({ inc: [53, 53, 53, 70, 97.6, 43][i % 6] * RAD, raan: rs() * 6.283, ph: rs() * 6.283 });
    let gl = null; try { gl = canvas.getContext('webgl', { antialias: false, alpha: false }); } catch (e) { gl = null; }
    this.gl = gl;
    if (gl) {
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      this.u = {}; ['R', 'S', 'A', 'uT', 'uLights', 'uTech', 'uRad', 'T'].forEach(k => { this.u[k] = gl.getUniformLocation(pr, k); });
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const img = new Image();
      img.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      };
      img.src = SG.EARTH_PNG;
    }
    // drag to rotate, click to pick a marker
    let drag = null;
    const pos = e => { const r = overlay.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    overlay.addEventListener('pointerdown', e => { drag = { p: pos(e), lat: self.tLat, lon: self.tLon, moved: 0 }; overlay.setPointerCapture(e.pointerId); });
    overlay.addEventListener('pointermove', e => {
      if (!drag) return; const p = pos(e), k = 90 / (self.px || 150);
      drag.moved += Math.abs(p[0] - drag.p[0]) + Math.abs(p[1] - drag.p[1]);
      self.tLon = drag.lon - (p[0] - drag.p[0]) * k; self.tLat = Math.max(-80, Math.min(80, drag.lat + (p[1] - drag.p[1]) * k)); self.lat = self.tLat; self.lon = self.tLon; drag.p0 = p;
    });
    overlay.addEventListener('pointerup', e => {
      if (drag && drag.moved < 6 && self.onPick) {
        const p = pos(e); let best = null, bd = 18;
        self.markers.forEach(m => { if (m.sx != null) { const d = Math.hypot(m.sx - p[0], m.sy - p[1]); if (d < bd) { bd = d; best = m; } } });
        if (best) self.onPick(best.id);
      }
      drag = null;
    });
  };
  SG.Globe.prototype.focus = function (lat, lon, snap) { this.tLat = Math.max(-60, Math.min(60, lat * 0.75)); this.tLon = lon; if (snap) { this.lat = this.tLat; this.lon = lon; } };
  SG.Globe.prototype.draw = function (time) {
    const c = this.canvas, o = this.overlay, dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = o.clientWidth, hgt = o.clientHeight; if (!w || !hgt) return;
    if (o.width !== Math.round(w * dpr)) { o.width = c.width = Math.round(w * dpr); o.height = c.height = Math.round(hgt * dpr); }
    let dl = ((this.tLon - this.lon + 540) % 360) - 180; this.lon += dl * 0.06; this.lat += (this.tLat - this.lat) * 0.06;
    const la = this.lat * RAD, lo = this.lon * RAD, cl = Math.cos(la), sl = Math.sin(la), co = Math.cos(lo), so = Math.sin(lo);
    // columns: view X, Y, Z axes expressed in the Earth frame
    const R = [co, 0, -so, -sl * so, cl, -sl * co, cl * so, sl, cl * co];
    const m = Math.min(w, hgt), rad = 0.78, px = this.px = rad * m / 2, cx = w / 2, cy = hgt / 2, S = SG.sunVec(), st = this.state;
    const gl = this.gl, g = o.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hgt);
    if (gl) {
      gl.viewport(0, 0, c.width, c.height);
      gl.uniformMatrix3fv(this.u.R, false, R); gl.uniform3fv(this.u.S, S); gl.uniform2f(this.u.A, w / m, hgt / m);
      gl.uniform1f(this.u.uT, time); gl.uniform1f(this.u.uLights, st.lights); gl.uniform1f(this.u.uTech, st.tech); gl.uniform1f(this.u.uRad, rad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else { g.fillStyle = '#0d2a52'; g.beginPath(); g.arc(cx, cy, px, 0, 7); g.fill(); }
    const proj = e => [e[0] * R[0] + e[1] * R[1] + e[2] * R[2], e[0] * R[3] + e[1] * R[4] + e[2] * R[5], e[0] * R[6] + e[1] * R[7] + e[2] * R[8]];
    const sc = v => [cx + v[0] * px, cy - v[1] * px];
    // satellites (Earth-fixed frame: orbital planes regress at the Earth's rotation rate)
    const th = clock.days * 2 * Math.PI, drawSat = (inc, raan, ang, r, size, col) => {
      const x0 = Math.cos(ang), y0 = Math.sin(ang), ci = Math.cos(inc), si = Math.sin(inc), ra = raan - th;
      const e = [r * (x0 * Math.sin(ra) + y0 * ci * Math.cos(ra)), r * y0 * si, r * (x0 * Math.cos(ra) - y0 * ci * Math.sin(ra))];
      const v = proj(e); if (v[2] < 0 && v[0] * v[0] + v[1] * v[1] < 1) return;
      const ds = e[0] * S[0] + e[1] * S[1] + e[2] * S[2], perp = Math.sqrt(Math.max(0, r * r - ds * ds)), shadow = ds < 0 && perp < 1;
      const p = sc(v); g.globalAlpha = shadow ? 0.12 : 0.95; g.fillStyle = col; g.fillRect(p[0] - size / 2, p[1] - size / 2, size, size);
    };
    const n = Math.min(this.sats.length, Math.round(st.sats));
    for (let i = 0; i < n; i++) { const s = this.sats[i]; drawSat(s.inc, s.raan, s.ph + clock.days * 24 * 60 / 95.5 * 6.283, 1.086, 1.4, '#e8f0ff'); }
    for (let i = 0; i < st.platforms; i++) drawSat(0.5 + i * 0.4, i * 1.3, i * 2.1 + clock.days * 24 / 3.2 * 6.283, 1.22, 3, '#bfe3ff');
    for (let i = 0; i < st.ring; i++) drawSat(0.02, 0, i / st.ring * 6.283 + clock.days * 24 / 4.5 * 6.283, 1.3 + (i % 3) * 0.012, 1.2, '#9fd4ff');
    g.globalAlpha = 1;
    // markers
    g.font = '11px "IBM Plex Mono", ui-monospace, monospace'; g.textBaseline = 'middle';
    this.markers.forEach(mk => {
      const v = proj(ll(mk.lat, mk.lon)); if (v[2] <= 0.05) { mk.sx = null; return; }
      const p = sc(v); mk.sx = p[0]; mk.sy = p[1];
      if (mk.home) {
        const t = (time % 2) / 2; g.strokeStyle = '#ffd08a'; g.lineWidth = 1.5; g.globalAlpha = 1 - t; g.beginPath(); g.arc(p[0], p[1], 5 + t * 12, 0, 7); g.stroke(); g.globalAlpha = 1;
        g.fillStyle = '#ffd08a'; g.beginPath(); g.arc(p[0], p[1], 3.5, 0, 7); g.fill();
        g.fillStyle = 'rgba(7,11,19,.75)'; const tw = g.measureText(mk.name).width; g.fillRect(p[0] + 9, p[1] - 9, tw + 10, 18); g.fillStyle = '#ffe2b3'; g.fillText(mk.name, p[0] + 14, p[1]);
      } else { g.fillStyle = mk.sel ? '#ffd08a' : 'rgba(232,240,255,.85)'; g.beginPath(); g.arc(p[0], p[1], mk.sel ? 4.5 : 2.6, 0, 7); g.fill(); g.strokeStyle = 'rgba(7,11,19,.8)'; g.lineWidth = 1; g.stroke(); }
      if (mk.war) { const t = (time * 1.7 + mk.lat) % 1; g.strokeStyle = '#ff6a5c'; g.globalAlpha = 1 - t; g.beginPath(); g.arc(p[0], p[1], 2 + t * 10, 0, 7); g.stroke(); g.globalAlpha = 1; }
    });
  };
})(window.SG);
