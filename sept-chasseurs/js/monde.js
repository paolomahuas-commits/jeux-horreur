// Le monde : chargement, matières, terrain, mer, ciel, pluie, faisceau, image finale.
'use strict';
const Monde = (() => {
  const tex = {}, M = {}, N = {};
  const U = { t: { value: 0 }, vent: { value: 1 }, mouille: { value: 0 } };
  let scene, cam, R, D, H, PT;
  const lum = {}, fx = {};
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // nom : [texture, couleur, rugosité, métal, options]
  const DEF = {
    platre: ['platre', 0xd2c8b0, .95, 0], platre_vert: ['platre', 0x4a5f54, .7, 0], mur_ext: ['chaux', 0xd9d7d0, .9, 0],
    bois: ['bois', 0xe6d3bb, .8, 0], bois_fonce: ['bois', 0x9a7a62, .62, 0], bois_peint: ['platre', 0x2c423a, .5, 0],
    pierre: ['pierre', 0xe8e4dc, .92, 0], dalles: ['dalles', 0xd8d4cc, .72, 0], beton: ['beton', 0xc9c6bd, .9, 0], roche: ['roche', 0xffffff, .88, 0],
    metal: ['metal', 0x34383a, .62, .35], rouille: ['rouille', 0xe0c4b0, .9, .1], laiton: [null, 0xb48a42, .3, 1], toit: ['dalles', 0x6d7078, .7, 0],
    toile: ['toile', 0x9c7a26, .45, 0], toile2: ['toile', 0x3b3827, .22, 0], drap: ['toile', 0x6d6662, 1, 0], drap2: ['toile', 0xc4bca8, .95, 0],
    algue: [null, 0x12170c, .3, 0], papier: [null, 0xcdbf98, .95, 0], noir: [null, 0x020203, .9, 0], encre: [null, 0x15121c, .9, 0], ardoise: [null, 0x15181a, .75, 0],
    craie: [null, 0xc9c9c2, 1, 0], faience: [null, 0xd6d5cc, .22, 0], corde: [null, 0x7d6a45, 1, 0], cuir: ['toile', 0x2a1f16, .5, 0], cuir2: ['toile', 0x57231a, .7, 0], cuir3: ['toile', 0x24362f, .7, 0],
    peau: [null, 0x93a09a, .3, 0], cire: [null, 0xd6c8a0, .6, 0], navire: [null, 0x16181a, .7, 0], navire2: [null, 0x77726a, .8, 0], carte: [null, 0x8f8160, 1, 0], panneau: ['bois', 0xffffff, .9, 0],
    geant: ['roche', 0x59605c, .3, 0], oeil: [null, 0xb9c4ba, .24, 0],
  };
  function matiere(n) {
    if (M[n]) return M[n];
    let m;
    if (n === 'verre') m = new THREE.MeshStandardMaterial({ color: 0x0a1013, roughness: .06, metalness: .2, transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide });
    else if (n === 'verre2') m = new THREE.MeshStandardMaterial({ color: 0xa9c4b8, roughness: .08, transparent: true, opacity: .26, depthWrite: false });
    else if (n === 'lentille') m = new THREE.MeshStandardMaterial({ color: 0xa8d0c2, roughness: .07, metalness: .1, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffe2b0, emissiveIntensity: 0 });
    else if (n === 'manchon') m = new THREE.MeshBasicMaterial({ color: 0x3a362e });
    else if (n === 'flamme') m = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.0, 1.0) });
    else if (n === 'silhouette') m = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color() }, f: { value: new THREE.Color() } },
      vertexShader: 'varying float h; void main(){ vec4 w=modelMatrix*vec4(position,1.); h=w.y; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform vec3 c,f; varying float h; void main(){ gl_FragColor=vec4(mix(f,c,smoothstep(-2.,16.,h)),1.); }' });
    else {
      const [t, c, r, k] = DEF[n] || [null, 0xff00ff, 1, 0];
      m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k });
      if (t) { m.map = tex[t]; m.normalMap = tex[t + '_n']; }
      if (n === 'bois_peint') m.normalMap = tex.bois_n;
      if (t) { const k = { toile: .3, metal: .5, platre: .8, bois: .7 }[t] || 1; m.normalScale.set(k, k); }
      if (n === 'oeil') { m.emissive = new THREE.Color(0x8fa69a); m.emissiveIntensity = .03; }
    }
    m.name = n;
    if (n !== 'silhouette' && n !== 'flamme' && n !== 'manchon') m.vertexColors = true;
    return M[n] = m;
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
    R = rendu; cam = camera;
    scene = new THREE.Scene();
    const part = { glb: 0, json: 0, tex: 0 }, dire = () => progres(part.glb * .7 + part.json * .08 + part.tex * .22);
    const noms = ['platre', 'bois', 'pierre', 'dalles', 'roche', 'herbe', 'terre', 'beton', 'metal', 'toile', 'chaux', 'rouille'].flatMap(n => [n, n + '_n']);
    let nt = 0;
    const TL = new THREE.TextureLoader();
    const [glb, js] = await Promise.all([
      octets('decor.json', 4.8e6, v => { part.glb = v; dire(); }).then(degonfler), octets('monde.json', .56e6, v => { part.json = v; dire(); }),
      ...noms.map(n => new Promise((ok, ko) => TL.load('tex/' + n + '.jpg', t => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4;
        if (!n.endsWith('_n')) t.encoding = THREE.sRGBEncoding;
        tex[n] = t; part.tex = ++nt / noms.length; dire(); ok();
      }, undefined, () => ko(new Error('texture ' + n))))),
    ]);
    D = JSON.parse(new TextDecoder().decode(js));
    PT = D.points;
    const g = await new Promise((ok, ko) => new THREE.GLTFLoader().parse(glb, '', ok, ko));
    for (const o of [...g.scene.children]) {
      N[o.name] = o;
      o.traverse(m => {
        if (!m.isMesh) return;
        m.material = matiere(m.material.name);
        const tr = m.material.transparent || /flamme|manchon|silhouette/.test(m.material.name);
        m.castShadow = !tr; m.receiveShadow = !tr;
      });
      scene.add(o);
    }
    for (const n of ['noye_1', 'noye_2', 'noye_3', 'geant_tete', 'geant_corps', 'geant_main', 'manteau', 'couverts', 'forme_1', 'forme_2', 'forme_3', 'manivelle', 'carnet', 'flamme', 'clef', 'manivelle_sol', 'rocher_1', 'rocher_2', 'rocher_3', 'ilot_1', 'ilot_2', 'ilot_3']) N[n].visible = false;
    grille(); terrain(); rochers(); herbes(); mer(); ciel(); lumieres(); pluie(); brume(); ilots(); faisceau(); ecrits(); image();
    return { scene, N, M, PT, D };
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
      const d = dur[k] / 255;
      p[k * 3] = x0 + i * pas; p[k * 3 + 1] = H[k] - .22 * d; p[k * 3 + 2] = z0 + j * pas;
      const hx = H[k + (i < nx - 1 ? 1 : 0)] - H[k - (i ? 1 : 0)], hz = H[k + (j < nz - 1 ? nx : 0)] - H[k - (j ? nx : 0)], l = Math.hypot(hx, 2 * pas, hz);
      no[k * 3] = -hx / l; no[k * 3 + 1] = 2 * pas / l; no[k * 3 + 2] = -hz / l;
      a[k * 2] = terre[k] / 255; a[k * 2 + 1] = d;
    }
    for (let j = 0, q = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; id[q++] = k; id[q++] = k + nx; id[q++] = k + 1; id[q++] = k + 1; id[q++] = k + nx; id[q++] = k + nx + 1; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(no, 3)); geo.setAttribute('aM', new THREE.BufferAttribute(a, 2)); geo.setIndex(new THREE.BufferAttribute(id, 1));
    const m = new THREE.MeshStandardMaterial({ roughness: .96 });
    m.onBeforeCompile = s => {
      for (const [k, t] of Object.entries({ tH: 'herbe', tHn: 'herbe_n', tT: 'terre', tTn: 'terre_n', tR: 'roche', tRn: 'roche_n' })) s.uniforms[k] = { value: tex[t] };
      s.uniforms.uMo = U.mouille;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aM; varying vec2 vM; varying vec3 vP, vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM; vP=position; vNw=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tH,tHn,tT,tTn,tR,tRn; uniform float uMo; varying vec2 vM; varying vec3 vP, vNw;')
        .replace('#include <map_fragment>', `
          vec3 wn=normalize(vNw); vec2 q=vP.xz;
          vec3 cH=texture2D(tH,q/2.3).rgb*mix(vec3(.75),vec3(1.25),texture2D(tH,q/17.).rgb*2.2), cT=texture2D(tT,q/1.9).rgb;
          float wx=abs(wn.x), wz=abs(wn.z), wy=wn.y*wn.y; float s3=wx+wz+wy+1e-4; wx/=s3; wz/=s3; wy/=s3;
          vec2 dv=(texture2D(tH,q/31.).rg-.2)*1.6; vec2 qx=vP.zy/6.3+dv, qz=vP.xy/6.3+dv, qy=q/6.3+dv;
          vec3 cR=texture2D(tR,qx).rgb*wx+texture2D(tR,qz).rgb*wz+texture2D(tR,qy).rgb*wy;
          cR*=.62+.9*texture2D(tR,qx*.23+qz*.19).g*2.; cR*=.85+.3*sin(vP.y*1.7+texture2D(tR,qy*.4).r*7.);
          float gr=dot(cH,vec3(.33));
          float kR=smoothstep(.86,.70,wn.y+(gr-.12)*.7); kR=max(kR,smoothstep(20.,14.,vP.y)); kR=max(kR,vM.y*.8);
          float kT=clamp(vM.x*1.25-(1.-dot(cT,vec3(.7)))*.25,0.,1.);
          vec3 col=mix(mix(cH,cT,kT),cR,kR);
          float bas=smoothstep(5.,-.5,vP.y); col=mix(col,col*vec3(.30,.34,.26),bas);
          diffuseColor.rgb=col*mix(1.12,.62,uMo*.8);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.42,max(uMo*.65,smoothstep(6.,0.,vP.y)*.9));')
        .replace('#include <normal_fragment_maps>', `
          vec2 a1=texture2D(tHn,q/2.3).xy*2.-1., a2=texture2D(tTn,q/1.9).xy*2.-1., r1=texture2D(tRn,qx).xy*2.-1., r2=texture2D(tRn,qz).xy*2.-1., r3=texture2D(tRn,qy).xy*2.-1.;
          vec2 ah=mix(a1*.9,a2,kT);
          vec3 dn=mix(vec3(ah.x,0.,ah.y),vec3(0.,r1.y,r1.x)*wx+vec3(r2.x,r2.y,0.)*wz+vec3(r3.x,0.,r3.y)*wy,kR);
          normal=normalize((viewMatrix*vec4(normalize(wn+dn*.95),0.)).xyz);`);
    };
    const t = new THREE.Mesh(geo, m);
    t.receiveShadow = true; t.frustumCulled = false; t.name = 'terrain';
    scene.add(t); fx.terrain = t;
  }
  function rochers() {
    const o = new THREE.Object3D();
    for (let k = 0; k < 3; k++) {
      const L = D.rochers.filter(r => r[0] === k), s = N['rocher_' + (k + 1)], im = new THREE.InstancedMesh(s.geometry, M.roche, L.length);
      L.forEach((r, i) => { o.position.set(r[1], r[2], r[3]); o.rotation.set(0, r[5], 0); o.scale.setScalar(r[4]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
    }
  }
  function herbes() {
    const br = 7, p = [], no = [], c = [];
    for (let b = 0; b < br; b++) {
      const a = b / br * 6.283 + .4, r = .05 + .06 * (b % 3), h = .17 + .11 * ((b * 7) % 5) / 5, w = .0052, x = Math.cos(a) * r, z = Math.sin(a) * r, lx = Math.cos(a) * .09, lz = Math.sin(a) * .09, tx = -Math.sin(a) * w, tz = Math.cos(a) * w;
      for (const [X, Y, Z] of [[x - tx, 0, z - tz], [x + tx, 0, z + tz], [x + lx, h, z + lz]]) { p.push(X, Y, Z); no.push(0, 1, 0); const k = .28 + .9 * Y / .28; c.push(k, k, k); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uT = U.t; s.uniforms.uV = U.vent;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uV;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 w=instanceMatrix[3].xyz; float k=position.y*position.y*9.*uV; transformed.x+=k*(.22+.20*sin(uT*2.3+w.x*.35+w.z*.21)+.08*sin(uT*6.1+w.x*2.)); transformed.z+=k*.13*sin(uT*1.9+w.z*.4); }`);
    };
    const MAX = 14000, im = new THREE.InstancedMesh(g, m, MAX), o = new THREE.Object3D(), col = new THREE.Color();
    let n = 0, s = 12345;
    const al = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let e = 0; e < 90000 && n < MAX; e++) {
      const x = -58 + al() * 116, z = -30 + al() * 90, h = sol(x, z);
      if (h < 23.5 || sol(x, z, G0.terre) > 40 || sol(x, z, G0.dur) > 10) continue;
      if (Math.abs(x) < 7.6 && z > -3.4 && z < 12) continue;
      if (Math.hypot(x - PT.chapelle.p[0], z - PT.chapelle.p[2]) < 2.6) continue;
      if (Math.abs(sol(x + .5, z) - h) > .3 || Math.abs(sol(x, z + .5) - h) > .3) continue;
      o.position.set(x, h - .01, z); o.rotation.y = al() * 6.283; o.scale.setScalar(.7 + al() * 1.1); o.updateMatrix(); im.setMatrixAt(n, o.matrix);
      const k = al(); col.setRGB(.13 + k * .13, .125 + k * .085, .05 + k * .035); im.setColorAt(n, col); n++;
    }
    im.count = fx.herbeMax = n; im.frustumCulled = false; im.receiveShadow = true; scene.add(im); fx.herbe = im;
  }

  // ---------------------------------------------------------------- mer, ciel, brume, pluie
  const COULEURS = { fond: { value: new THREE.Color(.30, .33, .35) }, zenith: { value: new THREE.Color(.16, .19, .22) }, eclair: { value: 0 }, dens: { value: .011 } };
  function mer() {
    const n = 170, g = new THREE.PlaneGeometry(2, 2, n, n), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = v => Math.sign(v) * (Math.abs(v) * 90 + Math.pow(Math.abs(v), 4) * 760); p.setXYZ(i, f(p.getX(i)), 0, f(p.getY(i))); }
    g.index.array.reverse();
    const h8 = new Uint8Array(H.length);
    for (let i = 0; i < H.length; i++) h8[i] = Math.max(0, Math.min(255, (H[i] + 8) * 16));
    const th = new THREE.DataTexture(h8, G0.nx, G0.nz, THREE.RedFormat, THREE.UnsignedByteType);
    th.magFilter = th.minFilter = THREE.LinearFilter; th.unpackAlignment = 1; th.needsUpdate = true;
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: U.t, fond: COULEURS.fond, zen: COULEURS.zenith, ecl: COULEURS.eclair, dens: COULEURS.dens, tH: { value: th }, tN: { value: tex.toile_n }, houle: { value: 1 }, crete: { value: new THREE.Vector3(-200, 0, 16) },
        lan: { value: V3(0, -99, 0) }, lanI: { value: 0 }, fais: { value: new THREE.Vector4(1, 0, 0, 0) }, bo: { value: new THREE.Vector4(G0.x0, G0.z0, (G0.nx - 1) * G0.pas, (G0.nz - 1) * G0.pas) } },
      vertexShader: `uniform float uT,houle; uniform vec3 crete; varying vec3 w; varying float ec;
        float hh(vec2 p){ float s=0.; s+=sin(p.x*.11+p.y*.05+uT*.9)*.55; s+=sin(p.x*.19-p.y*.14+uT*1.25)*.32; s+=sin(-p.x*.31+p.y*.36+uT*1.7)*.17; s+=sin(p.x*.62+p.y*.51+uT*2.6)*.08; return s*houle; }
        void main(){ w=(modelMatrix*vec4(position,1.)).xyz; float h=hh(w.xz); float c=exp(-pow((w.x-crete.x)/crete.z,2.))*smoothstep(110.,20.,abs(w.z-34.)); w.y+=h+crete.y*c; ec=smoothstep(.55,1.15,h/max(houle,.3))*.6+c*step(.5,crete.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform float uT,ecl,dens,lanI; uniform vec3 fond,zen,lan; uniform vec4 bo,fais; uniform sampler2D tH,tN; varying vec3 w; varying float ec;
        void main(){ vec3 V=cameraPosition-w; float d=length(V); V/=d;
          float pr=smoothstep(140.,12.,d); vec2 a=(texture2D(tN,w.xz*.030+uT*vec2(.010,.006)).xy+texture2D(tN,w.zx*.061-uT*vec2(.014,.010)).xy-1.)*(.35+.65*pr)+(texture2D(tN,w.xz*.19+uT*.03).xy-.5)*.7*pr;
          vec3 n=normalize(vec3(a.x*1.1,1.,a.y*1.1)); float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.);
          vec3 c=mix(vec3(.012,.026,.030)*(.4+fond*2.),mix(fond,zen,.35),fr*.85);
          vec2 u=(w.xz-bo.xy)/bo.zw; float prof=8.; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) prof=-(texture2D(tH,u).r*15.94-8.);
          float br=.5*(texture2D(tN,w.xz*.045+uT*.012).x+texture2D(tN,w.zx*.071-uT*.017).y)+.25*(texture2D(tN,w.xz*.23-uT*.02).x-.5)+.5; br=mix(br,1.,smoothstep(40.,160.,d)*.6);
          float ec2=smoothstep(3.2,0.,prof+sin(uT*.9+w.x*.2+w.z*.17)*.9)*smoothstep(.92,1.22,br+.14)+ec*smoothstep(.98,1.25,br)*smoothstep(260.,60.,d);
          c=mix(c,(fond*1.5+vec3(.02)),clamp(ec2,0.,1.)*.75);
          vec3 L=lan-w; float dl=length(L); c+=vec3(1.,.55,.22)*lanI*pow(max(dot(reflect(-V,n),L/dl),0.),40.)*exp(-dl*.12)*.8;
          vec2 r=normalize(w.xz); float k=pow(max(abs(dot(r,fais.xy)),0.),900.); c+=vec3(1.,.9,.7)*k*fais.w*.28*(.35+ec2)*smoothstep(700.,40.,length(w.xz));
          c+=ecl*vec3(.35,.42,.5)*(.25+fr); float f=1.-exp(-dens*dens*d*d); gl_FragColor=vec4(mix(c,fond+ecl*vec3(.22,.26,.32),f),1.); }`,
    });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); fx.mer = o;
  }
  function ciel() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uT: U.t, fond: COULEURS.fond, zen: COULEURS.zenith, ecl: COULEURS.eclair, tB: { value: tex.platre }, lune: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform float uT,ecl,lune; uniform vec3 fond,zen; uniform sampler2D tB; varying vec3 d;
        void main(){ vec3 v=normalize(d); float h=max(v.y,0.); vec2 q=v.xz/(h+.16); float n=texture2D(tB,q*.055+uT*vec2(.0016,.0006)).r*.6+texture2D(tB,q*.13-uT*vec2(.001,.0018)).r*.4;
          n=smoothstep(.52,.86,n); vec3 c=mix(fond,zen,smoothstep(0.,.42,h)); c*=mix(1.,.62+.75*n,smoothstep(.02,.25,h));
          vec3 L=normalize(vec3(-.62,.42,.30)); float a=max(dot(v,L),0.); c+=lune*vec3(.55,.63,.72)*(pow(a,900.)*1.2+pow(a,24.)*.10+pow(a,5.)*.018)*(1.-n*.85);
          c+=ecl*vec3(.42,.5,.62)*(.35+n)*(.4+.6*smoothstep(0.,.3,h)); gl_FragColor=vec4(c,1.); }`,
    });
    const o = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; scene.add(o); fx.ciel = o;
    scene.fog = new THREE.FogExp2(0x000000, .011);
    // reflets
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; void main(){ vec3 v=normalize(d); float b=smoothstep(.86,.93,v.x)+smoothstep(.93,.96,-v.z*.8+v.y*.5); gl_FragColor=vec4(mix(vec3(.05,.05,.05),vec3(.42,.46,.5),smoothstep(-.2,.9,v.y))+b*vec3(.55,.52,.47),1.); }' })));
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(s, .02).texture; pm.dispose();
  }
  function lumieres() {
    lum.hemi = new THREE.HemisphereLight(0xffffff, 0x4a4a40, 1); scene.add(lum.hemi);
    lum.dir = new THREE.DirectionalLight(0xffffff, .4); lum.dir.position.set(-60, 60, 30); scene.add(lum.dir);
    lum.lan = new THREE.PointLight(0xff9440, 0, 13, 1.75); lum.lan.castShadow = true;
    Object.assign(lum.lan.shadow, { bias: -.004, normalBias: .03, radius: 3 }); lum.lan.shadow.mapSize.set(512, 512); lum.lan.shadow.camera.near = .12; lum.lan.shadow.camera.far = 15; scene.add(lum.lan);
    lum.fen = [[-6.0, 29.9, 8.8], [-6.0, 29.9, 4.95], [6.0, 29.9, 8.8], [-3.7, 29.9, 10.0], [3.9, 29.9, 10.0]].map(p => { const l = new THREE.PointLight(0xbfd0dc, 0, 6.5, 1.5); l.position.set(...p); scene.add(l); return l; });
    lum.aux = new THREE.PointLight(0xffb060, 0, 9, 1.8); scene.add(lum.aux);
    lum.spot = new THREE.SpotLight(0xffeccb, 0, 260, .10, .7, .6); lum.spot.position.set(...PT.lampe.p); scene.add(lum.spot, lum.spot.target);
  }
  function pluie() {
    const n = 1500, p = new Float32Array(n * 6), k = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('b', new THREE.BufferAttribute(k, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.t, o: { value: V3(0, 0, 0) }, a: { value: 0 }, fond: COULEURS.fond, ecl: COULEURS.eclair },
      vertexShader: 'uniform float uT; uniform vec3 o; attribute float b; varying float v; void main(){ vec3 s=vec3(16.,12.,16.); vec3 q=position*s; q+=vec3(-3.4,-13.,1.)*uT*(1.+fract(position.x*7.)*.3); q=mod(q-o,s)-s*.5+o; q+=vec3(.10,.42,-.03)*b; v=b; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }',
      fragmentShader: 'uniform float a,ecl; uniform vec3 fond; varying float v; void main(){ gl_FragColor=vec4(fond*1.6+.05+ecl*.4,a*(.10+.16*v)); }' });
    const o = new THREE.LineSegments(g, m); o.frustumCulled = false; scene.add(o); fx.pluie = o;
    // embruns
    const q = 500, pp = new Float32Array(q * 3), s = new Float32Array(q); for (let i = 0; i < q; i++) { pp.set([Math.random(), Math.random(), Math.random()], i * 3); s[i] = Math.random(); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(pp, 3)); ge.setAttribute('s', new THREE.BufferAttribute(s, 1));
    const me = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 }, c: { value: V3(-66, 5, 35) }, fond: COULEURS.fond, tail: { value: 1 } },
      vertexShader: 'uniform float k; uniform vec3 c; attribute float s; varying float a; void main(){ float t=clamp(k*(1.15+s*.5),0.,1.6); vec3 p=c+vec3((position.x-.5)*9.+t*(4.+9.*s),(3.+13.*position.y)*t-9.*t*t,(position.z-.5)*17.); a=(1.-smoothstep(.5,1.5,t))*step(.001,k); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(130.+320.*s)/max(1.,-m.z); }',
      fragmentShader: 'uniform vec3 fond; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(fond*1.5+.10,a*.30*smoothstep(1.,.1,r)); }' });
    const e = new THREE.Points(ge, me); e.frustumCulled = false; e.visible = false; scene.add(e); fx.embruns = e;
  }
  function brume() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = Math.random() * 30, g = x.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 34); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
    const t = new THREE.CanvasTexture(c), m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: .3, fog: false });
    fx.brume = []; fx.brumeMat = m;
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(m); s.scale.set(26, 9, 1); s.userData = { x: Math.random() * 130 - 65, z: Math.random() * 90 - 32, v: .5 + Math.random() }; scene.add(s); fx.brume.push(s); }
  }
  // six îles au large ; la septième est la nôtre. Le huitième se dresse dans « huit ».
  function ilots() {
    const L = [[-300, 120, 58, 1, .3], [-352, 40, 46, 2, 1.2], [-330, -60, 66, 3, 2.1], [-270, 215, 40, 2, .8], [-395, -150, 52, 1, 2.6], [-205, 300, 44, 3, 4.0]];
    fx.ilots = L.map(([x, z, s, k, r]) => { const o = new THREE.Mesh(N['ilot_' + k].geometry, matiere('silhouette')); o.position.set(x, 1, z); o.scale.set(s, s * (.8 + (s % 7) * .05), s); o.rotation.y = r; o.frustumCulled = false; scene.add(o); return o; });
    const h = new THREE.Mesh(N.ilot_3.geometry, matiere('silhouette')); h.scale.set(34, 46, 26); h.rotation.y = 1; h.position.set(-255, -40, 34); h.visible = false; h.frustumCulled = false; scene.add(h); fx.huit = h;
    // géant : corps, tête, mains réunis
    const g = new THREE.Group(); N.geant_corps.visible = N.geant_tete.visible = true;
    const te = new THREE.Group(); te.add(N.geant_tete); N.geant_tete.scale.setScalar(1.35); N.geant_tete.rotation.y = Math.PI / 2; N.geant_tete.position.set(0, 0, 0);
    N.geant_corps.position.set(0, 0, 0); g.add(N.geant_corps); g.visible = te.visible = false; scene.add(g, te);
    const mains = [-1, 1].map(s => { const o = N.geant_main.clone(); o.visible = false; o.rotation.set(0, Math.PI / 2 + s * .16, 0); scene.add(o); return o; });
    Object.assign(fx, { geant: g, tete: te, mains });
    N.hesperus.position.set(150, 0, 52); N.hesperus.rotation.y = .5; N.hesperus.scale.setScalar(1);
    N.barque.position.set(PT.depart.p[0] + 6.5, .3, PT.depart.p[2] + 1); N.barque.rotation.y = .1;
  }
  function faisceau() {
    const g = new THREE.CylinderGeometry(9, .75, 150, 40, 1, true); g.translate(0, 75, 0); g.rotateZ(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, ici: { value: 0 }, uT: U.t },
      vertexShader: 'varying vec3 n,v; varying float l; void main(){ l=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform float a,ici; varying vec3 n,v; varying float l; void main(){ float g=abs(dot(normalize(n),normalize(v))),k=mix(pow(g,1.7)*pow(clamp(1.-l,0.,1.),1.5),.20*smoothstep(.08,1.,g),ici); gl_FragColor=vec4(vec3(1.,.90,.70)*a*k*.55,1.); }' });
    const f = new THREE.Group(); for (const r of [0, Math.PI]) { const o = new THREE.Mesh(g, m); o.rotation.y = r; o.frustumCulled = false; f.add(o); }
    f.position.set(...PT.lampe.p); f.visible = false; scene.add(f); fx.faisceau = f; fx.faisceauMat = m;
    N.optique.rotation.y = .6;
  }
  function toileCanvas(l, h, dessin) { const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d'), l, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
  function ecrits() {
    const pl = (t, l, h, p, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, roughness: .95 })); m.position.set(...p); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
    pl(toileCanvas(640, 440, (x, l, h) => {
      x.fillStyle = '#b9a97c'; x.fillRect(0, 0, l, h);
      for (let i = 0; i < 240; i++) { x.fillStyle = `rgba(70,50,20,${Math.random() * .06})`; x.beginPath(); x.arc(Math.random() * l, Math.random() * h, Math.random() * 60, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(40,40,60,.35)'; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(i * l / 9, 14); x.lineTo(i * l / 9, h - 14); x.stroke(); if (i < 7) { x.beginPath(); x.moveTo(14, i * h / 7); x.lineTo(l - 14, i * h / 7); x.stroke(); } }
      x.strokeRect(12, 12, l - 24, h - 24); x.font = 'italic 27px Georgia,serif'; x.fillStyle = '#2b2620'; x.fillText('The Flannan Isles', 34, 56); x.font = 'italic 17px Georgia,serif'; x.fillText('or Seven Hunters', 36, 80);
      const I = [[470, 190, 34, 'Eilean Mòr'], [520, 250, 20, ''], [250, 170, 22, ''], [210, 220, 17, ''], [260, 290, 25, ''], [330, 340, 14, ''], [160, 330, 18, '']];
      I.forEach(([a, b, r, n], k) => { x.beginPath(); for (let i = 0; i <= 14; i++) { const t = i / 14 * 6.283, q = r * (.75 + .35 * Math.sin(i * 2.3 + k)); x.lineTo(a + q * Math.cos(t), b + q * .7 * Math.sin(t)); } x.fillStyle = 'rgba(80,70,40,.45)'; x.fill(); x.strokeStyle = '#2b2620'; x.stroke(); x.fillStyle = '#2b2620'; if (n) x.fillText(n, a - 38, b - 34); });
      x.strokeStyle = x.fillStyle = '#7a1c14'; x.lineWidth = 2.5; x.beginPath(); x.arc(372, 238, 23, 0, 7); x.stroke(); x.font = 'italic 25px Georgia,serif'; x.fillText('8 ?', 402, 232); x.lineWidth = 1.6; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(95, 408); x.quadraticCurveTo(230, 390, 352, 252); x.stroke();
    }), 1.24, .84, [PT.carte.p[0], PT.carte.p[1] + .02, 6.985 + .0095], 0);
    const s = toileCanvas(420, 104, (x, l, h) => { x.fillStyle = '#5c4c37'; x.fillRect(0, 0, l, h); for (let i = 0; i < 50; i++) { x.fillStyle = `rgba(20,12,4,${Math.random() * .2})`; x.fillRect(0, Math.random() * h, l, 1 + Math.random() * 2); } x.fillStyle = '#d9cfb4'; x.font = 'bold 44px Georgia,serif'; x.textAlign = 'center'; x.fillText('Clapham Junction', l / 2, 66); });
    const p = PT.panneau.p; pl(s, 1.03, .25, [p[0], p[1], p[2] + .021], Math.PI); pl(s, 1.03, .25, [p[0], p[1], p[2] + .058], 0);
    // traces de pas mouillées
    const tr = toileCanvas(64, 128, (x) => { x.clearRect(0, 0, 64, 128); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(32, 42, 17, 32, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(32, 104, 13, 18, 0, 0, 7); x.fill(); });
    const mt = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: .06, metalness: .2, transparent: true, opacity: .75, alphaMap: tr, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    fx.traces = new THREE.Group();
    for (let i = 0; i < 26; i++) { const o = new THREE.Mesh(new THREE.PlaneGeometry(.13, .3), mt); o.rotation.set(-Math.PI / 2, 0, (Math.random() - .5) * .25); o.position.set((i % 2 ? .13 : -.13) + Math.sin(i) * .1, D.plancher + .006, 10.3 - i * .29); o.receiveShadow = true; fx.traces.add(o); }
    fx.traces.visible = false; scene.add(fx.traces);
    // flammes des bougies de la chapelle
    fx.bougies = new THREE.Group(); const q = PT.autel.p, gf = N.flamme.geometry;
    for (const [dx, h] of [[-.42, .10], [-.33, .055], [.36, .13], [.45, .07]]) { const o = new THREE.Mesh(gf, M.flamme); o.position.set(q[0] + dx, q[1] - .04 + h - .09, q[2] + .02); fx.bougies.add(o); }
    fx.bougies.visible = false; scene.add(fx.bougies);
  }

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
    if (o.ombres !== undefined) { const l = lum.lan, n = o.ombres || 512; l.castShadow = o.ombres > 0; if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } }
  }
  function passe(m, cible) { sq.material = m; R.setRenderTarget(cible); R.render(sq, cq); }
  function rendre() {
    R.setRenderTarget(rt); R.render(scene, cam);
    const w = rb1.width, h = rb1.height;
    if (post.halo.value > 0) {
    mClair.uniforms.t.value = rt.texture; mClair.uniforms.p.value.set(.25 / w, .25 / h); passe(mClair, rb1);
    for (let i = 0; i < 2; i++) { mFlou.uniforms.t.value = rb1.texture; mFlou.uniforms.p.value.set((1 + i) / w, 0); passe(mFlou, rb2); mFlou.uniforms.t.value = rb2.texture; mFlou.uniforms.p.value.set(0, (1 + i) / h); passe(mFlou, rb1); }
    }
    mPost.uniforms.t.value = rt.texture; mPost.uniforms.b.value = rb1.texture; passe(mPost, null);
  }

  // ---------------------------------------------------------------- ambiance (0 jour, 1 nuit, 2 aube)
  const HEURES = [
    { fond: [.36, .40, .42], zen: [.20, .235, .265], dens: .0125, hemi: 1.05, dir: .35, dc: 0xdfe8ee, lune: 0, brume: .32, sil: .80 },
    { fond: [.0135, .0185, .0235], zen: [.006, .009, .0125], dens: .021, hemi: .062, dir: .085, dc: 0x8fb0cc, lune: .30, brume: .035, sil: .30 },
    { fond: [.54, .41, .31], zen: [.23, .26, .33], dens: .0065, hemi: .95, dir: .75, dc: 0xffd9b0, lune: 0, brume: .16, sil: .55 },
  ];
  const A = { h: 0, dedans: 0, ecl: 0 };
  const mel = (a, b, t) => a + (b - a) * t;
  function heure(h) { A.h = h; }
  function ambiance(dt, p, dedans) {
    A.dedans = mel(A.dedans, dedans ? 1 : 0, 1 - Math.exp(-dt * 3));
    const i = Math.min(1, Math.floor(A.h)), t = A.h - i, a = HEURES[i], b = HEURES[i + 1], q = k => mel(a[k], b[k], t);
    const F = COULEURS.fond.value, Z = COULEURS.zenith.value;
    F.setRGB(...a.fond.map((v, k) => mel(v, b.fond[k], t))); Z.setRGB(...a.zen.map((v, k) => mel(v, b.zen[k], t)));
    COULEURS.dens.value = q('dens'); scene.fog.density = q('dens'); scene.fog.color.copy(F).add(new THREE.Color(.22, .26, .32).multiplyScalar(A.ecl));
    COULEURS.eclair.value = A.ecl;
    const ext = 1 - A.dedans;
    lum.hemi.intensity = q('hemi') * mel(1, .20, A.dedans) + A.ecl * 1.1 * mel(1, .12, A.dedans);
    lum.dir.intensity = (q('dir') + A.ecl * 1.5) * ext; lum.dir.color.set(t < .5 ? a.dc : b.dc);
    const nuit = 1 - Math.abs(A.h - 1); // 1 en pleine nuit
    for (const l of lum.fen) { l.intensity = mel(.95, .13, Math.max(0, nuit)) + A.ecl * 2.2; l.color.setHex(nuit > .5 ? 0x9fc0dc : 0xc9d8e2); }
    scene.environment && Object.values(M).forEach(m => { if (m.isMeshStandardMaterial) m.envMapIntensity = mel(q('hemi') * .55, .16, A.dedans * .5) + A.ecl * .5 + .05; });
    fx.ciel.material.uniforms.lune.value = q('lune'); fx.ciel.position.copy(cam.position);
    fx.brumeMat.opacity = q('brume') + A.ecl * .1; fx.brumeMat.color.copy(F).multiplyScalar(1.35);
    const S = M.silhouette.uniforms; S.f.value.copy(F).add(new THREE.Color(.22, .26, .32).multiplyScalar(A.ecl)); S.c.value.copy(S.f.value).multiplyScalar(q('sil'));
    if (A.ecl > .01) S.c.value.multiplyScalar(.45);
    fx.brume.forEach(s => { s.userData.x += dt * 2.2 * s.userData.v; if (s.userData.x > 66) s.userData.x = -66; s.position.set(s.userData.x, sol(s.userData.x, s.userData.z) + 2.6, s.userData.z); s.visible = s.position.y > 20 && s.position.distanceTo(p) > 9; });
    fx.pluie.material.uniforms.o.value.copy(cam.position); fx.pluie.visible = !dedans && fx.pluie.material.uniforms.a.value > .02;
    fx.mer.position.set(Math.round(cam.position.x / 4) * 4, 0, Math.round(cam.position.z / 4) * 4);
  }
  return { charger, sol, taille, qualite, rendre, ambiance, heure, A, U, M, N, fx, lum, post, matiere, get scene() { return scene; }, get G0() { return G0; } };
})();
