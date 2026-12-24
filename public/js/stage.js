// Palcoscenico 3D: ogni fotogramma disegna le figure visibili in un foglio unico (colore sopra, luce propria sotto), che la scena 2D poi ritaglia.
// WebGL2 se c'è; altrimenti le stesse figure vengono disegnate dal processore, con meno dettagli.
import { UNIT, newCanvas } from './raster.js';

const R2 = Math.SQRT1_2, C30 = Math.sqrt(3) / 2, { sin, cos, PI, ceil, floor, max, min, sqrt, abs } = Math;
export const LIGHT = [-0.47, 0.6, 0.65];
// dal modello allo schermo: righe u (destra), v (alto), w (verso chi guarda)
export function view(d16) { const a = (d16 * PI) / 8, fx = sin(a), fy = -cos(a), wx = [-fy, fx, 0], wy = [fx, fy, 0], q = [(wx[0] + wy[0]) * R2, (wx[1] + wy[1]) * R2], u = [(wx[0] - wy[0]) * R2, (wx[1] - wy[1]) * R2]; return [u[0], u[1], 0, -q[0] * 0.5, -q[1] * 0.5, C30, q[0] * C30, q[1] * C30, 0.5]; }

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aM; layout(location=4) in uvec2 aB; layout(location=5) in float aW;
uniform vec4 uB[96]; uniform vec3 uV[3]; uniform vec4 uO; uniform vec2 uS; uniform float uSh;
out vec3 vN; out vec4 vC; out vec4 vM; out float vZ;
void main(){
  int a=int(aB.x)*3,b=int(aB.y)*3; vec4 r0=mix(uB[a],uB[b],aW),r1=mix(uB[a+1],uB[b+1],aW),r2=mix(uB[a+2],uB[b+2],aW),p=vec4(aP,1.);
  vec3 q=vec3(dot(r0,p),dot(r1,p),dot(r2,p)),n=vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN));
  vec3 s=vec3(dot(uV[0],q),dot(uV[1],q),dot(uV[2],q)); vN=vec3(dot(uV[0],n),dot(uV[1],n),dot(uV[2],n)); vC=aC; vM=aM; vZ=q.z;
  if(uSh>0.){ float z=max(0.,s.y*.8660254+s.z*.5),g=s.z*.8660254-s.y*.5; s=vec3(s.x+.5367*z,-(g-.52*z)*.5,0.); }
  vec2 c=uO.xy+vec2(s.x,-s.y)*uO.z; gl_Position=vec4(c.x*uS.x*2.-1.,1.-c.y*uS.y*2.,-s.z*uO.w,1.);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec4 vC; in vec4 vM; in float vZ; uniform vec4 uF; uniform vec3 uT; uniform float uSh; uniform vec3 uL; uniform vec3 uK[2]; uniform vec3 uD[2];
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  if(uSh>0.){ if(vC.a<.3) discard; o0=vec4(0.,0.,0.,1.); o1=vec4(0.); return; }
  vec3 N=normalize(vN),c=mix(vC.rgb,uT,vM.a); float al=vC.a*uF.x,e=vM.z,up=N.y*.866+N.z*.5;
  float d=dot(N,uL),h=max(0.,d*.62+.38); h*=h*1.18; float key=h+max(0.,d)*.34;
  vec3 am=mix(vec3(.27,.22,.40),vec3(.50,.52,.62),up*.5+.5); vec3 l=am+vec3(1.02,.96,.86)*key*.86;
  vec3 r=c*l*mix(.8,1.,clamp(vZ*1.1+uF.w,0.,1.));
  vec3 H=normalize(uL+vec3(0.,0.,1.)); float sp=pow(max(0.,dot(N,H)),mix(9.,30.,vM.x))*vM.x;
  float rv=N.y*2.*N.z; r+=mix(vec3(.75),c*1.3+.12,vM.y)*sp*.95; r+=c*vM.y*(smoothstep(-.1,.75,rv)*.34-smoothstep(.0,-.8,rv)*.26);
  float ri=pow(1.-max(0.,N.z),2.6)*(.35+.65*max(0.,up)); r+=mix(vec3(.16,.62,.86),vec3(.95,.24,.72),smoothstep(-.35,.35,N.x))*ri*.36*(.45+vM.x*.75);
  for(int i=0;i<2;i++){ float q=dot(N,uD[i]),a=max(0.,q*.8+.2),b=pow(1.-max(0.,N.z),2.)*max(0.,q+.15); r+=uK[i]*(c*a*1.15+b*(.3+vM.x*.5)+pow(max(0.,dot(N,normalize(uD[i]+vec3(0.,0.,1.)))),mix(10.,34.,vM.x))*vM.x*.8); }
  r=mix(r,c*(1.02+.22*max(0.,N.z)),e); r=mix(r,vec3(1.,.95,.92),uF.y); r+=uF.z*vec3(.1,.5,.7);
  vec3 hi=max(r-.68,0.); r=min(r,vec3(.68))+.32*(1.-exp(-hi*2.6)); o0=vec4(r*al,al); o1=vec4(min(vec3(1.),c*e+uF.y*.5)*al,al);
}`;
const PV = `#version 300 es
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,0.,1.); }`;
// rifinitura: contorno scuro fuori dalla sagoma e linee sottili dove una parte passa davanti a un'altra
const PF = `#version 300 es
precision highp float; uniform sampler2D uC; uniform highp sampler2D uD; uniform ivec2 uP; uniform vec4 uR; out vec4 o;
float D(ivec2 p){ return texelFetch(uD,p,0).r; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy)-uP; vec4 c=texelFetch(uC,p,0); if(uR.x<=0.){ o=c; return; }
  int k=int(uR.x); ivec2 X=ivec2(k,0),Y=ivec2(0,k); float a=max(max(texelFetch(uC,p+X,0).a,texelFetch(uC,p-X,0).a),max(texelFetch(uC,p+Y,0).a,texelFetch(uC,p-Y,0).a));
  if(k>1) a=max(a,max(max(texelFetch(uC,p+ivec2(1,1),0).a,texelFetch(uC,p+ivec2(-1,1),0).a),max(texelFetch(uC,p+ivec2(1,-1),0).a,texelFetch(uC,p+ivec2(-1,-1),0).a)));
  if(c.a>.6){ float d=D(p),n=min(min(D(p+X),D(p-X)),min(D(p+Y),D(p-Y))),g=smoothstep(.0045,.0125,d-n); c.rgb*=1.-g*uR.z; }
  o=c+vec4(.035,.02,.07,1.)*(1.-c.a)*a*uR.y;
}`;

const NOK = new Float32Array(6); let one = null; export const stage = () => one || (one = new Stage());

export class Stage {
  constructor(opt = {}) { this.sheet = newCanvas(16, 16); this.ctx = this.sheet.getContext('2d'); this.cells = []; this.W = 2048; this.H = 0; this.epoch = 1; this.gl = null; if (!opt.soft && typeof document !== 'undefined' && !/[?&]soft\b/.test(location.search)) this.init(); }
  init() {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) return; const di = gl.getExtension('WEBGL_debug_renderer_info'), rn = String(gl.getParameter(di ? di.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(rn) && !/[?&]gl\b/.test(location.search)) return; this.cv = c; // senza scheda video conviene il disegno a sprite in memoria
    if (!this.cv.wired) { c.wired = 1; c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; this.epoch++; }); c.addEventListener('webglcontextrestored', () => { this.epoch++; try { this.setup(gl); } catch { this.gl = null; } }); }
    try { this.setup(gl); } catch (e) { console.warn('WebGL non utilizzabile, uso il disegno software', e); this.gl = null; }
  }
  setup(gl) {
    const pr = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
    this.p = pr(VS, FS); this.q = pr(PV, PF); this.u = {}; for (const k of ['uB', 'uV', 'uO', 'uS', 'uSh', 'uF', 'uT', 'uL', 'uK', 'uD']) this.u[k] = gl.getUniformLocation(this.p, k); this.w = {}; for (const k of ['uC', 'uD', 'uP', 'uR']) this.w[k] = gl.getUniformLocation(this.q, k);
    this.va = gl.createVertexArray(); this.ms = min(4, gl.getParameter(gl.MAX_SAMPLES)); this.maxT = min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); this.tw = 0; this.th = 0; this.gl = gl;
  }
  targets(w, h) {
    const gl = this.gl; w = min(this.maxT, ceil(w / 256) * 256); h = min(this.maxT, ceil(h / 128) * 128); if (w <= this.tw && h <= this.th) return; w = max(w, this.tw); h = max(h, this.th); this.tw = w; this.th = h; for (const k of this.res || []) k();
    const rb = (f) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.ms, f, w, h); return r; }, tx = (i, f, t) => { const r = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, r); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return r; };
    const A = rb(gl.RGBA8), B = rb(gl.RGBA8), Z = rb(gl.DEPTH_COMPONENT24), a = tx(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), b = tx(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), z = tx(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
    this.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, A); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.RENDERBUFFER, B); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, Z);
    const fb = (t, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f; }; this.f0 = fb(a, z); this.f1 = fb(b); this.t0 = a; this.t1 = b; this.tz = z; if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
    this.res = [() => [A, B, Z].forEach((r) => gl.deleteRenderbuffer(r)), () => [a, b, z].forEach((r) => gl.deleteTexture(r)), () => [this.f, this.f0, this.f1].forEach((r) => gl.deleteFramebuffer(r))]; this.cv.width = w; this.cv.height = h * 2;
  }
  buf(M) {
    const gl = this.gl; if (M.gl && M.ep === this.epoch) return M.gl; const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (!M.buf) return null; gl.bufferData(gl.ARRAY_BUFFER, M.buf, gl.STATIC_DRAW); M.buf = null; const at = (l, n, t, nm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, 32, o); };
    at(0, 3, gl.FLOAT, false, 0); at(1, 3, gl.BYTE, true, 12); at(2, 4, gl.UNSIGNED_BYTE, true, 16); at(3, 4, gl.UNSIGNED_BYTE, true, 20); gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, 32, 24); at(5, 1, gl.UNSIGNED_BYTE, true, 26); M.ep = this.epoch; return (M.gl = { v, b });
  }
  free(M) { if (M.gl && M.ep === this.epoch && this.gl) { this.gl.deleteBuffer(M.gl.b); this.gl.deleteVertexArray(M.gl.v); } M.gl = null; }

  // libera la memoria della scheda video quando non serve
  trim() { for (const k of this.res || []) k(); this.res = null; this.tw = this.th = 0; if (this.cv) this.cv.width = this.cv.height = 1; this.sheet.width = this.sheet.height = 1; }
  begin(D) { this.softN = 3; this.D = D; this.cells = []; this.sh = []; }
  // figura: parti [{ mesh, bones, s?, o? }], direzione in sedicesimi, opzioni { a, flash, cold, tint, shadow }
  add(parts, d16, o = {}) {
    if (o.key && !this.gl) { const k = o.key + this.D, q = this.sc?.get(k); if (q) { this.sc.delete(k); this.sc.set(k, q); return { ...q }; } if (o.last && this.softN <= 0) return { ...o.last }; this.softN--; }
    const V = view(d16), S = UNIT * (o.s || 1), D = o.D || this.D; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, sx0 = 1e9, sx1 = -1e9, sy0 = 1e9, sy1 = -1e9, top = -1e9; const hit = [];
    for (const { mesh, bones } of parts) { const m = bones.m; for (const [b, cx, cy, cz, r] of mesh.sph) { const k = b * 12, sc = Math.hypot(m[k], m[k + 4], m[k + 8]); if (sc < 0.001) continue; const px = m[k] * cx + m[k + 1] * cy + m[k + 2] * cz + m[k + 3], py = m[k + 4] * cx + m[k + 5] * cy + m[k + 6] * cz + m[k + 7], pz = m[k + 8] * cx + m[k + 9] * cy + m[k + 10] * cz + m[k + 11], u = (V[0] * px + V[1] * py) * S, v = (V[3] * px + V[4] * py + V[5] * pz) * S, R = r * sc * S; if (u - R < x0) x0 = u - R; if (u + R > x1) x1 = u + R; if (v - R < y0) y0 = v - R; if (v + R > y1) y1 = v + R; hit.push(u, -v, R); if (mesh.topB === undefined || mesh.topB === b) top = max(top, v + R * 0.8);
      const z = max(0, pz), g = (V[6] * px + V[7] * py + V[8] * pz) * C30 - (V[3] * px + V[4] * py + V[5] * pz) * 0.5, su = u + 0.5367 * z * S, sv = -(g - 0.52 * z) * 0.5 * S; sx0 = min(sx0, su - R * 1.3); sx1 = max(sx1, su + R * 1.3); sy0 = min(sy0, sv - R * 0.8); sy1 = max(sy1, sv + R * 0.8); } }
    if (x0 > x1) return null; const c = { parts, V, S, D, o, hit, top, x: 0, y: 0, w: ceil((x1 - x0) * D) + 6, h: ceil((y1 - y0) * D) + 6, ox: ceil(-x0 * D) + 3, oy: ceil(y1 * D) + 3 }; this.cells.push(c);
    if (o.shadow) { const q = max(0.5, D * 0.5); c.sh = { parts, V, S, D: q, shadow: 1, o, x: 0, y: 0, w: ceil((sx1 - sx0) * q) + 4, h: ceil((sy1 - sy0) * q) + 4, ox: ceil(-sx0 * q) + 2, oy: ceil(sy1 * q) + 2 }; this.cells.push(c.sh); } return c;
  }
  // oggetto fermo, già in spazio vista: si disegna una volta e si conserva come immagine
  still(mesh, D, then) { const [x0, x1, y0, y1] = mesh.box, S = UNIT; this.idb = this.idb || (() => { const m = new Float32Array(32 * 12); for (let i = 0; i < 32; i++) m[i * 12] = m[i * 12 + 5] = m[i * 12 + 10] = 1; return { m }; })(); const c = { parts: [{ mesh, bones: this.idb }], V: [1, 0, 0, 0, 1, 0, 0, 0, 1], S, D, o: {}, then, zs: mesh.zs, x: 0, y: 0, w: ceil((x1 - x0) * S * D) + 6, h: ceil((y1 - y0) * S * D) + 6, ox: ceil(-x0 * S * D) + 3, oy: ceil(y1 * S * D) + 3 }; this.cells.push(c); return c; }
  pack() { const L = this.cells.slice().sort((a, b) => b.h - a.h), mx = this.maxT || 4096; let W = 1024, tot = 0; for (const c of L) { tot += c.w * c.h; W = max(W, c.w + 2); } W = min(mx, max(W, ceil(sqrt(tot) * 1.15))); let x = 1, y = 1, hh = 0; for (const c of L) { if (x + c.w + 1 > W) { x = 1; y += hh + 1; hh = 0; } if (y + c.h + 1 > mx) { c.off = 1; continue; } c.x = x; c.y = y; x += c.w + 1; hh = max(hh, c.h); } this.W = W; this.H = min(mx, y + hh + 1); }
  flush(o = {}) {
    if (!this.cells.length) return this.sheet; this.pack(); const W = this.W, H = this.H, S = this.sheet; if (S.width < W || S.height < H * 2) { S.width = max(S.width, W); S.height = max(S.height, H * 2); } this.eH = H;
    if (this.gl && !this.gl.isContextLost()) { this.draw(o); const x = this.ctx; x.globalCompositeOperation = 'copy'; x.save(); x.beginPath(); x.rect(0, 0, W, H * 2); x.clip(); x.drawImage(this.cv, 0, 0, W, H * 2, 0, 0, W, H * 2); x.restore(); for (const c of this.cells) if (c.then) { if (!c.off) { const q = newCanvas(c.w, c.h); q.getContext('2d').drawImage(S, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h); c.then(q, c, S, H); } this.free(c.parts[0].mesh); } } else { this.sc = this.sc || new Map(); for (const c of this.cells) { const q = newCanvas(c.w, c.shadow ? c.h : c.h * 2); c.x = c.y = 0; c.src = q; soft(c, q.getContext('2d'), c.h); if (c.o.key && !c.shadow) this.sc.set(c.o.key + this.D, c); c.parts = null; } while (this.sc.size > 1500) this.sc.delete(this.sc.keys().next().value); } return S;
  }
  draw(o) {
    const gl = this.gl, W = this.W, H = this.H; this.targets(W, H); const TH = this.th, u = this.u; gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, TH - H, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, TH - H, W, H); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.p); gl.uniform2f(u.uS, 1 / W, 1 / H); const lx = o.light || LIGHT; gl.uniform3f(u.uL, lx[0], lx[1], lx[2]);
    for (const c of this.cells) {
      if (c.off) continue; gl.scissor(c.x, TH - c.y - c.h, c.w, c.h); gl.uniform3fv(u.uV, c.V); gl.uniform4f(u.uO, c.x + c.ox, c.y + c.oy, c.S * c.D, c.zs || 0.12); gl.uniform1f(u.uSh, c.shadow ? 1 : 0); const a = c.o.a ?? 1; gl.uniform4f(u.uF, c.shadow ? 1 : a, c.o.flash || 0, c.o.cold || 0, c.then ? 60 : 0); gl.uniform3fv(u.uK, c.K || NOK); if (c.K) gl.uniform3fv(u.uD, c.Kd); const t = c.o.tint ?? 0x40f0ff; gl.uniform3f(u.uT, (t >> 16) / 255, ((t >> 8) & 255) / 255, (t & 255) / 255);
      for (const { mesh, bones } of c.parts) { const b = this.buf(mesh); if (!b) continue; gl.bindVertexArray(b.v); gl.uniform4fv(u.uB, bones.m); const go = (f, n) => n > 0 && gl.drawArrays(gl.TRIANGLES, f, n); if (c.shadow) { gl.disable(gl.CULL_FACE); go(0, mesh.n); gl.enable(gl.CULL_FACE); continue; } if (a < 1) { gl.colorMask(false, false, false, false); go(0, mesh.opaque); gl.colorMask(true, true, true, true); } go(0, mesh.opaque); }
      if (!c.shadow) for (const { mesh, bones } of c.parts) if (mesh.n > mesh.opaque && mesh.gl) { gl.bindVertexArray(mesh.gl.v); gl.uniform4fv(u.uB, bones.m); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, mesh.opaque, mesh.n - mesh.opaque); gl.depthMask(true); }
    }
    gl.scissor(0, TH - H, W, H); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.f0); gl.blitFramebuffer(0, TH - H, W, TH, 0, TH - H, W, TH, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.f1); gl.blitFramebuffer(0, TH - H, W, TH, 0, TH - H, W, TH, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.f); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.useProgram(this.q); gl.bindVertexArray(this.va); gl.uniform1i(this.w.uC, 0); gl.uniform1i(this.w.uD, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tz); gl.activeTexture(gl.TEXTURE0);
    // la tela è alta 2·TH: colore in alto [0, H), luce propria subito sotto [H, 2H)
    const CH = this.cv.height, pass = (t, top, l) => { gl.bindTexture(gl.TEXTURE_2D, t); const y = CH - top - H; gl.viewport(0, y, W, H); gl.scissor(0, y, W, H); gl.uniform2i(this.w.uP, 0, y - (TH - H)); gl.uniform4f(this.w.uR, l, o.edge ?? 0.62, o.inner ?? 0.5, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }; pass(this.t0, 0, o.line ?? 1); pass(this.t1, H, 0); gl.disable(gl.SCISSOR_TEST);
  }
}

// un modello fermo, già in spazio vista, disegnato dal processore: colore, luce propria e sagoma per il mouse. Solo numeri: va bene anche fuori dal filo principale
export function bakeData(mesh, D = 1) {
  const [x0, x1, y0, y1] = mesh.box, w = ceil((x1 - x0) * UNIT * D) + 6, h = ceil((y1 - y0) * UNIT * D) + 6, c = { parts: [{ mesh, bones: stillBones() }], V: [1, 0, 0, 0, 1, 0, 0, 0, 1], S: UNIT, D, o: {}, still: 1, x: 0, y: 0, w, h, ox: ceil(-x0 * UNIT * D) + 3, oy: ceil(y1 * UNIT * D) + 3 }, L = []; soft(c, { putImageData: (d) => L.push(d.data) }, h);
  const [a, b] = L, hit = new Uint8Array(w * h); for (let i = 0; i < hit.length; i++) hit[i] = a[i * 4 + 3] > 60 ? 1 : 0; return { a, b, hit, ox: c.ox, oy: c.oy, w, h };
}
export function unbake(P, q = {}) { const { a, b, hit, ox, oy, w, h } = P, put = (d) => { const c = newCanvas(w, h); c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); return c; }; return Object.assign(q, { c: put(a), e: put(b), ox, oy, w, h, hit }); }
export const bake = (mesh, D = 1) => unbake(bakeData(mesh, D));
let IDB = null; const stillBones = () => IDB || (IDB = (() => { const m = new Float32Array(32 * 12); for (let i = 0; i < 32; i++) m[i * 12] = m[i * 12 + 5] = m[i * 12 + 10] = 1; return { m }; })());

// --- disegno col processore: stessa geometria, luce per vertice ---
let SB = null;
function soft(c, ctx, H) {
  const { V, S, D, ox, oy, w, h } = c, n = w * h; if (!SB || SB.n < n) SB = { n, z: new Float32Array(n) }; const z = SB.z.fill(-1e9, 0, n), A = new ImageData(w, h), a = A.data, B = c.shadow ? null : new ImageData(w, h), b = B?.data, K = S * D, al = c.o.a ?? 1, T = c.o.tint ?? 0x40f0ff, tc = [T >> 16, (T >> 8) & 255, T & 255], fl = c.o.flash || 0;
  for (const { mesh, bones } of c.parts) {
    const f = new Float32Array(mesh.buf), i8 = new Int8Array(mesh.buf), u8 = new Uint8Array(mesh.buf), m = bones.m, X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], E = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let t = 0; t < mesh.n; t += 3) {
      let ta = 255; for (let q = 0; q < 3; q++) {
        const o = (t + q) * 32, F = o >> 2, k0 = u8[o + 24] * 12, k1 = u8[o + 25] * 12, wt = u8[o + 26] / 255, px = f[F], py = f[F + 1], pz = f[F + 2], nx = i8[o + 12], ny = i8[o + 13], nz = i8[o + 14], r = (j) => m[k0 + j] + (m[k1 + j] - m[k0 + j]) * wt; const x = r(0) * px + r(1) * py + r(2) * pz + r(3), y = r(4) * px + r(5) * py + r(6) * pz + r(7), zz = r(8) * px + r(9) * py + r(10) * pz + r(11); let su = V[0] * x + V[1] * y, sv = V[3] * x + V[4] * y + V[5] * zz, sw = V[6] * x + V[7] * y + V[8] * zz;
        if (c.shadow) { const g = sw * C30 - sv * 0.5, H0 = max(0, zz); su += 0.5367 * H0; sv = -(g - 0.52 * H0) * 0.5; X[q] = ox + su * K; Y[q] = oy - sv * K; continue; } X[q] = ox + su * K; Y[q] = oy - sv * K; Z[q] = sw;
        const ax = r(0) * nx + r(1) * ny + r(2) * nz, ay = r(4) * nx + r(5) * ny + r(6) * nz, az = r(8) * nx + r(9) * ny + r(10) * nz, l = 1 / (Math.hypot(ax, ay, az) || 1), N0 = (V[0] * ax + V[1] * ay) * l, N1 = (V[3] * ax + V[4] * ay + V[5] * az) * l, N2 = (V[6] * ax + V[7] * ay + V[8] * az) * l, d = N0 * LIGHT[0] + N1 * LIGHT[1] + N2 * LIGHT[2], up = (N1 * 0.866 + N2 * 0.5) * 0.5 + 0.5, hh = max(0, d * 0.62 + 0.38) ** 2 * 1.18 + max(0, d) * 0.34, sp = u8[o + 20] / 255, me = u8[o + 21] / 255, em = u8[o + 22] / 255, tn = u8[o + 23] / 255, H0 = max(0, (N0 * LIGHT[0] + N1 * LIGHT[1] + N2 * (LIGHT[2] + 1)) / 1.82) ** (9 + 21 * sp) * sp, gr = c.still ? 1 : 0.8 + 0.2 * min(1, max(0, zz * 1.1)); ta = u8[o + 19];
        for (let i = 0; i < 3; i++) { const cc = u8[o + 16 + i] + (tc[i] - u8[o + 16 + i]) * tn, L = [0.27, 0.22, 0.4][i] + ([0.5, 0.52, 0.62][i] - [0.27, 0.22, 0.4][i]) * up + [0.88, 0.83, 0.74][i] * hh, li = cc * L * gr + (190 + (cc * 1.3 + 30 - 190) * me) * H0; const v = (li + (cc - li) * em) * (1 - fl) + 250 * fl; C[q][i] = v < 173 ? v : 173 + 82 * (1 - Math.exp(-(v - 173) * 0.0102)); E[q][i] = cc * em; }
      }
      const ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (!c.shadow && ar >= 0) continue; if (abs(ar) < 1e-4) continue; const xa = max(0, ceil(min(X[0], X[1], X[2]) - 0.5)), xb = min(w - 1, floor(max(X[0], X[1], X[2]) - 0.5)), ya = max(0, ceil(min(Y[0], Y[1], Y[2]) - 0.5)), yb = min(h - 1, floor(max(Y[0], Y[1], Y[2]) - 0.5)), ia = 1 / ar, tr = t >= mesh.opaque, op = al * (tr ? ta / 255 : 1);
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const px = x + 0.5, py = y + 0.5, w1 = ((px - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (py - Y[0])) * ia, w2 = ((X[1] - X[0]) * (py - Y[0]) - (px - X[0]) * (Y[1] - Y[0])) * ia, w0 = 1 - w1 - w2; if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue; const i = y * w + x, j = i * 4; if (c.shadow) { a[j + 3] = 255; continue; } const zz = Z[0] * w0 + Z[1] * w1 + Z[2] * w2; if (zz < z[i]) continue; if (!tr) z[i] = zz; for (let q = 0; q < 3; q++) { const v = C[0][q] * w0 + C[1][q] * w1 + C[2][q] * w2, e = E[0][q] * w0 + E[1][q] * w1 + E[2][q] * w2; if (tr && a[j + 3]) { a[j + q] += (v - a[j + q]) * op; b[j + q] += (e - b[j + q]) * op; } else { a[j + q] = v; b[j + q] = e; } } const q = 255 * op; a[j + 3] = tr ? a[j + 3] + (255 - a[j + 3]) * op : q; b[j + 3] = a[j + 3]; }
    }
  }
  ctx.putImageData(A, c.x, c.y); if (B) ctx.putImageData(B, c.x, c.y + H);
}
