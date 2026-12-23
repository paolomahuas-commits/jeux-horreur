// Le monde : chargement, matières, terrain, végétation, rivière, ciel, lumières, image finale.
'use strict';
const Monde = (() => {
  const tex = {}, M = {}, N = {};
  const U = { t: { value: 0 }, vent: { value: 1 }, mouille: { value: 0 }, jo: { value: new THREE.Vector3(0, -99, 0) }, lui: { value: new THREE.Vector3(0, -99, 0) } };
  let scene, cam, R, D, H, PT, GENS;
  const lum = {}, fx = {}, feux = [];
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // nom : [texture, couleur, rugosité, métal]
  const DEF = {
    torchis: ['torchis', 0xe9e2d0, .95, 0], bois: ['bois', 0xe6d3bb, .85, 0], bois_fonce: ['bois', 0x8a6a52, .8, 0], bois_gris: ['bois', 0xb9aa98, .92, 0], bois_clair: ['bois', 0xffe2ba, .85, 0], bois_peint: ['bois', 0x8c4a34, .6, 0],
    pierre: ['pierre', 0xe8e4dc, .92, 0], dalles: ['dalles', 0xd8d4cc, .78, 0], terre_sol: ['terre', 0xaaa195, 1, 0], tertre: ['terre', 0x857668, 1, 0],
    metal: ['metal', 0x34363a, .6, .4], bronze: [null, 0x7a5a28, .4, .9], bardeau: ['bardeau', 0xf2ece4, .92, 0], chaume: ['chaume', 0xcfc4ae, 1, 0], foin: ['chaume', 0xffeec4, 1, 0], ecorce: ['ecorce', 0xffffff, .95, 0],
    lin: ['lin', 0xd8d0bc, .95, 0], laine: ['lin', 0xffffff, 1, 0], laine2: ['lin', 0xffffff, 1, 0], laine3: ['lin', 0x5d5048, 1, 0], osier: ['bois', 0xa58e6e, .95, 0], cuir: ['toile', 0x53351f, .6, 0], cuir_int: ['toile', 0x2e1d12, .9, 0],
    terre_cuite: [null, 0x7d4026, .55, 0], cendre: [null, 0x26221f, 1, 0], charbon: [null, 0x0c0b0b, .9, 0], ail: [null, 0xcfc6b2, .6, 0], cire: [null, 0xd9c48c, .5, 0], corde: [null, 0x7d6a45, 1, 0], noir: [null, 0x030202, 1, 0],
    papier: [null, 0xcdb98c, .95, 0], plume: [null, 0xcfcfc6, .9, 0], eau_noire: [null, 0x05080a, .05, .3], feuille_verte: [null, 0x37521d, .8, 0], baie: [null, 0x8c120c, .35, 0], herbe_seche: [null, 0x5d6236, 1, 0], fourrure: ['lin', 0x1d1815, 1, 0],
    peau: [null, 0xffffff, .62, 0], habit: ['lin', 0xffffff, .95, 0], poil: ['lin', 0xffffff, .9, 0], oeil: [null, 0xffffff, .12, 0], sang: [null, 0x3d0503, .22, 0],
  };
  const vent = `{ vec3 w=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;`;
  const sansFace = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  function matiere(n) {
    if (M[n]) return M[n];
    let m;
    if (n === 'flamme') m = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.0, 1.0) });
    else if (n === 'corne') m = new THREE.MeshStandardMaterial({ color: 0xc89a55, roughness: .4, transparent: true, opacity: .30, depthWrite: false, side: THREE.DoubleSide, emissive: 0xff9a3c, emissiveIntensity: 0 });
    else if (n === 'feuilles') {
      m = new THREE.MeshStandardMaterial({ roughness: .85, map: feuillage(), alphaTest: .42, side: THREE.DoubleSide });
      m.onBeforeCompile = s => {
        sansFace(s); s.uniforms.uT = U.t; s.uniforms.uV = U.vent;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uV;').replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          ${vent} float k=.02*position.y*uV; transformed.x+=k*(sin(uT*1.1+w.x*.3+position.z)+.5*sin(uT*2.7+position.x*2.+w.z)); transformed.z+=k*.7*sin(uT*1.4+w.z*.3+position.x); }
          #endif`);
      };
    } else if (/^mais_/.test(n)) {
      m = new THREE.MeshStandardMaterial({ color: { mais_tige: 0x343f20, mais_feuille: 0x203314, mais_epi: 0x544829 }[n], roughness: .7, side: THREE.DoubleSide });
      m.onBeforeCompile = s => {
        s.uniforms.uT = U.t; s.uniforms.uV = U.vent; s.uniforms.uJ = U.jo; s.uniforms.uL = U.lui;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uV; uniform vec3 uJ,uL;').replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          ${vent} float k=position.y*position.y*.028*uV; vec2 o=vec2(k*(sin(uT*1.3+w.x*.4+w.z*.23)+.4*sin(uT*3.1+w.x*2.)),k*.6*sin(uT*1.7+w.z*.5));
          for(int i=0;i<2;i++){ vec3 q=i==0?uJ:uL; vec2 d=w.xz-q.xz; float l=length(d)+.001; o+=d/l*smoothstep(1.25,.1,l)*min(position.y,1.3)*.55; }
          mat2 im=mat2(instanceMatrix[0].xz,instanceMatrix[2].xz); transformed.xz+=o*im/dot(instanceMatrix[0].xz,instanceMatrix[0].xz); }
          #endif`);
      };
    } else {
      const [t, c, r, k] = DEF[n] || [null, 0xff00ff, 1, 0];
      m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k });
      if (t) { m.map = tex[t]; m.normalMap = tex[t + '_n']; const q = { toile: .3, metal: .5, bois: .8, lin: .8, terre: .5, torchis: .5 }[t] || 1; m.normalScale.set(q, q); }
      if (n === 'laine' || n === 'laine2') m.map = kilim(n === 'laine' ? 0 : 1);
      if (n === 'habit' || n === 'poil') m.map = null;
      if (n === 'feuille_verte' || n === 'herbe_seche' || n === 'papier') m.side = THREE.DoubleSide;
    }
    m.name = n; if (n !== 'flamme') m.vertexColors = true;
    return M[n] = m;
  }
  function toileCanvas(l, h, dessin, rep) { const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d'), l, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  let gr = 7; const alea = () => (gr = (gr * 16807) % 2147483647) / 2147483647;
  function feuillage() {
    return toileCanvas(256, 256, (x, l) => {
      for (let i = 0; i < 150; i++) {
        const a = alea() * 6.283, r = Math.pow(alea(), .6) * 112, X = 128 + Math.cos(a) * r, Y = 128 + Math.sin(a) * r, k = .55 + alea() * .6, s = 9 + alea() * 9;
        x.save(); x.translate(X, Y); x.rotate(alea() * 6.283); x.fillStyle = `rgb(${70 * k | 0},${98 * k | 0},${36 * k | 0})`; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * .72, s, 0); x.quadraticCurveTo(0, s * .72, -s, 0); x.fill(); x.strokeStyle = `rgba(20,30,8,.5)`; x.lineWidth = 1; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s, 0); x.stroke(); x.restore();
      }
    });
  }
  function kilim(k) {
    const C = k ? ['#7c2a1a', '#c7a86a', '#26201c', '#a4572a', '#e0d3b2'] : ['#8f2016', '#1d2a3a', '#d9c79c', '#5c1510', '#b98a3a'];
    return toileCanvas(256, 256, (x, l, h) => {
      let y = 0, i = 0; while (y < h) { const e = [18, 7, 30, 7, 12, 26, 9][i % 7]; x.fillStyle = C[i % 5]; x.fillRect(0, y, l, e); if (e > 20) { x.fillStyle = C[(i + 2) % 5]; for (let q = 0; q < l; q += 32) { x.beginPath(); x.moveTo(q, y + e / 2); x.lineTo(q + 16, y + 3); x.lineTo(q + 32, y + e / 2); x.lineTo(q + 16, y + e - 3); x.fill(); } } y += e; i++; }
      for (let q = 0; q < 5000; q++) { x.fillStyle = `rgba(${alea() < .5 ? '0,0,0' : '255,240,210'},${alea() * .09})`; x.fillRect(alea() * l, alea() * h, 1 + alea() * 5, 1); }
    }, true);
  }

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
    const part = { glb: 0, gens: 0, json: 0, tex: 0 }, dire = () => progres(part.glb * .42 + part.gens * .32 + part.json * .06 + part.tex * .20);
    const noms = ['bois', 'pierre', 'dalles', 'roche', 'herbe', 'terre', 'metal', 'toile', 'bardeau', 'chaume', 'ecorce', 'lin', 'torchis'].flatMap(n => [n, n + '_n']);
    let nt = 0; const TL = new THREE.TextureLoader(), lire = b => JSON.parse(new TextDecoder().decode(b));
    const [glb, js, gens] = await Promise.all([
      octets('decor.json', 5.4e6, v => { part.glb = v; dire(); }).then(degonfler), octets('monde.json', .63e6, v => { part.json = v; dire(); }).then(lire), octets('gens.json', 4e6, v => { part.gens = v; dire(); }).then(degonfler),
      ...noms.map(n => new Promise((ok, ko) => TL.load('tex/' + n + '.jpg', t => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4; if (!n.endsWith('_n')) t.encoding = THREE.sRGBEncoding;
        tex[n] = t; part.tex = ++nt / noms.length; dire(); ok();
      }, undefined, () => ko(new Error('texture ' + n))))),
    ]);
    D = js; PT = D.points; GENS = gens;
    const g = await new Promise((ok, ko) => new THREE.GLTFLoader().parse(glb, '', ok, ko));
    for (const o of [...g.scene.children]) {
      N[o.name] = o;
      o.traverse(m => { if (!m.isMesh) return; m.material = matiere(m.material.name); const tr = /flamme|corne/.test(m.material.name); m.castShadow = !tr; m.receiveShadow = !tr; });
      scene.add(o);
    }
    for (const n of ['tombe_neuve', 'fosse_ouverte', 'cercueil', 'couvercle', 'pieu', 'maillet', 'plesse', 'barque', 'mais', 'chene_tronc', 'chene_feuilles', 'arbre1_tronc', 'arbre1_feuilles', 'arbre2_tronc', 'arbre2_feuilles', 'saule_tronc', 'saule_feuilles', 'buisson_feuilles', 'branche', 'lanterne', 'flamme', 'barre', 'souliers', 'icone_peter', 'livre', 'papier', 'encrier', 'sac_mil', 'cierge', 'cierges_paquet', 'chapeau', 'manteau', 'trace', 'meule', 'tas_bois', 'billot', 'linge', 'epouvantail', 'charrette']) N[n].visible = false;
    grille(); terrain(); instances(); herbes(); riviere(); ciel(); lumieres(); brume(); ecrits(); image();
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
  function terrain() {
    const { nx, nz, x0, z0, pas, terre, dur } = G0, n = nx * nz;
    const p = new Float32Array(n * 3), no = new Float32Array(n * 3), a = new Float32Array(n * 2), id = new Uint32Array((nx - 1) * (nz - 1) * 6);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
      const d = dur[k] / 255; p[k * 3] = x0 + i * pas; p[k * 3 + 1] = H[k] - .22 * d; p[k * 3 + 2] = z0 + j * pas;
      const hx = H[k + (i < nx - 1 ? 1 : 0)] - H[k - (i ? 1 : 0)], hz = H[k + (j < nz - 1 ? nx : 0)] - H[k - (j ? nx : 0)], l = Math.hypot(hx, 2 * pas, hz);
      no[k * 3] = -hx / l; no[k * 3 + 1] = 2 * pas / l; no[k * 3 + 2] = -hz / l; a[k * 2] = terre[k] / 255; a[k * 2 + 1] = d;
    }
    for (let j = 0, q = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; id[q++] = k; id[q++] = k + nx; id[q++] = k + 1; id[q++] = k + 1; id[q++] = k + nx; id[q++] = k + nx + 1; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(no, 3)); geo.setAttribute('aM', new THREE.BufferAttribute(a, 2)); geo.setIndex(new THREE.BufferAttribute(id, 1));
    const m = new THREE.MeshStandardMaterial({ roughness: 1 });
    m.onBeforeCompile = s => {
      for (const [k, t] of Object.entries({ tH: 'herbe', tHn: 'herbe_n', tT: 'terre', tTn: 'terre_n' })) s.uniforms[k] = { value: tex[t] };
      s.uniforms.uMo = U.mouille; s.uniforms.uMa = { value: new THREE.Vector4(...PT.mais) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aM; varying vec2 vM; varying vec3 vP, vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM; vP=position; vNw=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tH,tHn,tT,tTn; uniform float uMo; uniform vec4 uMa; varying vec2 vM; varying vec3 vP, vNw;')
        .replace('#include <map_fragment>', `
          vec3 wn=normalize(vNw); vec2 q=vP.xz; if(abs(q.x+15.)<1.6&&abs(q.y+50.5)<1.02&&vP.y<5.32) discard;   // la fosse a ses propres parois
          float gr=texture2D(tH,q/19.).g, gv=texture2D(tT,q/27.).g;
          vec3 cH=texture2D(tH,q/2.3).rgb*mix(vec3(.80,.86,.62),vec3(1.12,1.08,.86),smoothstep(.14,.34,gr))*1.05; vec3 cT=texture2D(tT,q/1.9).rgb*vec3(.95,.92,.84)*mix(.78,1.18,smoothstep(.15,.40,gv));
          float champ=step(uMa.x,q.x)*step(q.x,uMa.z)*step(uMa.y,q.y)*step(q.y,uMa.w);
          float si=.5+.5*sin(q.y*6.2832/.78); cT=mix(cT,cT*(.45+.5*si),champ);
          float kT=clamp(vM.x*1.35-(1.-dot(cT,vec3(.9)))*.30,0.,1.); kT=max(kT,smoothstep(-.10,-.45,vP.y));
          vec3 col=mix(cH,cT,smoothstep(.12,.72,kT)); float bas=smoothstep(-.18,-.7,vP.y); col*=mix(1.,.42,bas);
          diffuseColor.rgb=col*mix(1.1,.72,uMo*.8);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(1.,.45,max(uMo*.55,smoothstep(-.25,-.55,vP.y)*.9));')
        .replace('#include <normal_fragment_maps>', `
          vec2 a1=texture2D(tHn,q/2.3).xy*2.-1., a2=texture2D(tTn,q/1.9).xy*2.-1.; vec2 ah=mix(a1*.9,a2*.9,kT); ah.y+=champ*cos(q.y*6.2832/.78)*.8;
          normal=normalize((viewMatrix*vec4(normalize(wn+vec3(ah.x,0.,ah.y)*.9),0.)).xyz);`);
    };
    const t = new THREE.Mesh(geo, m); t.receiveShadow = true; t.frustumCulled = false; t.name = 'terrain'; scene.add(t); fx.terrain = t;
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
    fx.ombreuses = [];
    semer(N.plesse, PT.clotures, (o, c) => { o.position.set(c[0], c[1], c[2]); o.rotation.set(0, c[3] ? Math.PI / 2 : 0, 0); o.rotateZ(Math.atan2(c[6], 1)); o.rotateX(c[5]); o.scale.set(c[4], 1, 1); }, { rayon: 1.5, ombre: true });
    const L = [], [x0, z0, x1, z1] = PT.mais; let r = 0;
    for (let z = z0 + .4; z < z1; z += .78, r++) for (let x = x0 + .3 + (r % 2) * .25; x < x1; x += .56) { const X = x + (alea() - .5) * .2, Z = z + (alea() - .5) * .12; if (alea() < .04 || sol(X, Z, G0.terre) > 232 || (Math.abs(X - PT.epouvantail.p[0]) < 1.6 && Math.abs(Z - PT.epouvantail.p[2]) < 1.6)) continue; L.push([X, Z]); }
    fx.mais = semer(N.mais, L, (o, e, c) => { o.position.set(e[0], sol(e[0], e[1]) - .02, e[1]); o.rotation.set((alea() - .5) * .12, alea() * 6.283, (alea() - .5) * .12); o.scale.setScalar(.88 + alea() * .28); const k = .75 + alea() * .5; c.setRGB(k * (1 + alea() * .2), k, k * .8); }, { rayon: 2, teinte: true, carre: 10 });
    fx.nbMais = L.length;
    const A = PT.arbres, pos = (o, a, c) => { o.position.set(a[1], a[2], a[3]); o.rotation.set(0, a[5], 0); o.scale.setScalar(a[4]); const k = .75 + ((a[5] * 7) % 1) * .5; c.setRGB(k * (.9 + ((a[5] * 13) % 1) * .3), k, k * .85); };
    ['arbre1', 'arbre2', 'saule'].forEach((n, i) => { const L = A.filter(a => a[0] === i); semer(N[n + '_tronc'], L, pos, { rayon: 7, ombre: true, carre: 40 }); semer(N[n + '_feuilles'], L, pos, { rayon: 8, ombre: true, teinte: true, carre: 40 }); });
    semer(N.buisson_feuilles, PT.buissons, (o, b, c) => { o.position.set(b[0], b[1], b[2]); o.rotation.set(0, b[4], 0); o.scale.setScalar(b[3]); const k = .7 + ((b[4] * 7) % 1) * .45; c.setRGB(k, k, k * .85); }, { rayon: 2, ombre: true, teinte: true, carre: 40 });
    const ch = PT.chene.p; for (const n of ['chene_tronc', 'chene_feuilles']) { const o = N[n]; o.visible = true; o.position.set(...ch); }
    // le grand chêne passe par le même dessin que les autres arbres, pour le vent
    N.chene_feuilles.visible = false; fx.chene = semer(N.chene_feuilles, [0], (o, e, c) => { o.position.set(...ch); o.rotation.set(0, 0, 0); o.scale.setScalar(1); c.setRGB(.8, .85, .7); }, { rayon: 9, ombre: true, teinte: true });
    semer(N.meule, PT.meules, (o, m) => { o.position.set(m[0], m[1], m[2]); o.rotation.set(0, m[3], 0); o.scale.setScalar(.9 + (m[3] % 1) * .25); }, { rayon: 3, ombre: true });
    semer(N.tas_bois, PT.bois, (o, m) => { o.position.set(m[0], m[1], m[2]); o.rotation.set(0, m[3] ? Math.PI / 2 : 0, 0); o.scale.setScalar(1); }, { rayon: 2, ombre: true });
    const met = (n, p, r = 0) => { const o = N[n]; o.visible = true; o.position.set(...p); o.rotation.y = r; }; met('billot', PT.billot.p, .6); met('linge', PT.linge.p, 0); met('epouvantail', PT.epouvantail.p, -1.2); met('charrette', PT.charrette.p, .08);
  }
  // l'herbe suit le joueur : chaque touffe se replace quand elle sort du carré
  let hb; const COTE = 46;
  function herbes() {
    const br = 7, p = [], no = [], c = [];
    for (let b = 0; b < br; b++) {
      const a = b / br * 6.283 + .4, r = .05 + .06 * (b % 3), h = .17 + .11 * ((b * 7) % 5) / 5, w = .0056, x = Math.cos(a) * r, z = Math.sin(a) * r, lx = Math.cos(a) * .09, lz = Math.sin(a) * .09, tx = -Math.sin(a) * w, tz = Math.cos(a) * w;
      for (const [X, Y, Z] of [[x - tx, 0, z - tz], [x + tx, 0, z + tz], [x + lx, h, z + lz]]) { p.push(X, Y, Z); no.push(0, 1, 0); const k = .28 + .9 * Y / .28; c.push(k, k, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      sansFace(s); s.uniforms.uT = U.t; s.uniforms.uV = U.vent; s.uniforms.uJ = U.jo;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uV; uniform vec3 uJ;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 w=instanceMatrix[3].xyz; float k=position.y*position.y*3.2*uV; transformed.x+=k*(.22+.20*sin(uT*1.6+w.x*.35+w.z*.21)+.08*sin(uT*4.1+w.x*2.)); transformed.z+=k*.13*sin(uT*1.9+w.z*.4); float l=length(w.xz-uJ.xz); transformed.y*=mix(.35,1.,smoothstep(.1,.55,l))*smoothstep(${(COTE / 2).toFixed(1)},${(COTE / 2 - 7).toFixed(1)},l); }`);
    };
    const MAX = 15000, im = new THREE.InstancedMesh(g, m, MAX), col = new THREE.Color(); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    hb = { x: new Float32Array(MAX), z: new Float32Array(MAX), r: new Float32Array(MAX), s: new Float32Array(MAX), X: new Float32Array(MAX).fill(1e9), Z: new Float32Array(MAX).fill(1e9), i: 0 };
    for (let i = 0; i < MAX; i++) { hb.x[i] = alea() * COTE; hb.z[i] = alea() * COTE; hb.r[i] = alea() * 6.283; hb.s[i] = .75 + alea() * 1.15; const k = alea(); col.setRGB(.12 + k * .15, .135 + k * .10, .045 + k * .035); im.setColorAt(i, col); }
    im.count = MAX; fx.herbeMax = MAX; im.frustumCulled = false; im.receiveShadow = true; scene.add(im); fx.herbe = im;
  }
  const ho = new THREE.Object3D();
  function semerHerbe(px, pz, tout) {
    const n = fx.herbeMax, q = tout ? n : 2500; let touche = false;
    for (let k = 0; k < q; k++) {
      const i = hb.i; hb.i = (hb.i + 1) % n; const X = hb.x[i] + COTE * Math.round((px - hb.x[i]) / COTE), Z = hb.z[i] + COTE * Math.round((pz - hb.z[i]) / COTE); if (X === hb.X[i] && Z === hb.Z[i]) continue; hb.X[i] = X; hb.Z[i] = Z;
      const h = sol(X, Z), te = sol(X, Z, G0.terre), ok = te < 105 && sol(X, Z, G0.dur) < 10 && h > -.35; let s = ok && !(Math.abs(X + 15) < 1.95 && Math.abs(Z + 50.5) < 1.35) ? hb.s[i] * (te > 40 ? .6 : 1) : 0;
      if (ok && h > 3) s *= 1.15; ho.position.set(X, h - .01, Z); ho.rotation.y = hb.r[i]; ho.scale.set(s, s * (.8 + .5 * ((hb.r[i] * 5) % 1)), s); ho.updateMatrix(); fx.herbe.setMatrixAt(i, ho.matrix); touche = true;
    }
    if (touche) fx.herbe.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- rivière, ciel, brume
  const COULEURS = { fond: { value: new THREE.Color(.30, .33, .35) }, zenith: { value: new THREE.Color(.16, .19, .22) }, eclair: { value: 0 }, dens: { value: .011 }, astre: { value: V3(0, 1, 0) }, ac: { value: new THREE.Color() } };
  const EAU = -.52;
  function riviere() {
    const g = new THREE.PlaneGeometry(420, 150, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: U.t, fond: COULEURS.fond, zen: COULEURS.zenith, dens: COULEURS.dens, tN: { value: tex.toile_n }, as: COULEURS.astre, ac: COULEURS.ac, lan: { value: V3(0, -99, 0) }, lanI: { value: 0 } },
      vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `uniform float uT,dens,lanI; uniform vec3 fond,zen,as,ac,lan; uniform sampler2D tN; varying vec3 w;
        void main(){ vec3 V=cameraPosition-w; float d=length(V); V/=d; vec2 p=w.xz; float pr=smoothstep(90.,8.,d);
          vec2 a=(texture2D(tN,p*.05+uT*vec2(.022,.003)).xy+texture2D(tN,p.yx*.09+uT*vec2(-.004,.017)).xy-1.)*(.25+.5*pr)+(texture2D(tN,p*.31+uT*.03).xy-.5)*.35*pr;
          vec3 n=normalize(vec3(a.x*.55,1.,a.y*.55)); float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.); vec3 r=reflect(-V,n);
          vec3 c=mix(vec3(.030,.034,.022)*(.3+fond*2.),mix(fond,zen,smoothstep(0.,.5,r.y))*.95,fr*.9); float bois=smoothstep(.16,.03,r.y); c*=1.-.55*bois*fr;
          c+=ac*pow(max(dot(r,normalize(as)),0.),220.)*1.3; vec3 L=lan-w; float dl=length(L); c+=vec3(1.,.55,.22)*lanI*pow(max(dot(r,L/dl),0.),40.)*exp(-dl*.12)*.8;
          float f=1.-exp(-dens*dens*d*d); gl_FragColor=vec4(mix(c,fond,f),1.); }` });
    const o = new THREE.Mesh(g, m); o.position.set(0, EAU, 125); scene.add(o); fx.eau = o;
  }
  function ciel() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uT: U.t, fond: COULEURS.fond, zen: COULEURS.zenith, ecl: COULEURS.eclair, tB: { value: tex.torchis }, as: COULEURS.astre, ac: COULEURS.ac, lune: { value: 0 }, nuages: { value: .5 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform float uT,ecl,lune,nuages; uniform vec3 fond,zen,as,ac; uniform sampler2D tB; varying vec3 d;
        float h3(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453); }
        void main(){ vec3 v=normalize(d); float h=max(v.y,0.); vec2 q=v.xz/(h+.16); float n=texture2D(tB,q*.055+uT*vec2(.0009,.0004)).r*.6+texture2D(tB,q*.13-uT*vec2(.0006,.0011)).r*.4; n=smoothstep(.62,.88,n)*nuages;
          vec3 c=mix(fond,zen,smoothstep(0.,.5,h)); vec3 L=normalize(as); float a=max(dot(v,L),0.);
          c+=ac*(pow(a,6.)*.10+pow(a,40.)*.18)*(1.-lune); c=mix(c,mix(fond*1.25,ac*.5+fond,pow(a,4.)*.6),n*smoothstep(.02,.25,h)*.8);
          vec3 g=floor(v*170.); float s=h3(g); vec3 f=fract(v*170.)-.5; float e=step(.9965,s)*smoothstep(.42,.05,length(f))*(.5+.5*sin(uT*(1.+s*3.)+s*900.)); c+=lune*e*vec3(.55,.62,.72)*smoothstep(.02,.3,h)*(1.-n*1.6)*fract(s*7919.);
          float di=smoothstep(.99955,.99972,a); vec3 lp=v-L*a; float mar=texture2D(tB,lp.xy*9.+.3).r; c+=lune*(di*vec3(1.15,1.12,1.0)*(.55+.6*mar)+vec3(.45,.55,.68)*(pow(a,900.)*.35+pow(a,60.)*.09+pow(a,7.)*.03))*(1.-n*.75);
          c+=ecl*vec3(.42,.5,.62)*(.35+n)*(.4+.6*smoothstep(0.,.3,h)); gl_FragColor=vec4(c,1.); }` });
    const o = new THREE.Mesh(new THREE.SphereGeometry(500, 40, 26), m); o.frustumCulled = false; o.renderOrder = -10; scene.add(o); fx.ciel = o; scene.fog = new THREE.FogExp2(0x000000, .011);
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; void main(){ vec3 v=normalize(d); float b=smoothstep(.90,.97,dot(v,normalize(vec3(.6,.5,.4)))); gl_FragColor=vec4(mix(vec3(.10,.09,.07),vec3(.42,.46,.5),smoothstep(-.2,.9,v.y))+b*vec3(.55,.5,.42),1.); }' })));
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(s, .02).texture; pm.dispose();
    // forêt lointaine : un rideau sombre tout autour
    const t = toileCanvas(1024, 128, (x, l, h) => { x.clearRect(0, 0, l, h); x.fillStyle = '#fff'; for (let i = 0; i < 420; i++) { const X = alea() * l, r = 9 + alea() * 24, y = h - 20 - alea() * 38; for (const d of [-l, 0, l]) { x.beginPath(); x.ellipse(X + d, y, r, r * (1 + alea() * .7), 0, 0, 7); x.fill(); } } x.fillRect(0, h - 34, l, 34); });
    t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); const gf = new THREE.CylinderGeometry(150, 150, 26, 64, 1, true), mf = new THREE.MeshBasicMaterial({ map: t, alphaTest: .4, side: THREE.BackSide, color: 0x0b0f0a }); mf.fog = true; const f = new THREE.Mesh(gf, mf); f.position.y = 9; f.frustumCulled = false; scene.add(f); fx.foret = f;
  }
  function lumieres() {
    lum.hemi = new THREE.HemisphereLight(0xffffff, 0x4a4438, 1); scene.add(lum.hemi);
    const d = lum.dir = new THREE.DirectionalLight(0xffffff, .4); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 150 }); d.shadow.bias = -.0006; d.shadow.normalBias = .045; d.shadow.autoUpdate = false; d.shadow.needsUpdate = true; scene.add(d, d.target);
    lum.lan = new THREE.PointLight(0xff9440, 0, 13, 1.75); lum.lan.castShadow = true;
    Object.assign(lum.lan.shadow, { bias: -.004, normalBias: .03, radius: 3 }); lum.lan.shadow.mapSize.set(512, 512); lum.lan.shadow.camera.near = .12; lum.lan.shadow.camera.far = 14; lum.lan.shadow.autoUpdate = false; scene.add(lum.lan);
    // trois lumières se partagent tous les feux : elles vont aux plus proches
    lum.feu = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff8a3a, 0, 8, 1.6); scene.add(l); return l; });
    lum.aux = new THREE.PointLight(0xffb060, 0, 9, 1.8); scene.add(lum.aux);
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
  function brume() {
    const t = toileCanvas(128, 128, x => { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = Math.random() * 30, g = x.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 34); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } });
    const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: .3, fog: false }); fx.brume = []; fx.brumeMat = m;
    for (let i = 0; i < 34; i++) { const s = new THREE.Sprite(m); s.scale.set(22, 5.5, 1); s.userData = { x: Math.random() * 150 - 75, z: i < 14 ? 34 + Math.random() * 30 : Math.random() * 110 - 60, v: .3 + Math.random() * .6 }; scene.add(s); fx.brume.push(s); }
    // lucioles : elles s'éteignent quand le mort approche
    const n = 130, p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random() * 55, x = Math.cos(a) * r, z = Math.sin(a) * r; p.set([x, sol(x, z) + .5 + Math.random() * 1.8, z], i * 3); k[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    const ml = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.t, a: { value: 0 }, e: { value: 1 } },
      vertexShader: 'uniform float uT,e; attribute float k; varying float v; void main(){ vec3 p=position+vec3(sin(uT*.5+k*40.),sin(uT*.7+k*70.)*.4,cos(uT*.43+k*55.))*1.3; v=pow(max(0.,sin(uT*(.9+k)+k*90.)),6.); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=e*clamp(46./max(.5,-m.z),1.5,14.); }',
      fragmentShader: 'uniform float a; varying float v; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.75,1.,.25)*v*a*pow(max(0.,1.-r),2.)*1.6,1.); }' });
    const o = new THREE.Points(g, ml); o.frustumCulled = false; scene.add(o); fx.lucioles = o;
  }

  // ---------------------------------------------------------------- icônes peintes, écrits, traces
  function saint(x, l, h, k, sombre) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b88a34'); g.addColorStop(1, '#7c5518'); x.fillStyle = g; x.fillRect(0, 0, l, h);
    const cx = l / 2, cy = h * .33, r = l * .16, ro = ['#6e1d16', '#22334a', '#4b2a14', '#2f3d22'][k % 4], ma = ['#1f2a3a', '#7a2417', '#28361f', '#5a3416'][k % 4];
    x.fillStyle = '#d9ad4a'; x.beginPath(); x.arc(cx, cy, r * 1.75, 0, 7); x.fill(); x.strokeStyle = '#5b3a10'; x.lineWidth = l * .012; x.stroke();
    x.fillStyle = ro; x.beginPath(); x.moveTo(cx - r * 2.3, h); x.quadraticCurveTo(cx - r * 2.2, cy + r * 1.7, cx - r * .5, cy + r * 1.05); x.lineTo(cx + r * .5, cy + r * 1.05); x.quadraticCurveTo(cx + r * 2.2, cy + r * 1.7, cx + r * 2.3, h); x.fill();
    x.fillStyle = ma; x.beginPath(); x.moveTo(cx - r * 2.35, h); x.quadraticCurveTo(cx - r * 2.3, cy + r * 1.8, cx - r * .4, cy + r * 1.1); x.lineTo(cx + r * .1, h * .8); x.lineTo(cx - r * .3, h); x.fill();
    x.fillStyle = k % 3 === 1 ? ma : '#3a2413'; x.beginPath(); x.ellipse(cx, cy - r * .1, r * 1.02, r * 1.22, 0, 0, 7); x.fill(); x.fillStyle = '#a8703c'; x.beginPath(); x.ellipse(cx, cy + r * .08, r * .70, r * .98, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(230,180,120,.5)'; x.beginPath(); x.ellipse(cx, cy - r * .28, r * .42, r * .3, 0, 0, 7); x.fill();
    if (k % 3 !== 1) { x.fillStyle = k % 2 ? '#8d8172' : '#3a2413'; x.beginPath(); x.moveTo(cx - r * .68, cy + r * .35); x.quadraticCurveTo(cx - r * .5, cy + r * 1.7, cx, cy + r * (1.7 + .3 * (k % 2))); x.quadraticCurveTo(cx + r * .5, cy + r * 1.7, cx + r * .68, cy + r * .35); x.quadraticCurveTo(cx, cy + r * .75, cx - r * .68, cy + r * .35); x.fill(); }
    x.strokeStyle = '#2a160a'; x.lineWidth = l * .009; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * r * .12, cy - r * .22); x.quadraticCurveTo(cx + s * r * .35, cy - r * .40, cx + s * r * .58, cy - r * .16); x.stroke(); x.fillStyle = '#efe0c0'; x.beginPath(); x.ellipse(cx + s * r * .33, cy - r * .02, r * .18, r * .085, 0, 0, 7); x.fill(); x.fillStyle = '#0d0603'; x.beginPath(); x.arc(cx + s * r * .33, cy - r * .02, r * .085, 0, 7); x.fill(); }
    x.beginPath(); x.moveTo(cx, cy - r * .2); x.lineTo(cx - r * .07, cy + r * .32); x.lineTo(cx + r * .06, cy + r * .34); x.stroke(); x.strokeStyle = '#7a2a1a'; x.beginPath(); x.moveTo(cx - r * .16, cy + r * .52); x.quadraticCurveTo(cx, cy + r * .48, cx + r * .16, cy + r * .52); x.stroke();
    x.fillStyle = '#a8703c'; x.beginPath(); x.ellipse(cx + r * .9, h * .70, r * .26, r * .42, -.5, 0, 7); x.fill(); x.fillStyle = '#e0d0a0'; x.fillRect(cx - r * 1.25, h * .70, r * .95, r * 1.15); x.strokeStyle = '#5b3a10'; x.strokeRect(cx - r * 1.25, h * .70, r * .95, r * 1.15); x.fillStyle = '#6e1d16'; x.fillRect(cx - r * .83, h * .70 + r * .2, r * .1, r * .75); x.fillRect(cx - r * 1.05, h * .70 + r * .42, r * .54, r * .1);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(20,10,4,${Math.random() * .10})`; x.beginPath(); x.arc(Math.random() * l, Math.random() * h, Math.random() * l * .05, 0, 7); x.fill(); } x.strokeStyle = 'rgba(20,8,2,.35)'; x.lineWidth = 1; for (let i = 0; i < 24; i++) { let X = Math.random() * l, Y = Math.random() * h; x.beginPath(); x.moveTo(X, Y); for (let j = 0; j < 5; j++) x.lineTo(X += (Math.random() - .5) * 30, Y += Math.random() * 26); x.stroke(); }
    const v = x.createRadialGradient(cx, cy, r, cx, h / 2, h * .75); v.addColorStop(0, 'rgba(10,4,0,0)'); v.addColorStop(1, `rgba(10,4,0,${sombre || .62})`); x.fillStyle = v; x.fillRect(0, 0, l, h); x.strokeStyle = '#3a1a0a'; x.lineWidth = l * .045; x.strokeRect(0, 0, l, h);
  }
  function panneau(t, l, h, p, n, dy = 0, o = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, roughness: o.r || .55, ...(o.m || {}) })); m.position.set(p[0] + n[0] * .012, p[1] + dy, p[2] + n[1] * .012); m.rotation.y = Math.atan2(n[0], n[1]); m.receiveShadow = true; (o.dans || scene).add(m); return m; }
  function ecrits() {
    const S = [0, 1, 2, 3].map(k => toileCanvas(256, 320, (x, l, h) => saint(x, l, h, k)));
    for (let k = 1; k < 5; k++) panneau(S[k - 1], PT['icone_' + k].l, PT['icone_' + k].h, PT['icone_' + k].p, PT['icone_' + k].n);
    for (let k = 1; k < 8; k++) panneau(S[(k * 3) % 4], .34, .42, PT['petite_' + k].p, PT['petite_' + k].n);
    fx.icones = {}; let i = 0; for (const n of ['logis', 'stana', 'kmet', 'forge', 'ruza', 'milos']) { const q = PT['icone_' + n]; panneau(S[i++ % 4], .28, .36, q.p, q.n); }
    // celle de Peter, posée sur le lutrin : le visage est gratté
    const ip = N.icone_peter, tp = toileCanvas(256, 320, (x, l, h) => { saint(x, l, h, 2); x.strokeStyle = 'rgba(214,180,120,.85)'; x.lineWidth = 3; for (let q = 0; q < 46; q++) { const a = Math.random() * 3.14, X = l / 2 + (Math.random() - .5) * 50, Y = h * .33 + (Math.random() - .5) * 60; x.beginPath(); x.moveTo(X - Math.cos(a) * 26, Y - Math.sin(a) * 26); x.lineTo(X + Math.cos(a) * 26, Y + Math.sin(a) * 26); x.stroke(); } });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(.27, .35), new THREE.MeshStandardMaterial({ map: tp, roughness: .55 })); pl.position.z = .019; ip.add(pl); ip.visible = true; ip.position.set(PT.lutrin.p[0], PT.lutrin.p[1] + .07, PT.lutrin.p[2]); ip.rotation.set(-1.12, Math.atan2(PT.lutrin.n[0], PT.lutrin.n[1]), 0, 'YXZ');
    // traces de pieds nus, réutilisées
    fx.traces = new THREE.Group(); scene.add(fx.traces);
    M.boue = new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: .35, transparent: true, opacity: .8, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false });
    N.trace.traverse(m => { if (m.isMesh) m.material = M.boue; });
    // taches de sang (réglage), dessinées une fois
    const ts = toileCanvas(256, 256, x => { x.clearRect(0, 0, 256, 256); x.fillStyle = '#fff'; const g = (X, Y, r) => { x.beginPath(); for (let q = 0; q <= 18; q++) { const a = q / 18 * 6.283, R = r * (.78 + .3 * alea()); x.lineTo(X + Math.cos(a) * R, Y + Math.sin(a) * R); } x.fill(); }; g(128, 128, 52); for (let q = 0; q < 34; q++) { const a = alea() * 6.283, d = 50 + alea() * 68; g(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2 + alea() * 9 * (1 - d / 130)); } });
    M.tache = new THREE.MeshStandardMaterial({ color: 0x2a0402, roughness: .25, transparent: true, alphaMap: ts, opacity: .92, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false }); fx.sang = new THREE.Group(); scene.add(fx.sang);
  }
  function tache(p, n, s = .5) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), M.tache); m.position.set(...p); m.lookAt(p[0] + n[0], p[1] + n[1], p[2] + n[2]); m.rotateZ(alea() * 6.283); m.receiveShadow = true; fx.sang.add(m); return m; }

  // ---------------------------------------------------------------- image finale
  let rt, rb1, rb2, sq, cq, mPost, mFlou, mClair;
  const post = { noir: { value: 1 }, peur: { value: 0 }, eau: { value: 0 }, lum: { value: 1 }, blanc: { value: 0 }, sat: { value: .82 }, halo: { value: .55 }, grain: { value: 1 } };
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
        k+=texture2D(b,q).rgb*halo; k*=lum*1.25; k=(k*(2.51*k+.03))/(k*(2.43*k+.59)+.14); float l=dot(k,vec3(.3,.59,.11));
        k=mix(vec3(l),k,max(0.,sat-peur*.35)); k=mix(k,k*vec3(.90,1.,1.05)+vec3(0.,.002,.005),.7*(1.-l)*min(1.,sat*2.)); k=mix(k,k*vec3(.35,.75,.72),eau);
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
    if (o.herbe !== undefined) fx.herbe.count = Math.round(fx.herbeMax * o.herbe);
    if (o.lisse !== undefined) { const s = o.lisse ? 4 : 0; if (rt.samples !== s) { rt.samples = s; rt.dispose(); } }
    if (o.ombres !== undefined) { const l = lum.lan, n = o.ombres || 512; l.castShadow = lum.dir.castShadow = o.ombres > 0; lum.dir.shadow.needsUpdate = lum.dir.castShadow; if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } }
  }
  function passe(m, cible) { sq.material = m; R.setRenderTarget(cible); R.render(sq, cq); }
  // les deux ombres se relaient : la lune une dizaine de fois par seconde, la lanterne le reste du temps, chacune avec les seuls objets utiles
  function ombrer() {
    const lune = lum.dir.castShadow && lum.dir.shadow.needsUpdate, lan = !lune && lum.lan.castShadow && lum.lan.intensity > .01; lum.lan.shadow.needsUpdate = lan;
    if (lune || lan) { const p = lune ? lum.dir.target.position : lum.lan.position, d = lune ? 40 : 14; for (const o of fx.ombreuses) o.m.castShadow = o.s.center.distanceTo(p) - o.s.radius < d; }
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

  // ---------------------------------------------------------------- ambiance (0 jour, 1 soir, 2 nuit, 3 aube)
  const HEURES = [
    { fond: [.60, .61, .56], zen: [.24, .36, .52], dens: .0052, hemi: .86, dir: 1.55, dc: [1, .90, .72], as: [-.55, .62, .50], ac: [1, .86, .62], lune: 0, brume: .05, nu: .8, foret: [.16, .20, .15], lu: 0 },
    { fond: [.52, .30, .18], zen: [.13, .15, .24], dens: .0085, hemi: .46, dir: .95, dc: [1, .56, .28], as: [-.86, .20, .30], ac: [1, .52, .22], lune: 0, brume: .10, nu: .9, foret: [.085, .062, .055], lu: .3 },
    { fond: [.0165, .0235, .0325], zen: [.0055, .0095, .0175], dens: .0125, hemi: .135, dir: .42, dc: [.58, .74, 1], as: [.52, .60, .42], ac: [.42, .55, .75], lune: 1, brume: .055, nu: .55, foret: [.0045, .0065, .008], lu: 1 },
    { fond: [.40, .36, .36], zen: [.20, .24, .33], dens: .0210, hemi: .62, dir: .38, dc: [1, .78, .62], as: [.80, .17, -.28], ac: [1, .66, .46], lune: 0, brume: .30, nu: .7, foret: [.20, .19, .20], lu: 0 },
  ];
  const A = { h: 0, dedans: 0, ecl: 0, lampe: 0 };
  const mel = (a, b, t) => a + (b - a) * t; let hAv = -9, omT = 0; const omP = V3(1e9, 0, 0), tmp = new THREE.Color();
  function heure(h) { A.h = h; }
  function ambiance(dt, p, dedans) {
    A.dedans = mel(A.dedans, dedans ? 1 : 0, 1 - Math.exp(-dt * 3));
    const i = Math.min(HEURES.length - 2, Math.floor(A.h)), t = A.h - i, a = HEURES[i], b = HEURES[i + 1], q = k => mel(a[k], b[k], t), q3 = k => a[k].map((v, j) => mel(v, b[k][j], t));
    const F = COULEURS.fond.value, Z = COULEURS.zenith.value; F.setRGB(...q3('fond')); Z.setRGB(...q3('zen')); COULEURS.ac.value.setRGB(...q3('ac'));
    let as = q3('as'); if (a.lune !== b.lune) as = t < .5 ? a.as : b.as; COULEURS.astre.value.set(...as).normalize();
    COULEURS.dens.value = scene.fog.density = q('dens'); scene.fog.color.copy(F).add(tmp.setRGB(.22, .26, .32).multiplyScalar(A.ecl)); COULEURS.eclair.value = A.ecl;
    const ext = 1 - A.dedans, bas = a.lune !== b.lune ? Math.abs(t * 2 - 1) : 1;
    lum.hemi.intensity = q('hemi') * mel(1, .34, A.dedans) + A.ecl * 1.1; lum.hemi.color.copy(Z).lerp(F, .5).multiplyScalar(1 / Math.max(.001, Math.max(F.r, F.g, F.b, Z.b))).lerp(tmp.setRGB(1, 1, 1), .55);
    lum.dir.intensity = q('dir') * bas + A.ecl * 1.5; lum.dir.color.setRGB(...q3('dc'));
    const S = COULEURS.astre.value;
    if ((omT -= dt) < 0 || Math.abs(A.h - hAv) > .02 || omP.distanceTo(p) > 5) {           // l'ombre du soleil ou de la lune suit le joueur, une dizaine de fois par seconde
      omT = .09; hAv = A.h; omP.copy(p); const g = 68 / lum.dir.shadow.mapSize.x * 8; lum.dir.target.position.set(Math.round(p.x / g) * g, p.y, Math.round(p.z / g) * g); lum.dir.position.copy(lum.dir.target.position).addScaledVector(S, 80); lum.dir.shadow.needsUpdate = lum.dir.castShadow;
    }
    const e = mel(q('hemi') * .55, .10 + q('hemi') * .12, A.dedans * .6) + A.ecl * .5 + .03; for (const n in M) if (M[n].isMeshStandardMaterial) M[n].envMapIntensity = e; fx.terrain.material.envMapIntensity = e * .6; fx.herbe.material.envMapIntensity = e;
    fx.ciel.material.uniforms.lune.value = q('lune'); fx.ciel.material.uniforms.nuages.value = q('nu'); fx.ciel.position.copy(cam.position); fx.foret.material.color.setRGB(...q3('foret'));
    fx.brumeMat.opacity = q('brume'); fx.brumeMat.color.copy(F).multiplyScalar(1.4); fx.lucioles.material.uniforms.a.value = q('lu') * A.vie; fx.lucioles.visible = q('lu') * A.vie > .02;
    fx.brume.forEach(s => { s.userData.x += dt * s.userData.v; if (s.userData.x > 76) s.userData.x = -76; s.position.set(s.userData.x, Math.max(sol(s.userData.x, s.userData.z), -.5) + 1.5, s.userData.z); s.visible = s.position.distanceTo(p) > 8; });
    semerHerbe(p.x, p.z, omP.distanceTo(p) > 20); partager(p, dt);
  }
  A.vie = 1;
  return { charger, sol, taille, qualite, rendre, ambiance, heure, feu, eteindre, feux, flamme, tache, panneau, saint, toileCanvas, semerHerbe, A, U, M, N, fx, lum, post, matiere, HEURES, EAU, get scene() { return scene; }, get G0() { return G0; }, get gens() { return GENS; } };
})();
