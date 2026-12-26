// Les habitants et le mort : maillages, squelettes, gestes.
'use strict';
const Gens = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), qx = new T.Quaternion(), qa = new T.Quaternion(), eu = new T.Euler(), v1 = V(), v2 = V(), v3 = V();
  const G = {}, sang = { value: 1 }, lueur = { value: 0 }; let E, B, scene, texOeil = {};
  const PENTE = .50;                                            // les bras sont modelés écartés : on les ramène le long du corps
  const LUI = [];

  // l'inverse de tasser() dans gens.py : sommes successives, octets remis ensemble
  function detasser(o, C, l, n) { const r = new C(n * l), d = C.BYTES_PER_ELEMENT === 2; for (let c = 0; c < l; c++) { let a = 0; const p = c * n, h = (l + c) * n; for (let i = 0; i < n; i++) { a = (a + o[p + i] + (d ? o[h + i] << 8 : 0)) & (d ? 65535 : 255); r[i * l + c] = a; } } return r; }
  function charger(buf, sc) {
    scene = sc; const n = new Uint32Array(buf, 0, 1)[0]; E = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); B = 4 + n;
    for (const nom in E.qui) {
      const e = E.qui[nom], b = e.b, g = new T.BufferGeometry(), nv = e.n, at = (C, k, l, n2 = nv) => detasser(new Uint8Array(buf, B + b[k], n2 * l * C.BYTES_PER_ELEMENT), C, l, n2);
      const p = at(Int16Array, 'P', 3), P = new Float32Array(nv * 3); for (let i = 0; i < P.length; i++) P[i] = p[i] / 12000;
      const c = at(Uint8Array, 'C', 4), C = new Uint16Array(nv * 3), S = new Uint8Array(nv); for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { const q = c[i * 4 + k] / 255; C[i * 3 + k] = q * q * 65535; } S[i] = c[i * 4 + 3]; }
      const u = at(Uint16Array, 'U', 2), U = new Float32Array(nv * 2); for (let i = 0; i < U.length; i++) U[i] = u[i] / 8192;
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(at(Int8Array, 'N', 4), 4), 3, 0, true));
      g.setAttribute('color', new T.BufferAttribute(C, 3, true)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('aS', new T.BufferAttribute(S, 1, true));
      g.setAttribute('skinIndex', new T.BufferAttribute(at(Uint8Array, 'J', 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(at(Uint8Array, 'W', 4), 4, true));
      g.setIndex(new T.BufferAttribute(at(Uint16Array, 'T', 3, e.t), 1));
      let o = 0; e.g.forEach((q, i) => { if (q) g.addGroup(o, q, i); o += q; });
      g.boundingSphere = new T.Sphere(V(0, .9, 0), 1.5); G[nom] = g;
    }
    texOeil.vif = oeil(['#5a3b1e', '#2a180a'], '#d9cfc2'); texOeil.clair = oeil(['#6f7f86', '#2c3a40'], '#d9cfc2'); texOeil.mort = oeil(['#c9ccc6', '#a0a49e'], '#b9bab4', 1);
  }
  function oeil(i, bl, mort) {
    return Monde.toileCanvas(256, 128, x => { x.fillStyle = bl; x.fillRect(0, 0, 256, 128); x.translate(64, 0); for (let k = 0; k < 26; k++) { x.strokeStyle = `rgba(150,30,20,${mort ? .5 : .16})`; x.lineWidth = mort ? 1 : .6; x.beginPath(); const a = Math.random() * 6.28; x.moveTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); x.lineTo(64 + Math.cos(a + .2) * 34, 64 + Math.sin(a + .2) * 34); x.stroke(); }
      const g = x.createRadialGradient(64, 64, 4, 64, 64, 21); g.addColorStop(0, i[0]); g.addColorStop(.8, i[0]); g.addColorStop(1, i[1]); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 21, 0, 7); x.fill(); x.fillStyle = mort ? 'rgba(30,32,30,.75)' : '#050302'; x.beginPath(); x.arc(64, 64, mort ? 5 : 9, 0, 7); x.fill(); });
  }
  const mats = {};
  function matieres(mort) {
    const k = mort ? 'm' : 'v'; if (mats[k]) return mats[k];
    const L = ['habit', 'peau', 'poil'].map(n => { const m = Monde.matiere(n).clone(); m.vertexColors = true; if (n === 'habit') { m.normalMap = Monde.matiere('lin').normalMap.clone(); m.normalMap.repeat.set(2.6, 2.6); m.normalMap.needsUpdate = true; m.normalScale = new T.Vector2(.35, .35); } if (n === 'peau') { m.normalMap = null; m.roughness = mort ? .92 : .6; } if (n === 'poil') m.normalMap = null; return m; });
    if (mort) for (const m of L) m.customProgramCacheKey = () => 'mort' + L.indexOf(m);
    if (mort) for (const m of L) m.onBeforeCompile = s => {                      // peau de cendre pâle, craquelée ; bouche noire de charbon
      const cendre = m === L[1];
      s.uniforms.uSg = sang; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS; varying float vS; varying vec3 vPo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS; vPo=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; varying vec3 vPo; uniform float uSg;\nvec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }\nvec2 cel(vec3 x){ vec3 n=floor(x),f=fract(x); float a=8.,b=8.; for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec3 g=vec3(float(i),float(j),float(k)); vec3 r=g+h3(n+g+57.)-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(vec2(a,b)); }\nfloat bv(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); float s=0.; for(int k=0;k<8;k++){ vec3 o=vec3(mod(float(k),2.),mod(floor(float(k)/2.),2.),floor(float(k)/4.)); vec3 w=mix(1.-f,f,o); s+=h3(i+o).x*w.x*w.y*w.z; } return s; }').replace('#include <color_fragment>', '#include <color_fragment>\nfloat sg=smoothstep(.25,.7,vS)*uSg; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004,.004,.0045),sg*.95);' + (cendre ? 'vec3 pw=vPo+.016*vec3(bv(vPo*38.),bv(vPo*38.+9.),bv(vPo*38.+21.)); float g1=bv(vPo*16.+3.),g2=bv(vPo*44.+7.),g3=bv(vPo*170.); vec2 cl=cel(pw*vec3(58.,44.,58.)); float fo=smoothstep(.34,.66,g1); float cr=(1.-smoothstep(.0,.05+.10*g2,cl.y-cl.x))*mix(.12,.95,fo); vec3 ce=mix(vec3(.17,.185,.20),vec3(.40,.42,.43),g2*.6+g3*.4); ce*=mix(1.,.30,smoothstep(.50,.74,bv(vPo*vec3(21.,13.,21.)+31.))); ce=mix(ce,vec3(.006,.006,.007),cr); float om=dot(vColor.rgb,vec3(.333)); ce*=smoothstep(.0,.11,om)*.85+.15; diffuseColor.rgb=mix(ce,vec3(.004,.004,.0045),sg*.97);' : '')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.32,sg);');
    };
    return mats[k] = L;
  }
  class Etre {
    constructor(nom, o = {}) {
      const e = E.qui[nom], mort = nom === 'peter'; this.nom = nom; this.mort = mort; this.os = {}; this.H = e.H; this.g = new T.Group(); this.g.name = 'etre_' + nom;
      const O = E.os.map((n, i) => { const b = new T.Bone(); b.name = n; this.os[n] = b; return b; });
      E.os.forEach((n, i) => { const p = E.par[i], a = e.os[i], b = p < 0 ? [0, 0, 0] : e.os[p]; O[i].position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (p >= 0) O[p].add(O[i]); });
      const m = this.mesh = new T.SkinnedMesh(G[nom], matieres(mort)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(O[0]); this.g.add(m); m.updateMatrixWorld(true); m.bind(new T.Skeleton(O)); this.base = O[0].position.clone();
      this.yeux = e.yeux.map(p => { const o2 = new T.Mesh(new T.SphereGeometry(e.ro, 20, 14), new T.MeshStandardMaterial({ map: texOeil[mort ? 'mort' : /emilien|theophile|desire|octave/.test(nom) ? 'clair' : 'vif'], roughness: .08, envMapIntensity: 1.2 })); o2.geometry.rotateY(-Math.PI / 2); const h = e.os[E.os.indexOf('tete')]; o2.position.set(p[0] - h[0], p[1] - h[1], p[2] - h[2]); if (mort) { o2.material.emissive = new T.Color(.62, .66, .70); o2.material.emissiveMap = o2.material.map; o2.material.emissiveIntensity = 0; } this.os.tete.add(o2); return o2; });
      this.q = {}; for (const n of E.os) this.q[n] = new T.Quaternion(); this.pose = 'debout'; this.t = Math.random() * 20; this.parle = 0; this.regard = null; this.rg = V(); this.rac = { p: V(), q: new T.Quaternion() }; this.racC = { p: V(), q: new T.Quaternion() }; this.vit = 0; this.ph = 0; this.doux = 7; this.cap = 0;
      scene.add(this.g); LUI.push(this); this.visible = !!o.visible; if (o.pose) this.pose = o.pose; this.animer(1, true);
    }
    get visible() { return this.g.visible; } set visible(v) { this.g.visible = v; }
    get p() { return this.g.position; }
    poser(p, cap) { this.g.position.set(p[0], p[1], p[2]); if (cap !== undefined) { this.cap = cap; this.g.rotation.y = cap; } return this; }
    vers(x, z) { this.cap = Math.atan2(x - this.p.x, z - this.p.z); return this; }
    tete(o = v1) { return this.os.tete.getWorldPosition(o).add(v3.set(0, .06, 0)); }
    // rotation d'un os, dans le repère du corps bras pendants
    r(n, x = 0, y = 0, z = 0) {
      const q = this.q[n]; q.setFromEuler(eu.set(x, n[0] === 'a' ? -y : y, z, 'YXZ')); const m = /_([gd])$/.exec(n);
      if (m && /^(bras|avant|main)/.test(n)) { qa.setFromAxisAngle(v2.set(0, 0, 1), m[1] === 'g' ? -PENTE : PENTE); if (n[0] === 'b') q.multiply(qa); else { qx.copy(qa).invert(); q.premultiply(qx).multiply(qa); } }
    }
    animer(dt, net) {
      this.t += dt; const t = this.t, r = this.r.bind(this), s = Math.sin, c = Math.cos, R = this.racC; R.p.set(0, 0, 0); R.q.identity();
      const souffle = s(t * 1.7) * .02, k = this.H / 1.75; let dC = Math.atan2(s(this.cap - this.g.rotation.y), c(this.cap - this.g.rotation.y)); this.g.rotation.y += dC * (net ? 1 : 1 - Math.exp(-dt * (this.virage || 5)));
      for (const n of E.os) r(n);
      const P = POSES[this.pose] || POSES.debout; P(this, t, r, R, k, souffle, dt);
      if (this.voutee) { this.q.dos.multiply(qx.setFromEuler(eu.set(this.voutee, 0, 0))); this.q.cou.multiply(qx.setFromEuler(eu.set(-this.voutee * .8, 0, 0))); }
      // le regard suit sa cible, la bouche suit la voix
      let bouche = this.parle > 0 && this.ampl !== undefined ? this.ampl * .30 : this.parle > 0 ? Math.max(0, .5 * s(t * 11) + .4 * s(t * 17.3 + 1) + .25 * s(t * 5.1)) * .20 * this.parle : 0; if (this.gueule) bouche = Math.max(bouche, this.gueule); this.b = net ? bouche : (this.b || 0) + (bouche - (this.b || 0)) * Math.min(1, dt * 22);
      this.q.machoire.setFromEuler(eu.set(this.b, 0, 0));
      if (this.regard && !this.fige) {
        this.tete(v1); v2.copy(this.regard).sub(v1); const a = this.g.rotation.y + (this.torsion || 0), x = v2.x * c(a) - v2.z * s(a), z = v2.x * s(a) + v2.z * c(a); let ya = Math.atan2(x, z), pi = -Math.atan2(v2.y, Math.hypot(x, z)); if (Math.abs(ya) > 1.9) { ya = 0; pi = 0; }
        this.rg.x += (Math.max(-.45, Math.min(.5, pi)) - this.rg.x) * (net ? 1 : 1 - Math.exp(-dt * 4)); this.rg.y += (Math.max(-1.05, Math.min(1.05, ya)) - this.rg.y) * (net ? 1 : 1 - Math.exp(-dt * 4)); this.rg.z = ya - this.rg.y;
      } else { this.rg.multiplyScalar(net ? 0 : Math.exp(-dt * 3)); }
      this.q.cou.premultiply(qx.setFromEuler(eu.set(this.rg.x * .4, this.rg.y * .45, 0, 'YXZ'))); this.q.tete.premultiply(qx.setFromEuler(eu.set(this.rg.x * .6, this.rg.y * .55, 0, 'YXZ')));
      const f = net ? 1 : 1 - Math.exp(-dt * this.doux); for (const n of E.os) { if (n === 'machoire') this.os[n].quaternion.copy(this.q[n]); else this.os[n].quaternion.slerp(this.q[n], f); }
      this.rac.p.lerp(R.p, f); this.rac.q.slerp(R.q, f); this.os.bassin.position.copy(this.base).add(this.rac.p); this.os.bassin.quaternion.premultiply(net ? R.q : qx.identity()); if (!net) this.os.bassin.quaternion.copy(this.bq = (this.bq || this.os.bassin.quaternion.clone()).slerp(qa.copy(R.q).multiply(this.q.bassin), f)); else this.bq = this.os.bassin.quaternion.clone();
      const cl = this.regard ? .25 : 0; for (const o of this.yeux) { o.rotation.set(Math.max(-.25, Math.min(.3, this.rg.x * .3)) , Math.max(-.45, Math.min(.45, (this.rg.z || 0) * .6)) * (cl ? 1 : 0) + .06 * s(t * .7) * (this.mort ? 0 : 1), 0); if (this.mort) o.material.emissiveIntensity = lueur.value; }
    }
    retirer() { scene.remove(this.g); const i = LUI.indexOf(this); if (i >= 0) LUI.splice(i, 1); }
  }
  // jambes d'un pas : amplitude a, phase ph
  const pas = (e, r, a, ph, gen = 1.15) => { const s = Math.sin; for (const [q, o] of [['g', 0], ['d', Math.PI]]) { const h = s(ph + o); r('cuisse_' + q, -h * a - a * .12); r('tibia_' + q, Math.max(0, Math.cos(ph + o)) * a * gen + .06); r('pied_' + q, h * a * .35); } };
  const POSES = {
    debout(e, t, r, R, k, b) {
      const s = Math.sin, w = s(t * .45) * .03; r('torse', b + .02, w); r('dos', .01, w * .5, w * .4); r('cou', .05 - b); r('tete', 0, .05 * s(t * .31), .02 * s(t * .5));
      r('bras_g', .02, 0, .10 + b * .5); r('bras_d', .02, 0, -.10 - b * .5); r('avant_g', -.22, 0, -.05); r('avant_d', -.24, 0, .05); r('cuisse_g', 0, .10, .03); r('cuisse_d', 0, -.10, -.03);
      if (e.parle > 0) { const g = e.geste || 1, a = Math.max(0, s(t * .9)) ** 2, d = Math.max(0, s(t * .67 + 2)) ** 2; r('bras_d', -.30 * a * g, 0, -.12 - .1 * a); r('avant_d', -.25 - 1.15 * a * g - .12 * s(t * 4.1) * a, -.25 * a, .05); r('main_d', 0, .5 * a, 0); r('bras_g', -.25 * d * g, 0, .12); r('avant_g', -.25 - .95 * d * g - .1 * s(t * 3.7) * d, .25 * d); r('tete', .05 * s(t * 2.3), .07 * s(t * .8), .05 * s(t * 1.1)); }
    },
    mains_jointes(e, t, r, R, k, b) { POSES.debout(e, t, r, R, k, b); r('bras_g', -.36, .1, .06); r('bras_d', -.36, -.1, -.06); r('avant_g', -1.15, .75, 0); r('avant_d', -1.15, -.75, 0); r('main_g', 0, 0, 0); if (e.parle > 0) r('tete', .06 * Math.sin(t * 2.1), .06 * Math.sin(t * .9), 0); },
    bras_croises(e, t, r, R, k, b) { POSES.debout(e, t, r, R, k, b); r('bras_g', -.50, 0, .06); r('bras_d', -.44, 0, -.06); r('avant_g', -1.45, 1.15, 0); r('avant_d', -1.35, -1.15, 0); },
    marche(e, t, r, R, k, b, dt) { const v = e.vit || 1.2; e.ph += dt * v * 4.6 / k; const p = e.ph, s = Math.sin, a = Math.min(.62, .26 + v * .16); pas(e, r, a, p); R.p.y = -.02 + .022 * Math.abs(s(p)) * v; r('torse', .05 + v * .03, -s(p) * .07); r('cou', -.02); r('bras_g', s(p) * a * .8, 0, .10); r('bras_d', -s(p) * a * .8, 0, -.10); r('avant_g', -.3 - .2 * v * .5); r('avant_d', -.3 - .2 * v * .5); },
    court(e, t, r, R, k, b, dt) { const v = e.vit || 4; e.ph += dt * v * 2.7 / k; const p = e.ph, s = Math.sin; pas(e, r, .85, p, 1.6); R.p.y = -.06 + .06 * Math.abs(s(p)); r('torse', .22, -s(p) * .16); r('cou', -.12); r('bras_g', s(p) * .8, 0, .16); r('bras_d', -s(p) * .8, 0, -.16); r('avant_g', -1.35); r('avant_d', -1.35); },
    assis(e, t, r, R, k, b) { R.p.y = -.455 * k; R.p.z = -.02; r('torse', .10 + b); r('cou', .02 - b); r('cuisse_g', -1.5, .16); r('cuisse_d', -1.5, -.16); r('tibia_g', 1.50); r('tibia_d', 1.50); r('bras_g', -.45, 0, .10); r('bras_d', -.45, 0, -.10); r('avant_g', -.75, .3); r('avant_d', -.75, -.3); if (e.parle > 0) { r('avant_d', -1.1 - .3 * Math.sin(t * 2.3), -.3); r('tete', .05 * Math.sin(t * 2.3), .06 * Math.sin(t)); } },
    couche(e, t, r, R, k, b) { R.p.set(0, -.96 * k + .14, 0); R.q.setFromEuler(eu.set(-Math.PI / 2, 0, 0)); r('torse', -b * .6); r('bras_g', -.30, 0, .10); r('bras_d', -.30, 0, -.10); r('avant_g', -1.0, 1.0); r('avant_d', -1.0, -1.0); r('cuisse_g', 0, .15); r('cuisse_d', 0, -.15); r('tete', .06, .25); r('pied_g', .5); r('pied_d', .5); },
    genoux(e, t, r, R, k, b) { R.p.y = -.47 * k; r('cuisse_g', -.15, .05); r('cuisse_d', -.15, -.05); r('tibia_g', 1.62); r('tibia_d', 1.62); r('pied_g', .9); r('pied_d', .9); r('torse', .22 + b); r('cou', .22); r('bras_g', -.65, 0, .02); r('bras_d', -.65, 0, -.02); r('avant_g', -1.35, .55); r('avant_d', -1.35, -.55); },
    forge(e, t, r, R, k, b) { const c = (t * .8) % 1, h = c < .62 ? T.MathUtils.smoothstep(c, 0, .62) : 1 - T.MathUtils.smoothstep(c, .62, .74); r('torse', .22 - .12 * h, .16 * h); r('cou', .22); r('bras_d', -.75 - 1.15 * h, 0, -.12); r('avant_d', -.85 - .75 * h, -.1); r('bras_g', -.62, 0, .05); r('avant_g', -.75, .3); r('cuisse_g', -.16, .1); r('tibia_g', .2); r('cuisse_d', .12, -.1); r('tibia_d', .08); e.coup = c; },
    effroi(e, t, r, R, k, b) { const s = Math.sin(t * 23) * .02; r('torse', -.10 + s); r('dos', -.06); r('bras_g', -.9, 0, .22); r('bras_d', -.9, 0, -.22); r('avant_g', -1.75, .2); r('avant_d', -1.75, -.2); r('cou', -.08); r('cuisse_g', -.1, .12); r('tibia_g', .25); r('cuisse_d', .1, -.1); },
    signe(e, t, r, R, k, b) { POSES.debout(e, t, r, R, k, b); r('bras_d', -2.35, 0, -.35); r('avant_d', -.5, 0, .30 * Math.sin(t * 5)); },
    // --- le mort
    mort_debout(e, t, r, R, k) { r('torse', .10); r('dos', .06); r('cou', .18, 0, .10); r('tete', .12, 0, .16 + .02 * Math.sin(t * .4)); r('bras_g', .03, 0, .05); r('bras_d', .03, 0, -.05); r('avant_g', -.12); r('avant_d', -.12); r('main_g', -.1); r('main_d', -.1); },
    mort_marche(e, t, r, R, k, b, dt) { const v = e.vit || 1; e.ph += dt * v * 3.7 / k; const p = e.ph, s = Math.sin; pas(e, r, .20 + .17 * v, p, .75); R.p.y = -.03 + .015 * Math.abs(s(p)); r('dos', .07, 0, s(p) * .05); r('torse', .12, -s(p) * .05, s(p) * .04); r('cou', .10, 0, .10); r('tete', .05, 0, .14 + .05 * s(p * .5)); r('bras_g', .05 + s(p) * .10, 0, .04); r('bras_d', .05 - s(p) * .10, 0, -.04); r('avant_g', -.16); r('avant_d', -.16); },
    mort_traque(e, t, r, R, k, b, dt) { const v = e.vit || 4; e.ph += dt * v * 2.5 / k; const p = e.ph, s = Math.sin; pas(e, r, .78, p, 1.35); R.p.y = -.055 + .05 * Math.abs(s(p)); r('dos', .16); r('torse', .26, -s(p) * .10, s(p) * .06); r('cou', -.22); r('tete', -.14, 0, .18 * s(t * 3.1)); r('bras_g', -1.32 + s(p) * .14, -.10, .10); r('bras_d', -1.42 - s(p) * .14, .10, -.10); r('avant_g', -.42 + .1 * s(t * 7)); r('avant_d', -.36 + .1 * s(t * 6 + 1)); r('main_g', .45); r('main_d', .45); },
    mort_frappe(e, t, r, R, k) { POSES.mort_debout(e, t, r, R, k); const h = e.coup || 0; r('torse', .16); r('bras_d', -1.25, 0, -.05); r('avant_d', -1.35 + .55 * h); r('main_d', .25 + .3 * h); },
    mort_force(e, t, r, R, k) { const h = e.coup || 0; r('dos', .1 + .14 * h); r('torse', .2 + .2 * h); r('cou', -.15); r('bras_g', -1.5 + .1 * h, 0, .10); r('bras_d', -1.5 + .1 * h, 0, -.10); r('avant_g', -.8 + .6 * h); r('avant_d', -.8 + .6 * h); r('main_g', .9); r('main_d', .9); r('cuisse_g', -.4); r('tibia_g', .5); r('cuisse_d', .3); r('tibia_d', .15); R.p.z = .10 * h; },
    mort_compte(e, t, r, R, k) { R.p.y = -.50 * k; r('cuisse_g', -1.55, .25); r('tibia_g', 1.75); r('cuisse_d', -.25, -.1); r('tibia_d', 1.75); r('pied_d', .8); r('dos', .30); r('torse', .42); r('cou', .25); r('tete', .20, .10 * Math.sin(t * 1.9)); r('bras_g', -.85, 0, .10); r('avant_g', -.55); const a = (t * 1.35) % 1; r('bras_d', -.75 - .25 * Math.sin(a * 6.28), 0, -.05 - .2 * Math.cos(a * 6.28)); r('avant_d', -.45 - .5 * Math.max(0, Math.sin(a * 6.28))); r('main_d', .3); },
    mort_saute(e, t, r, R, k) { r('dos', .15); r('torse', .22); r('cou', -.25); r('tete', -.12 + .05 * Math.sin(t * 31), .06 * Math.sin(t * 27), .22); r('bras_g', -1.65, -.25, .12); r('bras_d', -1.55, .25, -.12); r('avant_g', -.15 + .1 * Math.sin(t * 20)); r('avant_d', -.2 + .1 * Math.sin(t * 23)); r('main_g', .25); r('main_d', .25); r('cuisse_g', -.3); r('tibia_g', .3); },
    gisant(e, t, r, R, k) { R.p.set(0, -.96 * k + .10, 0); R.q.setFromEuler(eu.set(-Math.PI / 2, 0, 0)); r('bras_g', -.35, 0, .02); r('bras_d', -.35, 0, -.02); r('avant_g', -1.05, 1.05); r('avant_d', -1.05, -1.05); r('main_g', -.1); r('main_d', -.1); r('tete', .10); r('pied_g', .5); r('pied_d', .5); },
    contre(e, t, r, R, k, b) { R.p.y = -.62 * k; r('torse', .20 + b); r('cou', .10 - b); r('cuisse_g', -2.05, .10); r('cuisse_d', -1.55, -.10); r('tibia_g', 1.95); r('tibia_d', .55); r('bras_g', -.75, 0, .06); r('bras_d', -.45, 0, -.08); r('avant_g', -.75, .4); r('avant_d', -.7, -.5); if (e.parle > 0) { r('tete', .05 * Math.sin(t * 2.3), .06 * Math.sin(t)); r('avant_d', -1.0 - .25 * Math.sin(t * 2.1), -.4); } },
    allonge(e, t, r, R, k, b) { POSES.couche(e, t, r, R, k, b); r('dos', .16); r('cou', .22); r('cuisse_g', -.5, .12); r('tibia_g', .8); },
    ventre(e, t, r, R, k) { R.p.set(0, -.96 * k + .13, 0); R.q.setFromEuler(eu.set(Math.PI / 2, 0, 0)); r('bras_g', -1.6, 0, .5); r('avant_g', -.8); r('bras_d', .1, 0, -.25); r('tete', -.05, .9); r('cuisse_g', -.1, .15); r('tibia_g', .2); },
    repos() {},
  };
  return { charger, creer: (n, o) => new Etre(n, o), tous: LUI, sang, lueur, POSES, animer(dt, cam) { for (const e of LUI) if (e.visible) { const d = cam ? e.p.distanceTo(cam) : 0; if (d > 45 && (e.saut = !e.saut)) { e.dtR = (e.dtR || 0) + dt; continue; } e.animer(dt + (e.dtR || 0)); e.dtR = 0; } } };
})();
