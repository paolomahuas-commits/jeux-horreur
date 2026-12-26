// Le monde : chargement, matières, roche, eau, poussière, lumières, image finale.
'use strict';
const Monde = (() => {
  const tex = {}, M = {}, N = {};
  const U = { t: { value: 0 }, jo: { value: new THREE.Vector3(0, -99, 0) }, lui: { value: new THREE.Vector3(0, -99, 0) }, lan: { value: new THREE.Vector3(0, -99, 0) }, lanI: { value: 0 }, gaz: { value: 0 } };
  let scene, cam, R, D, H, PT, GENS;
  const lum = {}, fx = {}, feux = [];
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // nom : [texture, couleur, rugosité, métal]
  const DEF = {
    bois: ['bois', 0x7c8c8a, .9, 0], bois_fonce: ['bois', 0x3d4547, .87, 0], bois_gris: ['bois', 0x687578, .95, 0], bois_clair: ['bois', 0x95a297, .87, 0], ecorce: ['ecorce', 0xb0a596, .95, 0],
    pierre: ['pierre', 0x8d8a86, .92, 0], brique: ['pierre', 0x9a5a40, .9, 0], caillou: ['roche', 0x8f8b88, .82, 0], metal: ['metal', 0x3a3c40, .55, .5], rouille: ['rouille', 0x5d6466, .8, .25], laiton: [null, 0x8a6a30, .38, .85], tamis: ['metal', 0x2c2d30, .7, .5],
    charbon: ['roche', 0x26262a, .38, .1], toile: ['toile', 0x8d8069, .95, 0], laine: ['lin', 0x4d463e, 1, 0], lin: ['lin', 0xb8ae98, .95, 0], foin: ['chaume', 0xe0c48c, 1, 0], cuir: ['toile', 0x4a3524, .6, 0], papier: [null, 0xb8a880, .95, 0], cheval: [null, 0x706b62, .95, 0], crin: ['lin', 0x5c574f, .85, 0],
    peau: [null, 0xffffff, .55, 0], habit: ['lin', 0xffffff, .95, 0], poil: ['lin', 0xffffff, .9, 0], oeil: [null, 0xffffff, .12, 0], sang: [null, 0x3d0503, .22, 0],
  };
  function matiere(n) {
    if (M[n]) return M[n];
    let m;
    if (n === 'flamme') m = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.7, 1.2) });
    else if (n === 'verre') m = new THREE.MeshStandardMaterial({ color: 0xffe0b0, roughness: .08, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, emissive: 0xff9a3c, emissiveIntensity: 0 });
    else if (n === 'roche') m = roche();
    else {
      const [t, c, r, k] = DEF[n] || [null, 0xff00ff, 1, 0];
      m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k });
      if (t) { m.map = tex[t]; m.normalMap = tex[t + '_n']; const q = { toile: .4, metal: .5, bois: .9, lin: .8 }[t] || 1; m.normalScale.set(q, q); }
      if (n === 'habit' || n === 'poil') m.map = null;
      if (n === 'papier' || n === 'toile' || n === 'laine') m.side = THREE.DoubleSide;
    }
    m.name = n; if (n !== 'flamme') m.vertexColors = true;
    return M[n] = m;
  }
  // la roche : texture projetée selon trois axes, bancs de schiste, veine de charbon brillante, sol de poussier, suintements
  function roche() {
    const m = new THREE.MeshStandardMaterial({ roughness: .9 });
    m.onBeforeCompile = s => {
      for (const [k, t] of Object.entries({ tR: 'roche', tRn: 'roche_n', tP: 'pierre', tT: 'terre', tTn: 'terre_n' })) s.uniforms[k] = { value: tex[t] };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vNw; varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; vNw=normal; vH=uv.x;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D tR,tRn,tP,tT,tTn; varying vec3 vP, vNw; varying float vH; float gVe, gHu;
          vec3 tri(sampler2D t, vec3 p, vec3 b){ return texture2D(t,p.zy).rgb*b.x+texture2D(t,p.xz).rgb*b.y+texture2D(t,p.xy).rgb*b.z; }`)
        .replace('#include <map_fragment>', `
          vec3 wn=normalize(vNw), bl=pow(abs(wn),vec3(4.)); bl/=bl.x+bl.y+bl.z; vec3 q=vP/1.55;
          vec3 cR=tri(tR,q,bl), cP=tri(tP,vP/2.7+.37,bl); float g1=texture2D(tR,vP.xz/13.+vP.y*.07).g, g2=texture2D(tR,vP.zx/5.3+vP.y*.31).g;
          float ban=.5+.5*sin(vP.y*21.+g2*9.+sin(vP.x*.7)*1.3+sin(vP.z*.6)); float ve=vH+(g1-.4)*1.2+(g2-.4)*.35;
          gVe=smoothstep(.55,.68,ve)*smoothstep(1.62,1.45,ve)*(1.-smoothstep(.55,.85,abs(wn.y)));                       // la veine
          vec3 col=mix(cR*vec3(.60,.585,.58),cP*vec3(.44,.42,.41),smoothstep(.35,.6,g2))*(.62+.5*ban)*1.05;
          vec3 ch=vec3(.040,.040,.045)+cR*.055; col=mix(col,ch,gVe*.94);
          float so=smoothstep(.62,.86,wn.y)*smoothstep(.55,.15,vH); vec3 cT=texture2D(tT,vP.xz/1.7).rgb*vec3(.30,.275,.26); col=mix(col,cT*(.6+.7*g1),so);
          col*=mix(1.,.45,smoothstep(.55,.0,vH)*(1.-so)*.8);                                                              // le bas des parois est noir
          gHu=smoothstep(.40,.55,texture2D(tR,vec2(vP.x+vP.z,vP.y*.18)/6.1).r)*(1.-so)*.85+so*smoothstep(.42,.5,g2)*.7; if(vP.y<-2.4) gHu=max(gHu,.75);
          col*=1.-.38*gHu; diffuseColor.rgb=col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.94,.36,gVe),.17,gHu);')
        .replace('#include <normal_fragment_maps>', `
          vec3 nx=texture2D(tRn,q.zy).xyz*2.-1., ny=mix(texture2D(tRn,q.xz).xyz,texture2D(tTn,vP.xz/1.7).xyz,step(.5,so))*2.-1., nz=texture2D(tRn,q.xy).xyz*2.-1.; float kn=mix(1.15,.75,gHu);
          vec3 pn=wn+(vec3(0.,nx.y,nx.x)*bl.x+vec3(ny.x,0.,ny.y)*bl.y+vec3(nz.x,nz.y,0.)*bl.z)*kn; normal=normalize((viewMatrix*vec4(normalize(pn),0.)).xyz);`);
    };
    return m;
  }

  function toileCanvas(l, h, dessin, rep) { const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d'), l, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  let gr = 7; const alea = () => (gr = (gr * 16807) % 2147483647) / 2147483647;

  // ---------------------------------------------------------------- chargement

  async function octets(url, prevu, suivi) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + ' ' + r.status);
    if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); suivi(1); return b; }
    const L = r.body.getReader(), P = [];
    let n = 0;
    for (;;) { const { done, value } = await L.read(); if (done) break; P.push(value); n += value.length; suivi(Math.min(.99, n / prevu)); }
    const b = new Uint8Array(n);
    let o = 0;
    for (const p of P) { b.set(p, o); o += p.length; }
    suivi(1);
    return b.buffer;
  }
  // decor.json contient le modèle 3D compressé : { gz: base64 }
  async function degonfler(b) {
    if (!window.DecompressionStream) throw new Error('navigateur trop ancien');
    const x = atob(JSON.parse(new TextDecoder().decode(b)).gz), o = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) o[i] = x.charCodeAt(i);
    return new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  async function charger(rendu, camera, progres) {
    R = rendu; cam = camera; scene = new THREE.Scene();
    const part = { glb: 0, gens: 0, json: 0, tex: 0 }, dire = () => progres(part.glb * .52 + part.gens * .22 + part.json * .06 + part.tex * .20);
    const noms = ['bois', 'pierre', 'roche', 'terre', 'metal', 'rouille', 'toile', 'chaume', 'ecorce', 'lin'].flatMap(n => [n, n + '_n']);
    let nt = 0; const TL = new THREE.TextureLoader(), lire = b => JSON.parse(new TextDecoder().decode(b));
    const [glb, js, gens] = await Promise.all([
      octets('decor.json', 9.2e6, v => { part.glb = v; dire(); }).then(degonfler), octets('monde.json', .92e6, v => { part.json = v; dire(); }).then(lire), octets('gens.json', 4.1e6, v => { part.gens = v; dire(); }).then(degonfler),
      ...noms.map(n => new Promise((ok, ko) => TL.load('tex/' + n + '.jpg', t => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4; if (!n.endsWith('_n')) t.encoding = THREE.sRGBEncoding;
        tex[n] = t; part.tex = ++nt / noms.length; dire(); ok();
      }, undefined, () => ko(new Error('texture ' + n))))),
    ]);
    D = js; PT = D.points; GENS = gens; fx.ombreuses = [];
    const g = await new Promise((ok, ko) => new THREE.GLTFLoader().parse(glb, '', ok, ko));
    for (const o of [...g.scene.children]) {
      N[o.name] = o;
      o.traverse(m => { if (!m.isMesh) return; m.material = matiere(m.material.name); const tr = /flamme|verre/.test(m.material.name); m.castShadow = !tr; m.receiveShadow = !tr; });
      scene.add(o);
    }
    for (const n of ['cadre_0', 'cadre_1', 'cadre_2', 'traverse', 'morceau', 'berline_vide', 'berline_pleine', 'barre', 'lanterne', 'flamme', 'pic', 'pelle', 'gourde', 'sac_avoine', 'bidon', 'jeton', 'carnet', 'barrette', 'veste', 'trace']) N[n].visible = false;
    grille(); instances(); eau(); lumieres(); poussiere(); ecrits(); image();
    return { scene, N, M, PT, D, GENS };
  }

  // ---------------------------------------------------------------- sol
  let G0;

  function grille() {
    const g = D.grille, dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const h = new Int16Array(dec(g.h).buffer), n = g.nx * g.nz;
    H = new Float32Array(n);
    for (let i = 0; i < n; i++) H[i] = h[i] / 100;
    G0 = { ...g, terre: dec(g.terre), dur: dec(g.dur) };
  }
  function sol(x, z, champ) {
    const g = G0, fx_ = (x - g.x0) / g.pas, fz = (z - g.z0) / g.pas;
    const i = Math.max(0, Math.min(g.nx - 2, Math.floor(fx_))), j = Math.max(0, Math.min(g.nz - 2, Math.floor(fz)));
    const u = Math.max(0, Math.min(1, fx_ - i)), v = Math.max(0, Math.min(1, fz - j)), A = champ || H, k = j * g.nx + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + g.nx] * (1 - u) + A[k + g.nx + 1] * u) * v;
  }

  // ---------------------------------------------------------------- objets répétés, rangés par carrés pour ne dessiner que ce qui se voit

  function semer(src, L, poser, o = {}) {
    const C = new Map(), t = o.carre || 34, ob = new THREE.Object3D(), col = new THREE.Color(), meshes = []; src.traverse(m => m.isMesh && meshes.push(m)); src.updateMatrixWorld(true);
    for (const e of L) { poser(ob, e, col); ob.updateMatrix(); const k = Math.floor(ob.position.x / t) + '_' + Math.floor(ob.position.z / t); if (!C.has(k)) C.set(k, []); C.get(k).push({ m: ob.matrix.clone(), c: col.clone(), p: ob.position.clone() }); }
    const G = new THREE.Group(); G.name = 'semis';
    for (const B of C.values()) {
      const c = new THREE.Box3(); B.forEach(e => c.expandByPoint(e.p)); const s = c.getBoundingSphere(new THREE.Sphere()); s.radius += o.rayon || 3; s.center.y += (o.rayon || 3) * .5;
      for (const me of meshes) {
        const g = new THREE.BufferGeometry(); for (const a in me.geometry.attributes) g.setAttribute(a, me.geometry.attributes[a]); g.setIndex(me.geometry.index); g.boundingSphere = s;
        const im = new THREE.InstancedMesh(g, me.material, B.length); B.forEach((e, i) => { im.setMatrixAt(i, e.m); if (o.teinte) im.setColorAt(i, e.c); });
        im.castShadow = !!o.ombre; im.receiveShadow = true; im.userData.max = B.length; if (o.ombre && me.material.alphaTest) im.customDepthMaterial = profondeur(me.material); if (o.ombre) fx.ombreuses.push({ m: im, s }); G.add(im);
      }
    }
    scene.add(G); return G;
  }
  let mProf; function profondeur(m) { return mProf || (mProf = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: .42, side: THREE.DoubleSide })); }
  function instances() {
    for (let v = 0; v < 3; v++) semer(N['cadre_' + v], PT.cadres.filter(c => c[6] === v), (o, c) => { o.position.set(c[0], c[1], c[2]); o.rotation.set(0, c[3], 0); o.scale.set(c[4], c[5], 1); }, { rayon: 2.4, ombre: true, carre: 9 });
    semer(N.traverse, PT.traverses, (o, c) => { o.position.set(c[0], c[1], c[2]); o.rotation.set(0, c[3], 0); }, { rayon: 1, carre: 12 });
    semer(N.morceau, PT.morceaux, (o, c) => { o.position.set(c[0], c[1], c[2]); o.rotation.set(c[3] * 3, c[3], c[3] * 5); o.scale.setScalar(c[4]); }, { rayon: 1, carre: 12 });
    for (const p of [0, 1]) semer(N[p ? 'berline_pleine' : 'berline_vide'], PT.berlines.filter(b => b[4] === p), (o, c) => { o.position.set(c[0], c[1], c[2]); o.rotation.set(0, c[3], 0); }, { rayon: 1.6, ombre: true, carre: 12 });
    N.cheval.position.set(...PT.cheval.p); N.cheval.rotation.y = Math.PI * .06;
  }
  // l'eau noire de la galerie basse : elle renvoie la lampe et ride autour de celui qui marche
  function eau() {
    const q = PT.eau.y, g = new THREE.PlaneGeometry(48, 14); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ transparent: true, uniforms: { uT: U.t, tR: { value: tex.roche }, tN: { value: tex.toile_n }, lan: U.lan, lanI: U.lanI, jo: U.jo, lui: U.lui }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `uniform float uT,lanI; uniform vec3 lan,jo,lui; uniform sampler2D tN,tR; varying vec3 w;
        vec2 onde(vec2 c){ vec2 d=w.xz-c; float l=length(d)+.01; return d/l*sin(l*11.-uT*9.)*.16*exp(-l*1.1); }
        void main(){ vec3 V=cameraPosition-w; float d=length(V); V/=d; vec2 p=w.xz; vec2 a=(texture2D(tN,p*.13+uT*vec2(.011,.004)).xy+texture2D(tN,p.yx*.31+uT*vec2(-.006,.013)).xy-1.)*.20+onde(jo.xz)+onde(lui.xz);
          vec3 n=normalize(vec3(a.x,1.,a.y)); float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.); vec3 r=reflect(-V,n); vec3 L=lan-w; float dl=length(L); L/=dl;
          vec3 c=vec3(.004,.005,.006)+vec3(1.,.60,.28)*lanI*(pow(max(dot(r,L),0.),60.)*3.*exp(-dl*.16)+pow(max(dot(r,L),0.),6.)*.10*exp(-dl*.3)+max(dot(n,L),0.)*.018/(1.+dl*dl*.12)); vec3 h=r; h.y=max(h.y,.06); vec3 q=w+h*min(1.9/h.y,1.7/max(.12,abs(h.z))); vec3 e=q-lan; float ed=dot(e,e); vec3 tr=texture2D(tR,vec2(q.x*.35,q.y*.35+q.z*.2)).rgb; tr*=tr; c+=tr*vec3(1.,.60,.28)*lanI*(.10+fr)*2.6/(1.+ed*.42); c+=vec3(.05,.055,.06)*fr*.07;
          gl_FragColor=vec4(c,mix(.72,.97,fr)); }` });
    const o = new THREE.Mesh(g, m); o.position.set(-15, q, 32); scene.add(o); fx.eau = o;
  }
  function lumieres() {
    scene.fog = new THREE.FogExp2(0x040405, .035); scene.background = new THREE.Color(0x000000);
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ vec3 v=normalize(d); float b=smoothstep(.86,.97,dot(v,normalize(vec3(.6,.3,.4)))); gl_FragColor=vec4(vec3(.07,.068,.066)+b*vec3(.7,.5,.32),1.); }' })));
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(s, .02).texture; pm.dispose();
    lum.hemi = new THREE.HemisphereLight(0x8fa0b4, 0x3a3430, .05); scene.add(lum.hemi);
    lum.lan = new THREE.PointLight(0xffa355, 0, 17, 1.7); lum.lan.castShadow = true;
    Object.assign(lum.lan.shadow, { bias: -.004, normalBias: .035, radius: 3 }); lum.lan.shadow.mapSize.set(512, 512); lum.lan.shadow.camera.near = .10; lum.lan.shadow.camera.far = 16; lum.lan.shadow.autoUpdate = false; scene.add(lum.lan);
    lum.feu = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa04c, 0, 9, 1.7); scene.add(l); return l; });
    lum.aux = new THREE.PointLight(0xffb060, 0, 9, 1.8); scene.add(lum.aux);
    lum.jour = new THREE.SpotLight(0xcfe0f4, 0, 40, .16, .8, .6); lum.jour.position.set(PT.puits.p[0], 33, PT.puits.p[2]); lum.jour.target.position.set(...PT.puits.p); scene.add(lum.jour, lum.jour.target);
    // le jour, tout en haut du puits, et son rayon
    const j = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3.0, 3.6), fog: false })); j.rotation.x = Math.PI / 2; j.position.set(PT.puits.p[0], 33.8, PT.puits.p[2]); scene.add(j); fx.ciel = j;
    const r = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 28, 24, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: U.t, a: { value: 1 } }, vertexShader: 'varying vec3 w; varying vec3 n; void main(){ n=normalize(normalMatrix*normal); w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: 'uniform float uT,a; varying vec3 w,n; void main(){ float k=pow(abs(n.z),2.)*smoothstep(5.6,9.,w.y)*(.75+.25*sin(w.y*1.3+uT*.4)); gl_FragColor=vec4(vec3(.42,.52,.66)*k*.055*a,1.); }' })); r.position.set(PT.puits.p[0], 19.8, PT.puits.p[2]); scene.add(r); fx.rayon = r;
  }

  // flammes dessinées : une planche qui tourne vers la caméra, nourrie par du bruit
  let mFl; const gFl = new THREE.PlaneGeometry(1, 1); gFl.translate(0, .5, 0);
  function flamme(p, s, l = .62) {
    if (!mFl) mFl = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.t },
      vertexShader: `uniform float uT; varying vec2 u; varying float g; void main(){ u=uv; vec4 c=modelMatrix*vec4(0.,0.,0.,1.); g=fract(c.x*3.7+c.z*5.3)*9.; vec2 e=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-c.xyz)); vec3 w=c.xyz+r*position.x*e.x+vec3(0.,position.y*e.y*(1.+.10*sin(uT*8.+g)),0.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform float uT; varying vec2 u; varying float g; float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float y=u.y; float w=(n(vec2(u.x*3.+g,y*2.6-uT*2.6))-.5)*.55*y+(n(vec2(u.x*7.,y*6.-uT*4.4+g))-.5)*.22*y; float x=abs(u.x-.5+w)*2.; float f=x/max(.02,(.72*pow(1.-y,.75)*smoothstep(-.02,.16,y))); float a=smoothstep(1.,.25,f); float c=smoothstep(.75,.0,f)*(1.-y*.8);
          gl_FragColor=vec4((vec3(1.9,.52,.07)*a+vec3(2.6,1.7,.55)*c)*(1.-y*.45),1.); }` });
    const o = new THREE.Mesh(gFl, mFl); o.position.set(...p); o.scale.set(s * l, s, 1); o.renderOrder = 5; scene.add(o); return o;
  }
  // un feu : { p:[x,y,z], i:force, c:couleur, vif:tremblement, fl:[hauteur, dy] ou rien }
  function feu(id, p, i, o = {}) { let f = feux.find(q => q.id === id); if (!f) feux.push(f = { id }); Object.assign(f, { p, i, c: o.c || 0xff8a3a, r: o.r || 8, vif: o.vif === undefined ? 1 : o.vif, ph: f.ph || alea() * 9 }); if (o.fl && !f.fl) f.fl = (Array.isArray(o.fl[0]) ? o.fl : [o.fl]).map(q => flamme([p[0] + (q[1] || 0), p[1] + (q[2] || 0), p[2] + (q[3] || 0)], q[0], q[4])); return f; }
  function eteindre(id) { const k = feux.findIndex(f => f.id === id); if (k < 0) return; (feux[k].fl || []).forEach(o => scene.remove(o)); feux.splice(k, 1); }
  function partager(p, dt) {
    const L = feux.filter(f => f.i > 0).map(f => [f, Math.hypot(f.p[0] - p.x, f.p[2] - p.z)]).sort((a, b) => a[1] - b[1]).slice(0, 3), t = U.t.value;
    lum.feu.forEach((l, k) => { const f = L[k] && L[k][0]; if (!f || L[k][1] > 26) { l.intensity = 0; return; } l.position.set(...f.p); l.color.setHex(f.c); l.distance = f.r; l.intensity = f.i * (1 + f.vif * (.10 * Math.sin(t * 9 + f.ph) + .07 * Math.sin(t * 17.3 + f.ph * 2) + .06 * Math.sin(t * 5.1 + f.ph))); });
  }
  // la poussière de charbon en suspension : elle ne se voit que dans la lumière
  function poussiere() {
    const n = 900, p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([Math.random() * 14, Math.random() * 5, Math.random() * 14], i * 3); k[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.t, lan: U.lan, lanI: U.lanI, e: { value: 1 }, gaz: U.gaz },
      vertexShader: `uniform float uT,lanI,e; uniform vec3 lan; attribute float k; varying float v; void main(){ vec3 p=position+vec3(sin(uT*.21+k*40.)*.4+uT*.06,-uT*.03*(.4+k),cos(uT*.17+k*70.)*.4); vec3 c=cameraPosition-vec3(7.,2.5,7.); p=c+mod(p-c,vec3(14.,5.,14.)); float d=length(p-lan); v=lanI*(.35+k)*exp(-d*.62); vec4 q=viewMatrix*vec4(p,1.); v*=smoothstep(.25,.9,-q.z); gl_Position=projectionMatrix*q; gl_PointSize=e*clamp((7.+9.*k)/max(.3,-q.z),1.,9.); }`,
      fragmentShader: 'uniform float gaz; varying float v; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(1.,.68,.40),vec3(.35,.55,1.),gaz)*v*.34*max(0.,1.-r),1.); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); fx.poussiere = o;
    const t = toileCanvas(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, 'rgba(255,255,255,.38)'); g.addColorStop(.45, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
    fx.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0xff9a48, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); fx.halo.scale.set(.5, .5, 1); fx.halo.visible = false; scene.add(fx.halo); fx.texHalo = t;
  }

  // ---------------------------------------------------------------- écrits, traces

  function panneau(t, l, h, p, n, dy = 0, o = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, roughness: o.r || .55, ...(o.m || {}) })); m.position.set(p[0] + n[0] * .012, p[1] + dy, p[2] + n[1] * .012); m.rotation.y = Math.atan2(n[0], n[1]); m.receiveShadow = true; (o.dans || scene).add(m); return m; }
  // le tableau noir du refuge : des bâtons de craie, et ce que Basile y écrit
  function craie(L, batons) {
    const c = fx.craie.image, x = c.getContext('2d'), l = c.width, h = c.height; x.fillStyle = '#141615'; x.fillRect(0, 0, l, h); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(200,205,200,${Math.random() * .035})`; x.beginPath(); x.ellipse(Math.random() * l, Math.random() * h, 40 + Math.random() * 130, 8 + Math.random() * 22, Math.random() * .5 - .25, 0, 7); x.fill(); }
    x.strokeStyle = x.fillStyle = 'rgba(226,224,214,.86)'; x.lineCap = 'round'; x.font = '58px "La Belle Aurore",cursive'; L.forEach((s, i) => x.fillText(s, 60, 92 + i * 74));
    for (let i = 0; i < batons; i++) { const g = Math.floor(i / 5), k = i % 5, X = 80 + g * 210 + k * 34, Y = h - 210; x.lineWidth = 7 + Math.random() * 3; x.beginPath(); if (k === 4) { x.moveTo(X - 158, Y + 100); x.lineTo(X + 4, Y + 28); } else { x.moveTo(X + Math.random() * 6, Y + Math.random() * 10); x.lineTo(X + Math.random() * 8 - 4, Y + 128); } x.stroke(); }
    for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(20,22,21,${Math.random() * .8})`; x.fillRect(Math.random() * l, Math.random() * h, 2, 2); } fx.craie.needsUpdate = true;
  }
  function ecrits() {
    fx.craie = toileCanvas(1024, 640, () => { }); panneau(fx.craie, 1.42, .87, PT.tableau.p, PT.tableau.n, 0, { r: .95 }); craie(['Fosse. 10 mars.'], 0);
    fx.traces = new THREE.Group(); scene.add(fx.traces);
    const main = toileCanvas(128, 256, x => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(64, 176, 34, 44, 0, 0, 7); x.fill(); for (const [a, L, d] of [[-.42, 62, 0], [-.16, 92, 0], [.03, 100, 0], [.22, 88, 0], [1.05, 60, 26]]) { x.save(); x.translate(64, 160 + d); x.rotate(a); x.beginPath(); x.ellipse(0, -L * .72, 9, L * .5, 0, 0, 7); x.fill(); x.restore(); } });
    M.suie = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .5, transparent: true, alphaMap: main, opacity: .92, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false, side: THREE.DoubleSide }); fx.sang = new THREE.Group(); scene.add(fx.sang);
    N.trace.traverse(m => { if (m.isMesh) m.material = M.boue = new THREE.MeshStandardMaterial({ color: 0x060606, roughness: .25, transparent: true, opacity: .8, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false }); });
  }
  // une main noire laissée quelque part
  function main(p, n, s = .24, r = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s * .55, s), M.suie); m.position.set(p[0] + n[0] * .012, p[1] + n[1] * .012, p[2] + n[2] * .012); m.lookAt(p[0] + n[0], p[1] + n[1], p[2] + n[2]); m.rotateZ(r); m.receiveShadow = true; fx.sang.add(m); return m; }

  // ---------------------------------------------------------------- image finale

  let rt, rb1, rb2, sq, cq, mPost, mFlou, mClair;
  const post = { noir: { value: 1 }, peur: { value: 0 }, eau: { value: 0 }, lum: { value: 1 }, blanc: { value: 0 }, sat: { value: .9 }, halo: { value: .55 }, grain: { value: 1 } };
  function image() {
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    rt = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 4 }); rb1 = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }); rb2 = rb1.clone();
    cq = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', S = (f, un) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: f, uniforms: un, depthTest: false, depthWrite: false });
    mClair = S('uniform sampler2D t; uniform vec2 p; varying vec2 u; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2) c+=min(texture2D(t,u+vec2(float(i),float(j))*p).rgb,vec3(12.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,1.8,l),1.); }', { t: { value: null }, p: { value: new THREE.Vector2() } });
    mFlou = S('uniform sampler2D t; uniform vec2 p; varying vec2 u; void main(){ vec3 c=texture2D(t,u).rgb*.16; float w[6]; w[0]=.15;w[1]=.12;w[2]=.08;w[3]=.045;w[4]=.02;w[5]=.008; for(int i=0;i<6;i++){ float k=float(i)*1.6+1.2; c+=(texture2D(t,u+p*k).rgb+texture2D(t,u-p*k).rgb)*w[i]; } gl_FragColor=vec4(c,1.); }', { t: { value: null }, p: { value: new THREE.Vector2() } });
    mPost = S(`uniform sampler2D t,b; uniform float T,noir,peur,eau,lum,blanc,sat,halo,grain; varying vec2 u;
      float r(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 c=u-.5; float d=dot(c,c); vec2 q=u; q+=eau*vec2(sin(u.y*17.+T*2.3),cos(u.x*13.+T*1.9))*.008; q-=c*peur*.045*(.6+.4*sin(T*7.))*d*4.;
        float ab=(.0012+.010*peur+.006*eau)*d*4.; vec3 k=vec3(texture2D(t,q+c*ab).r,texture2D(t,q).g,texture2D(t,q-c*ab).b);
        k+=texture2D(b,q).rgb*halo; k*=lum*1.35; k=(k*(2.51*k+.03))/(k*(2.43*k+.59)+.14); float l=dot(k,vec3(.3,.59,.11));
        k=mix(vec3(l),k,max(0.,sat-peur*.35)); k=mix(k,k*vec3(.94,1.,1.05)+vec3(0.,.001,.003),.7*(1.-l)*min(1.,sat*2.)); k=mix(k,k*vec3(.35,.75,.72),eau);
        k*=1.-smoothstep(.12,.62,d*(1.15+peur*1.5))*(.72+peur*.25); k=clamp(k,0.,1.); k=mix(k*12.92,1.055*pow(max(k,vec3(1e-5)),vec3(.41666))-.055,step(.0031308,k));
        k+=(r(u*vec2(917.,613.)+fract(T)*31.)-.5)*(.045+.07*peur)*grain*(1.-l*.6); k=mix(k,vec3(.93,.97,1.),blanc); gl_FragColor=vec4(k*(1.-noir),1.); }`,
      { t: { value: null }, b: { value: null }, T: U.t, ...post });
    sq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mPost); sq.frustumCulled = false;
  }
  function taille(l, h, q) {
    R.setPixelRatio(1); const a = Math.max(2, Math.round(l * q)), b = Math.max(2, Math.round(h * q));
    R.setSize(a, b, false); rt.setSize(a, b); rb1.setSize(a >> 2 || 1, b >> 2 || 1); rb2.setSize(a >> 2 || 1, b >> 2 || 1);
    cam.aspect = l / h; cam.updateProjectionMatrix();
  }
  // réglages d'image choisis par le joueur
  function qualite(o) {
    if (o.herbe !== undefined) fx.poussiere.geometry.setDrawRange(0, Math.round(900 * o.herbe));
    if (o.lisse !== undefined) { const s = o.lisse ? 4 : 0; if (rt.samples !== s) { rt.samples = s; rt.dispose(); } }
    if (o.ombres !== undefined) { const l = lum.lan, n = o.ombres || 512; l.castShadow = o.ombres > 0; if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } }
  }

  function passe(m, cible) { sq.material = m; R.setRenderTarget(cible); R.render(sq, cq); }
  let tOmbre = 0;
  // l'ombre de la lampe, avec les seuls objets utiles
  function ombrer() {
    const lan = lum.lan.castShadow && lum.lan.intensity > .01; lum.lan.shadow.needsUpdate = lan; if (!lan) return; const p = lum.lan.position; for (const o of fx.ombreuses) o.m.castShadow = o.s.center.distanceTo(p) - o.s.radius < 9; for (const e of Gens.tous) e.mesh.castShadow = e.visible && e.p.distanceTo(p) < 6.5;
  }

  function rendre() {
    ombrer();
    R.setRenderTarget(rt); R.render(scene, cam);
    const w = rb1.width, h = rb1.height;
    if (post.halo.value > 0) {
    mClair.uniforms.t.value = rt.texture; mClair.uniforms.p.value.set(.25 / w, .25 / h); passe(mClair, rb1);
    for (let i = 0; i < 2; i++) { mFlou.uniforms.t.value = rb1.texture; mFlou.uniforms.p.value.set((1 + i) / w, 0); passe(mFlou, rb2); mFlou.uniforms.t.value = rb2.texture; mFlou.uniforms.p.value.set(0, (1 + i) / h); passe(mFlou, rb1); }
    }
    mPost.uniforms.t.value = rt.texture; mPost.uniforms.b.value = rb1.texture; passe(mPost, null);
  }

  // ---------------------------------------------------------------- ambiance
  const A = { noir: .05, jour: 0, gaz: 0 };
  function ambiance(dt, p) {
    const e = .10 + Math.min(1.2, U.lanI.value) * .16; for (const n in M) if (M[n].isMeshStandardMaterial) M[n].envMapIntensity = e * (n === 'roche' ? .55 : 1);
    lum.hemi.intensity = A.noir; const pres = Math.hypot(p.x - PT.puits.p[0], p.z - PT.puits.p[2]) < 34; lum.jour.intensity = pres ? A.jour * 9 : 0; fx.rayon.visible = fx.ciel.visible = pres; U.gaz.value = A.gaz; partager(p, dt);
  }
  return { charger, sol, taille, qualite, rendre, ambiance, feu, eteindre, feux, flamme, main, panneau, toileCanvas, craie, A, U, M, N, fx, lum, post, matiere, get scene() { return scene; }, get G0() { return G0; }, get gens() { return GENS; } };
})();
