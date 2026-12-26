// Le déroulé : qui est où, ce que l'on peut faire, et ce qui arrive à chaque étape. Attention : ce fichier dévoile l'histoire.
'use strict';
const HISTOIRE = (() => {
  const { J, etat, PORTES, PLANS, V, REG, attendre, dans, dire, objectif, conseil, lireDoc, agir, passage, porte } = JEU, E = Mort.E, PI = Math.PI;
  let N, M, PT, fx, lum, post, instant = '{}', B = [], marches = [], lampes = [];
  const G = {}, S = {}, F = () => etat.f, TX = TXT.d, OB = TXT.obj, DI = TXT.dit, dif = (a, b, c) => [a, b, c][REG.difficulte], $ = id => document.getElementById(id);
  const loin = (x, z) => Math.hypot(J.p.x - x, J.p.z - z), sol = (x, z) => Chemins.solDe(x, z);
  const suivi = fn => new Promise(ok => B.push({ f: fn, ok }));            // une fonction à chaque image ; dès qu'elle rend autre chose que rien, c'est fini
  const NOMS = { B: 'basile', F: 'fulgence', C: 'casimir', T: 'theophile', D: 'desire', E: 'emilien', A: 'ambroise', Z: 'zephir', P: 'placide', H: 'achille', G: 'gaspard', L: 'leonce', O: 'octave' };
  const TROIS = ['G', 'L', 'O'], presents = () => TROIS.filter(x => x !== F().faux);
  // les voix sans corps : l'imitateur, et l'autre
  const voix = () => { const o = { p: V(0, 0, 0), tete: q => q.copy(o.p) }; return o; }, VX = voix(), VQ = voix();
  const qui = () => { const o = { X: VX, '?': VQ }; for (const k in NOMS) o[k] = G[NOMS[k]]; return o; };
  // « @10 » et « @11 » : les deux hommes présents parmi les trois
  const parler = (L, o) => { const [a, b] = presents(); return JEU.parler(L.map(x => x === '@10' ? TXT.dix[a] : x === '@11' ? TXT.onze[b] : x), qui(), o); };
  const devant = (d, h = 1.6) => { const a = JEU.avant(); return V(J.p.x + a.x * d, J.p.y + h, J.p.z + a.z * d); };

  // ------------------------------------------------------------ préparer : les hommes, les objets, les actions
  function preparer() {
    ({ N, M, PT, fx, lum, post } = JEU.monde);
    for (const k in NOMS) { const e = G[NOMS[k]] = Gens.creer(NOMS[k]); if (k === 'A') continue; const c = N.barrette.clone(), q = (k === 'E' ? .84 : .91) * (.985 + .03 * Math.random()); c.visible = true; c.scale.setScalar(q); c.position.set(0, .128 * e.H / 1.75, .006); c.rotation.set(-.10 + .10 * Math.random(), 0, .08 * (Math.random() - .5)); const ct = [0x120d0a, 0x0d0b0a, 0x17100b, 0x0a0909][k.charCodeAt(0) % 4]; c.traverse(o => { o.castShadow = true; if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(ct); o.material.roughness = .62; } }); e.os.tete.add(c); e.chapeau = c; }
    G.basile.voutee = .10; G.placide.voutee = .16;
    S.corde = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .64, 5), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 })); S.corde.visible = false; JEU.monde.scene.add(S.corde);
    const pose = (k, o) => { S[k] = o; o.visible = false; JEU.monde.scene.add(o); return o; };
    pose('lampeT', lampion()); pose('gourde', N.gourde.clone()); pose('carnet', N.carnet.clone()); pose('sac', N.sac_avoine.clone()); pose('bidon', N.bidon.clone()); pose('veste', N.veste.clone()); pose('jeton', N.jeton.clone()); pose('pelle', N.pelle.clone()); pose('pic', N.pic.clone());
    for (let i = 0; i < 6; i++) for (const n of ['planche_', 'bloc_']) { const o = N[n + i]; o.userData.p0 = o.position.clone(); o.userData.r0 = o.rotation.clone(); }
    teteCheval(N.cheval); N.cheval.userData.p0 = N.cheval.position.clone(); N.cheval.userData.r0 = N.cheval.rotation.y;
    Chemins.obstacle('blocs', PT.blocs.box, true); Chemins.obstacle('barrage', PT.barrage.box, true); actions();
  }
  // le cheval : yeux, naseaux sombres, jambes salies, licol de cuir
  function teteCheval(c) {
    c.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position, n = p.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), b = .5 + .5 * Math.sin(x * 23 + 3 * Math.sin(y * 9 + z * 5)) * Math.sin(z * 17 + 2 * Math.sin(y * 13)), nez = Math.exp(-((y - 1.36) ** 2 + (z - 1.52) ** 2) / .010), bas = Math.max(0, 1 - y / .55), oe = Math.exp(-((y - 1.655) ** 2 + (z - 1.135) ** 2) / .0016); const k = (.42 + .58 * b * b) * (1 - .8 * nez) * (1 - .8 * bas) * (1 - .8 * oe); C[i * 3] = k; C[i * 3 + 1] = k * (.985 - .05 * nez); C[i * 3 + 2] = k * (.96 - .06 * nez); } o.geometry.setAttribute('color', new THREE.BufferAttribute(C, 3)); });
    const oeil = new THREE.MeshStandardMaterial({ color: 0x020101, roughness: .08 }), noir = new THREE.MeshStandardMaterial({ color: 0x020101, roughness: .9 }), cuir = new THREE.MeshStandardMaterial({ color: 0x0a0604, roughness: .6 }), add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); c.add(o); return o; };
    const axe = V(0, -.32, .43).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), axe);
    for (const s of [-1, 1]) { add(new THREE.SphereGeometry(.023, 14, 10), oeil, s * .083, 1.655, 1.135).scale.set(.7, 1, 1.25); add(new THREE.SphereGeometry(.014, 10, 8), noir, s * .046, 1.372, 1.522).scale.set(.8, 1.2, .7); const a = V(s * .086, 1.52, 1.27), b = V(s * .094, 1.74, 1.02), m = add(new THREE.CylinderGeometry(.006, .006, a.distanceTo(b), 6), cuir, 0, 0, 0); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); }
    for (const [y, z, r] of [[1.50, 1.285, .103], [1.70, 1.03, .132]]) { const o = add(new THREE.TorusGeometry(r, .007, 6, 24), cuir, 0, y, z); o.quaternion.copy(q); o.scale.x = .82; }
  }
  // une lampe de mineur allumée, à poser, à pendre ou à donner
  function lampion() { const o = N.lanterne.clone(); o.visible = true; const f = N.flamme.clone(); f.visible = true; f.position.set(0, .08, 0); f.rotation.set(0, 0, 0); f.scale.set(1, 1, 1); f.name = 'flamme'; o.add(f); return o; }
  function lampe(id, x, y, z, i = 1.5, o = {}) { let l = lampes.find(q => q.id === id); if (!l) { l = { id, o: lampion() }; lampes.push(l); JEU.monde.scene.add(l.o); } l.o.visible = true; l.o.position.set(x, y, z); l.i = i; l.e = o.e; Monde.feu('l_' + id, [x, y + .10, z], i, { c: 0xffb571, r: o.r || 10, vif: .6 }); return l; }
  function souffler(id) { const i = lampes.findIndex(q => q.id === id); if (i < 0) return; JEU.monde.scene.remove(lampes[i].o); lampes.splice(i, 1); Monde.eteindre('l_' + id); }
  const allumer = on => { for (const l of lampes) { l.o.getObjectByName('flamme').visible = on; const f = Monde.feux.find(q => q.id === 'l_' + l.id); if (f) f.i = on ? l.i : 0; } };
  const tete = n => () => G[n].visible ? G[n].tete(V(0, 0, 0)) : null;
  const TUYAUX = { tuyau_carr: 1, tuyau_est: 1 };
  function actions() {
    const A = (id, p, si, f, o) => agir(id, p, si, f, o), k = (...L) => L.includes(etat.etape);
    for (const c in NOMS) { const n = NOMS[c]; A('g_' + n, tete(n), () => sujet(c) ? 'Parler à ' + TXT.noms[c] : null, async () => { const [L, f] = sujet(c); if (L) await parler(L); f && f(); }, { r: 2.5, ang: .34 }); }
    A('lampe', () => S.sol ? V(PT.lampe.p[0], PT.lampe.p[1] + .12, PT.lampe.p[2]) : null, () => 'Prendre la lampe', () => { S.sol = false; souffler('sol'); J.lanterne = true; J.allumee = false; JEU.lanterneSur(true, true); Son.jouer('objet', { v: .5, t: .7 }); dire(DI.lampe); objectif(OB.sortir); dans(5, () => conseil('lanterne')); }, { r: 2.6, ang: .6 });
    for (const n in TUYAUX) A(n, () => V(PT[n].p[0], PT[n].p[1] + 1.25, PT[n].p[2]), () => S.tuyau && S.tuyau.n === n && !S.tuyau.fini ? 'Frapper un coup' : null, () => { const q = S.tuyau; q.k++; q.t = JEU.t; Son.jouer('tuyau', { v: .9, p: [PT[n].p[0], PT[n].p[1] + 1.25, PT[n].p[2]], r: .7, dist: 3 }); JEU.trembler(.06); Mort.entendre(PT[n].p[0], PT[n].p[2], 9); }, { r: 2.6, ang: .8 });
    A('dormir', () => S.lit ? V(-10.4, sol(-10.4, 2.0) + .25, 2.0) : null, () => 'Vous allonger', () => { const f = S.lit; S.lit = null; dire(DI.dort); f(); }, { r: 2.6, ang: .7 });
    A('eau', () => S.source ? V(1.6, PT.eau.y + .1, 30.9) : null, () => 'Remplir la gourde', () => { const f = S.source; S.source = null; f(); }, { r: 3.2, ang: .8 });
    A('carnet', () => S.carnet.visible ? S.carnet.position : null, () => 'Lire le carnet', () => { if (k(5)) lireDoc('carnet2', () => { F().lu = 1; }); else { const [a, b] = presents().map(x => TXT.noms[x]); lireDoc('carnet', null, TXT.docs.carnet.corps.map(x => x.replace('{un}', a).replace('{deux}', b))); } }, { r: 2.4, ang: .34 });
    A('avoine', () => S.sac.visible ? V(S.sac.position.x, S.sac.position.y + .25, S.sac.position.z) : null, () => 'Prendre l’avoine', () => { F().avoine_prise = 1; S.sac.visible = false; Son.jouer('drap', { v: .6 }); dire(DI.avoine); avancee(); }, { r: 2.4, ang: .5 });
    A('bidon', () => S.bidon.visible ? V(S.bidon.position.x, S.bidon.position.y + .2, S.bidon.position.z) : null, () => 'Prendre le bidon', () => { F().bidon_pris = 1; S.bidon.visible = false; Son.jouer('objet', { v: .5, t: .5 }); dire(DI.bidon); avancee(); }, { r: 2.4, ang: .5 });
    A('cheval', () => N.cheval.visible ? V(N.cheval.position.x, N.cheval.position.y + 1.35, N.cheval.position.z) : null, () => k(3) && !F().blanc ? 'Approcher le cheval' : null, blanc, { r: 3.0, ang: .7 });
    A('corps', () => G.achille2 && G.achille2.visible ? V(G.achille2.p.x, G.achille2.p.y + .2, G.achille2.p.z) : null, () => k(4) && !F().jeton ? 'Regarder sous la veste' : null, () => { lireDoc('corps', () => { F().jeton = 1; JEU.hudObjets(); dire(DI.jeton); JEU.peur(.9); fausse(); }); }, { r: 2.8, ang: .8 });
    A('blocs', () => k(4) && !F().libre ? V(-31.9, -2.75, 30.8) : null, () => S.parle ? 'Dégager les blocs (maintenir)' : null, () => { }, { r: 2.8, ang: .9, tenir: true });
    A('planches', () => k(6) && !F().ouvert ? V(PT.barrage.p[0], PT.barrage.p[1] + .1, PT.barrage.p[2]) : null, () => S.arrache ? 'Arracher la planche (maintenir)' : null, () => { }, { r: 2.9, ang: .9, tenir: true });
    A('echelle', () => V(PT.puits.echelle[0], PT.puits.echelle[1] + .3, PT.puits.echelle[2]), () => S.monter ? 'Monter' : null, () => { const f = S.monter; S.monter = null; f(); }, { r: 3.0, ang: .8 });
  }

  // ------------------------------------------------------------ décor de chaque étape
  function place(n, x, z, vers, pose = 'debout', y) { const e = G[n]; e.poser([x, y === undefined ? sol(x, z) : y, z], typeof vers === 'number' ? vers : Math.atan2(vers[0] - x, vers[1] - z)); e.pose = pose; e.regard = null; e.parle = 0; e.ampl = undefined; e.vit = 0; e.fige = false; e.visible = true; e.animer(.1, true); return e; }
  const met = (o, x, y, z, r = 0) => { o.visible = true; o.position.set(x, y, z); o.rotation.set(0, r, 0); return o; };
  const SIEGES = { F: 0, C: 1, T: 2, D: 3, Z: 4, H: 5, G: 6, L: 7, O: 8, E: 9 };
  function vide() {
    for (const k in G) { G[k].visible = false; G[k].geste = 1; G[k].mince = false; } for (const k in S) if (S[k] && S[k].isObject3D) S[k].visible = false; else S[k] = null;
    [...lampes].forEach(l => souffler(l.id)); [...Monde.feux].forEach(q => Monde.eteindre(q.id)); marches = []; B = []; fx.sang.clear(); JEU.courantAir = 0; etat.tension = 0; Monde.A.jour = 1;
    for (let i = 0; i < 6; i++) for (const n of ['planche_', 'bloc_']) { const o = N[n + i]; o.visible = true; o.position.copy(o.userData.p0); o.rotation.copy(o.userData.r0); }
    N.cheval.visible = true; N.cheval.position.copy(N.cheval.userData.p0); N.cheval.rotation.y = N.cheval.userData.r0; Chemins.OBS.blocs.on = Chemins.OBS.barrage.on = true; E.interdites.clear(); E.interdites.add('porte_refuge');
  }
  function refuge(sans = '') {
    lampe('r1', -9.0, 1.86, -1.9, 1.55, { r: 11 }); S.corde.visible = true; S.corde.position.set(-9.0, 2.46, -1.9); lampe('r2', -6.1, sol(-6.1, .3) + .01, .3, .95, { r: 8 });
    for (const c in SIEGES) { if (sans.includes(c)) continue; const p = PT.places[SIEGES[c]], e = place(NOMS[c], p[0], p[1], p[2], 'contre'); e.t = Math.random() * 30; }
    place('basile', -9.7, -2.3, 0); const l = PT.lit.p; place('ambroise', l[0], l[2], PI / 2, 'allonge', sol(l[0], l[2]) + .10); place('placide', -5.3, 2.35, PI, 'genoux'); const t = PT.places[2]; met(S.carnet, t[0] + .55, sol(t[0] + .55, t[1] + .5) + .02, t[1] + .5, .6);
  }
  function decor(k) {
    vide(); const f = F(), fx3 = f.faux || ''; etat.cachettes = k >= 2 && k !== 5; etat.pierres = k >= 2 && k !== 5; etat.barrer = k === 6;
    if (k > 0) { J.lanterne = true; J.allumee = k !== 5; }
    if (k >= 1 && k <= 4) refuge(fx3 + (k === 4 || (k === 3 && f.pt === 'b') ? 'E' : '')); if (k === 5) refuge();
    if (k >= 1 && k <= 6) PORTES.porte_refuge.barree = true;
    const n = { 0: 0, 1: 1, 2: 4, 3: 9, 4: 11, 5: 19, 6: 20 }[k] || 0; Monde.craie([n < 5 ? 'Fosse. 10 mars.' : 'Jour ?', k === 5 ? 'Quatorze.' : k ? 'Treize.' : ''], n);
    if (k === 3) { if (!f.avoine_prise) met(S.sac, ...PT.sac.p, .4); if (!f.bidon_pris) met(S.bidon, ...PT.bidon.p, 1); }
    if (f.cheval_libre) N.cheval.visible = false;
    if (k === 6) { PORTES.porte_refuge.barree = false; }
    // les mains noires : de plus en plus nombreuses
    const Mn = [[-10.25, 1.35, 7.32, 0, -1], [-7.0, 1.2, 7.32, 0, -1]]; if (k >= 3) for (const m of Mn) Monde.main([m[0], m[1], m[2]], [m[3], 0, m[4]], .22, Math.random() - .5);
  }

  // ------------------------------------------------------------ passer d'une étape à l'autre
  let rates = 0;                                       // reprises de suite au même endroit : il devient un peu moins rapide
  function aller(k, garde) {
    rates = garde ? rates + 1 : 0; JEU.remise(); E.frein = douceur(); etat.etape = k; if (!F().faux) F().faux = TROIS[Math.random() * 3 | 0]; decor(k); if (!garde) { instant = JSON.stringify(F()); JEU.sauver(); } JEU.retour(() => { etat.f = JSON.parse(instant); aller(k, true); }); JEU.hudObjets(); ETAPES[k](F(), false);
  }
  function enchainer(k) { etat.etape = k; delete F().pt; instant = JSON.stringify(F()); JEU.sauver(); JEU.retour(() => { etat.f = JSON.parse(instant); aller(k, true); }); JEU.hudObjets(); ETAPES[k](F(), true); }
  const douceur = () => 1 - .06 * Math.min(4, Math.max(0, rates - 1));
  const point = n => { F().pt = n; instant = JSON.stringify(F()); JEU.sauver(); };
  const suite = k => { delete F().pt; return JEU.chapitre(k, () => aller(k)); };

  // ------------------------------------------------------------ conversations
  function sujet(c) {
    const f = F(), k = etat.etape;
    if (k === 1 && f.pt === 'a') {
      if (c === 'B') return !f.t_B ? [TX.basile1, () => { f.t_B = 1; avancee(); }] : compteAmis(f) >= 4 ? [null, compter1] : null;
      const t = { F: TX.fulgence1, T: TX.theophile1, A: TX.ambroise1, D: TX.desire1, C: TX.casimir1 }[c]; return t && !f['t_' + c] ? [t, () => { f['t_' + c] = 1; avancee(); }] : null;
    }
    if (k === 5 && S.enquete) {
      if (TROIS.includes(c)) return [null, () => eprouver(c)]; if (c === 'B') return f.q_B ? [null, juger] : [TX.basile5, () => { f.q_B = 1; }];
      if (c === 'E') return [TX.emilien5, () => { if (f.jeton) lumiereMoi(); }];
      const t = { C: TX.casimir5, T: TX.theophile5, D: TX.desire5, A: TX.ambroise5, F: TX.fulgence5, P: TX.placide5, Z: TX.zephir5, H: TX.achille5 }[c]; return t ? [t] : null;
    }
    return null;
  }
  const compteAmis = f => ['F', 'T', 'A', 'D', 'C'].filter(c => f['t_' + c]).length;
  function avancee() {
    const f = F(), k = etat.etape; JEU.hudObjets();
    if (k === 1) objectif(f.t_B && compteAmis(f) >= 4 ? OB.compter : OB.parler);
    if (k === 3) { const L = [[f.avoine_prise, OB.avoine], [f.bidon_pris, OB.bidon], [f.blanc, OB.cheval]].filter(q => !q[0]).map(q => '· ' + q[1]); if (f.avoine_prise && f.bidon_pris) entree(); else objectif(['Aux écuries', ...L].join('\n')); }
  }

  // ------------------------------------------------------------ petits gestes
  // frapper sur le tuyau : on compte les coups, puis on laisse un silence
  function tuyau(n, but) { return new Promise(ok => { S.tuyau = { n, k: 0, t: 0, but, ok }; conseil('coups', { encore: true, d: 9 }); }); }
  const coups = (n, p, o = {}) => { for (let i = 0; i < n; i++) dans(i * (o.pas || .8), () => Son.jouer('tuyau', { v: o.v || .6, t: o.t || .8, p, r: .9, dist: o.dist || 5, roll: .8 })); return attendre(n * (o.pas || .8) + .5); };
  function noirTotal(on) { if (on) { allumer(false); S.lan = J.allumee; JEU.lanterneSur(false, true); J.lanterne = false; Monde.A.noir = .006; Son.jouer('allumette', { v: .2, t: 2 }); } else { allumer(true); J.lanterne = true; if (S.lan) JEU.lanterneSur(true, true); Monde.A.noir = .05; Son.jouer('allumette', { v: .6 }); } }
  function marcher(e, pts, v = 1.3, o = {}) { marches = marches.filter(m => m.e !== e); return new Promise(ok => { const R = []; let x = e.p.x, z = e.p.z; for (const q of pts) { const r = Chemins.route(x, z, q[0], q[1]) || [[x, z], q]; R.push(...r.slice(1)); [x, z] = q; } marches.push({ e, R, i: 0, v, ok, o }); }); }
  function avancerGens(dt) {
    for (const m of [...marches]) {
      const e = m.e; if (m.o.attend && Math.hypot(e.p.x - J.p.x, e.p.z - J.p.z) > m.o.attend) { e.pose = 'debout'; e.vers(J.p.x, J.p.z); continue; }
      let r = m.v * dt; e.pose = m.v > 2.6 ? 'court' : 'marche'; e.vit = m.v; e.pasT = (e.pasT || 0) + r; if (e.pasT > .78) { e.pasT = 0; if (e.p.distanceTo(J.p) < 18) Son.jouer((JEU.dansEau(e.p.x, e.p.z) ? 'pas_eau' : 'pas_gravier') + (Math.random() * 3 | 0), { v: .3, p: [e.p.x, e.p.y + .1, e.p.z], r: .3 }); }
      while (r > 0 && m.i < m.R.length) { const x = m.R[m.i][0] - e.p.x, z = m.R[m.i][1] - e.p.z, l = Math.hypot(x, z); if (l < .1) { m.i++; continue; } const p = Math.min(l, r); e.p.x += x / l * p; e.p.z += z / l * p; r -= p; e.cap = Math.atan2(x, z); }
      e.p.y += (sol(e.p.x, e.p.z) - e.p.y) * Math.min(1, dt * 12); if (m.i >= m.R.length) { marches.splice(marches.indexOf(m), 1); e.pose = 'debout'; m.ok(); }
    }
  }
  // quelqu'un qui marche derrière vous et se baisse quand l'autre approche
  function accompagner(e) {
    let rt = 0, av = null, i = 0; return dt => {
      const d = Math.hypot(e.p.x - J.p.x, e.p.z - J.p.z), peur = E.actif && E.etat !== 'absent' && Math.hypot(E.p.x - e.p.x, E.p.z - e.p.z) < 6 && d < 6 && !J.bouge;
      if (peur) { e.pose = 'genoux'; av = null; } else if (d > 1.7) { if ((rt -= dt) < 0 || !av) { rt = .5; av = Chemins.route(e.p.x, e.p.z, J.p.x, J.p.z); i = 1; } const v = d > 5 ? 4.6 : J.acc ? 1.4 : J.court ? 4.3 : 2.5; e.pose = v > 2.6 ? 'court' : 'marche'; e.vit = v; let r = v * dt; while (av && r > 0 && i < av.length) { const x = av[i][0] - e.p.x, z = av[i][1] - e.p.z, l = Math.hypot(x, z); if (l < .12) { i++; continue; } const p = Math.min(l, r); e.p.x += x / l * p; e.p.z += z / l * p; r -= p; e.cap = Math.atan2(x, z); } } else { e.pose = J.acc ? 'genoux' : 'debout'; av = null; }
      if (d > 16) { const a = JEU.avant(); e.p.set(J.p.x - a.x * 1.5, J.p.y, J.p.z - a.z * 1.5); av = null; } e.p.y += (sol(e.p.x, e.p.z) - e.p.y) * Math.min(1, dt * 12);
    };
  }
  async function blanc() {
    const f = F(); if (f.blanc) return; f.blanc = 1; J.fige = true; Son.jouer('ebroue', { v: .9, p: [N.cheval.position.x, 1.4, N.cheval.position.z], r: .3 }); dire(DI.cheval); await attendre(4.6);
    const i = await JEU.choisir(['Le détacher.', 'Le laisser à l’abri.']); J.fige = false; if (i) { dire(DI.reste); return avancee(); }
    f.cheval_libre = 1; dire(DI.detache); Son.jouer('ebroue', { v: 1, t: 1.15, p: [N.cheval.position.x, 1.4, N.cheval.position.z] }); const R = Chemins.route(N.cheval.position.x, N.cheval.position.z, 8, -14) || []; let q = 1, T = 0, pa = 0; Chemins.OBS.cheval = null; delete Chemins.OBS.cheval;
    suivi(dt => { T += dt; if (T < .8) return; const o = N.cheval; let r = 2.9 * dt; pa += r; if (pa > .7) { pa = 0; Son.jouer('sabot', { v: .8, p: [o.position.x, .1, o.position.z], r: .5, dist: 3 }); } while (r > 0 && q < R.length) { const x = R[q][0] - o.position.x, z = R[q][1] - o.position.z, l = Math.hypot(x, z); if (l < .15) { q++; continue; } const p = Math.min(l, r); o.position.x += x / l * p; o.position.z += z / l * p; r -= p; o.rotation.y += JEU.ecart(Math.atan2(x, z), o.rotation.y) * Math.min(1, dt * 4); } o.position.y = sol(o.position.x, o.position.z) + .03 * Math.abs(Math.sin(T * 9)); if (q >= R.length || T > 20) { o.visible = false; return 1; } }); avancee();
  }

  // ------------------------------------------------------------ règles des portes : au refuge, on frappe et l'on vous ouvre
  const dedansDe = d => (J.p.x - d.c[0]) * d.ded[0] + (J.p.z - d.c[2]) * d.ded[1] > 0;
  function porteDit(n, d) {
    const k = etat.etape, ici = dedansDe(d);
    if (n === 'porte_refuge') { if (k === 0) return S.frappe && !d.but ? 'Frapper' : null; if (ici) return S.sortie && !d.but ? 'Sortir' : null; return !d.but && k < 6 ? 'Frapper' : null; }
    if (n === 'porte_haut' && k === 6) return ici && d.but ? 'Fermer et barrer' : ici && !d.but ? null : undefined;
  }
  function porteFait(n, d) {
    if (n !== 'porte_refuge') return false; const k = etat.etape, ici = dedansDe(d);
    if (ici) { porte(n, true, { doux: true }); suivi(() => !dedansDe(d) && loin(d.c[0], d.c[2]) > 1.5 && loin(d.c[0], d.c[2]) < 20 ? 1 : undefined).then(() => { porte(n, false, { lui: 1 }); d.barrera = true; }); return true; }
    Son.jouer('coup', { v: .6, t: 1.3, p: d.c }); dans(.35, () => Son.jouer('coup', { v: .6, t: 1.3, p: d.c })); dans(.7, () => Son.jouer('coup', { v: .6, t: 1.3, p: d.c })); Mort.entendre(d.c[0], d.c[2], 7);
    if (k > 0 && E.actif && E.etat !== 'absent' && (E.etat === 'traque' || E.d < 9)) { dire(DI.suivi, { vite: true }); return true; }
    dans(1.3, () => { if (S.frappe) { const f = S.frappe; S.frappe = null; f(); } porte(n, true, { lui: 1 }); suivi(() => J.zone === 'refuge' && J.p.z < 6.0 ? 1 : undefined).then(() => { porte(n, false, { lui: 1 }); d.barrera = true; if (S.rentre) { const f = S.rentre; S.rentre = null; Mort.partir(); f(); } }); }); return true;
  }
  const verrou = () => false, poser = () => { }, porteFermee = (n, b) => { if (n === 'porte_haut' && etat.etape === 6 && S.haut) { const f = S.haut; S.haut = null; f(); } };
  function lanterne() { if (JEU.lampeMorte && J.allumee) JEU.lanterneSur(false, true); }
  const HAUT = [[-28, 14], [-20, 12.7], [-14, 12.2], [-3, 12.4], [6, 12.3], [15, 11.2], [27, 9.8], [36, 9], [43, 7.5], [24.3, 5], [10, -13.4], [4, -15.2], [-9, -16.8], [-20, -14.5], [-30.8, -3.5], [-29.2, 6]];
  const BAS = [[10.3, 17.3], [9, 24], [4.6, 28.7], [-2.5, 32.1], [-11.5, 33.7], [-20, 33.5], [-27, 32.2]], ECU = [[20, -10], [32, -9.5], [24.4, -8]];
  const rondes = () => etat.ronde || HAUT;

  // ============================================================ les étapes
  const ETAPES = [reveil, refuge1, silence, ecuries, deuxVoix, compte, remontee];

  // 0. Le réveil : une lueur, le gaz, un enfant qui pleure
  async function reveil(f) {
    JEU.placer(PT.depart.p[0], PT.depart.p[2], JEU.capVersDe(PT.depart.p[0], PT.depart.p[2], PT.lampe.p[0], PT.lampe.p[2]), -.05); S.sol = true; { const l = PT.lampe.p; lampe('sol', l[0], sol(l[0], l[2]), l[2], 1.2, { r: 9 }); } post.eau.value = 1; J.acc = false;
    const e = place('emilien', PT.louis0.p[0], PT.louis0.p[2], [-25, 13.5], 'genoux'); objectif(OB.lampe); await attendre(1.5); dire(DI.reveil); await suivi(() => J.lanterne ? 1 : undefined); await attendre(7);
    let tp = 0; const pl = suivi(dt => { if ((tp -= dt) < 0 && !JEU.parole) { tp = 11; const L = TX.pleure; dire(L[S.pl ? 1 : 0], { e, dist: 7 }); S.pl = !S.pl; objectif(OB.voix); } return loin(e.p.x, e.p.z) < 3.4 && Chemins.voit([J.p.x, 1.4, J.p.z], [e.p.x, 1, e.p.z]) ? 1 : undefined; }); await pl;
    JEU.effacer(); e.pose = 'effroi'; e.vers(J.p.x, J.p.z); await parler(TX.emilien1.slice(0, 2)); e.pose = 'debout'; await parler(TX.emilien1.slice(2));
    // quelqu'un, au loin, sans lampe
    const oe = [J.p.x, 1.5, J.p.z], om = [[-19.5, 12.7], [-21, 12.9], [-22.5, 13.1], [-24, 13.4], [-25.5, 13.6]].find(q => Chemins.voit(oe, [q[0], 1.6, q[1]])) || [-25.5, 13.6], od = Math.hypot(om[0] - J.p.x, om[1] - J.p.z), ox = (om[0] - J.p.x) / od, oz = (om[1] - J.p.z) / od, cote = [1, -1].map(s => [J.p.x - s * oz * 1.0 + ox * .35, J.p.z + s * ox * 1.0 + oz * .35]).sort((p, q) => Chemins.mur(...q) - Chemins.mur(...p))[0];
    marcher(e, [cote], 2.2).then(() => { e.pose = 'effroi'; e.vers(...om); }); Mort.apparaitre(om[0], om[1], 'scene', Math.atan2(-ox, -oz)); E.muet = true; J.invisible = true; E.scene = () => { Mort.etre.pose = 'mort_debout'; Mort.etre.regard = J.tete; }; JEU.voir(JEU.capVers(...om), .02, 2.4, 6); await attendre(1.7); dire(DI.ombre); JEU.peur(.6); Son.jouer('gronde', { v: .5, t: .6 }); await attendre(2.4); Mort.etre.regard = null; await Mort.mener([[-12, 12.2], [-2, 12.4]], 2.4); e.pose = 'debout'; Mort.partir(); E.muet = false; J.invisible = false;
    lampe('e', e.p.x, e.p.y + .7, e.p.z, 1.1, { e, r: 8 }); objectif(OB.suivre); await marcher(e, [[-19, 12.7], [-9.2, 12.0], [-8.75, 8.7]], 1.9, { attend: 8 }); e.vers(J.p.x, J.p.z); await suivi(() => loin(e.p.x, e.p.z) < 3.2 ? 1 : undefined); await parler(TX.emilien2); e.mince = true;
    refuge(f.faux + 'E'); PORTES.porte_refuge.barree = true; e.poser([-7.55, sol(-7.55, 9.3), 9.3], PI); S.frappe = () => { dire(TX.arrivee[0], { e: G.basile }); dans(.9, () => dire(TX.arrivee[1], { e })); };
    S.rentre = async () => { souffler('e'); const p = PT.places[9]; place('emilien', -7.4, 4.6, [-9.7, -2.3]); await parler(TX.arrivee.slice(2), { sansVue: true }); marcher(e, [[p[0], p[1]]], 1.4).then(() => { e.poser([p[0], sol(p[0], p[1]), p[1]], p[2]); e.pose = 'contre'; }); enchainer(1); };
    await suivi(() => J.zone === 'refuge' ? 1 : undefined); e.visible = false;
  }

  // 1. Le refuge : faire connaissance, se compter, frapper trois coups
  function refuge1(f, s) {
    if (!s) JEU.placer(PT.camp.p[0], PT.camp.p[2], 0); S.sortie = false; if (f.pt === 'b') return tuyau1(f); point('a'); avancee();
  }
  async function compter1() {
    const f = F(); J.fige = true; objectif(''); JEU.voir(JEU.capVers(-9.7, -2.3), 0, 2, 1); await parler(TX.compte.slice(0, 1), { fige: true }); await attendre(.4); noirTotal(true); await attendre(1.6); await parler(TX.compte.slice(1, -1), { sansVue: true, serre: true, fige: true }); await attendre(.9); noirTotal(false); await attendre(.7); Monde.craie(['Fosse. 10 mars.', 'Treize.'], 1); await parler([...TX.compte.slice(-1), ...TX.tuyau1]); point('b'); tuyau1(f);
  }
  async function tuyau1(f) {
    S.sortie = true; objectif(OB.tuyau); const q = tuyau('tuyau_carr', 3); await q; await attendre(1.6); dire(DI.attend); await attendre(5.5); await coups(3, [-10.9, 14, 9], { v: .75, t: .62, pas: .95 }); dire(DI.repond); await attendre(3); objectif('Rentrer au refuge');
    S.rentre = () => { objectif(OB.dormir); met(S.veste, -10.4, sol(-10.4, 2.0) + .01, 2.0, .5); S.lit = () => suite(2); };
  }

  // 2. Le silence : on répond d'en bas, puis l'eau
  async function silence(f) {
    if (f.pt === 'b') return versEau(f); if (f.pt === 'c') return remonterEau(f);
    JEU.placer(PT.camp.p[0], PT.camp.p[2], 0); S.sortie = false; await attendre(2); await parler(TX.silence); J.fige = true; await attendre(.8); await coups(3, [9, -4, 11], { v: .8, t: .5, pas: 1.05 }); J.fige = false; await parler(TX.silence2); JEU.hudObjets(); S.sortie = true; objectif(OB.repondre);
    await tuyau('tuyau_est', 3); await attendre(2.2); await coups(4, [9, -2.6, 11], { v: 1, t: .5, pas: .95, dist: 4 }); JEU.peur(.7); dire([...DI.repond_bas, ...DI.bas4]); await attendre(6.5); point('b'); versEau(f);
  }
  function versEau(f) {
    if (f.pt === 'b' && loin(PT.tuyau_est.p[0], PT.tuyau_est.p[2]) > 9) JEU.placer(PT.tuyau_est.p[0], 11.9, PI); S.sortie = true; objectif(OB.eau + '\n' + OB.eau2); dans(3, () => conseil('accroupi')); passage(() => J.p.y < -2.2, () => { Son.jouer('gronde', { v: .7, t: .7 }); etat.tension = .5; });
    S.source = async () => {
      J.fige = true; J.acc = true; JEU.voir(JEU.capVers(-2, 32), -.55, 2, 3.5); Son.jouer('pas_eau1', { v: .5, t: .7 }); await attendre(1.4); Son.jouer('goutte', { v: .8, t: .6 }); await attendre(1.2); f.gourde_pleine = 1; JEU.hudObjets(); dire([DI.gourde, ...DI.gourde_bas]); await attendre(4.4); for (let i = 0; i < 3; i++) { Son.jouer('pas_eau' + i, { v: .9, p: [-9 + i * .8, -3.4, 33.4], r: .5, dist: 4 }); await attendre(.8); } dire(DI.pas, { vite: true }); J.fige = false; J.acc = false; point('c'); remonterEau(f, true);
    };
  }
  async function remonterEau(f, s) {
    f.gourde_pleine = 1; JEU.hudObjets(); if (!s) JEU.placer(1.8, 30.3, JEU.capVersDe(1.8, 30.3, 8, 25.6)); S.sortie = true; etat.tension = .7; etat.ronde = BAS; if (s) { Mort.apparaitre(-11.5, 33.7, 'patrouille', PI / 2); E.but = [2, 30]; Mort.etat('enquete'); } else { Mort.apparaitre(-24, 32.8, 'patrouille', PI / 2); E.ronde = [[-27, 32.2], [-11.5, 33.7], [-2.5, 32.1]]; J.invisible = true; dans(4, () => { J.invisible = false; }); dans(22, () => { E.ronde = null; }); } objectif(OB.rentrer); conseil('noir', { d: 9 }); dans(11, () => conseil('pierre', { d: 9 }));
    passage(() => J.p.y > -.6, () => { etat.ronde = HAUT; }); S.rentre = async () => {
      etat.tension = 0; await parler(TX.eau.slice(0, 1)); f.gourde_pleine = 0; f.eau = 1; JEU.hudObjets(); await parler(TX.eau.slice(1)); J.fige = true; objectif(''); noirTotal(true); await attendre(1.8); await parler(TX.compte2.slice(0, -1), { sansVue: true, serre: true, fige: true }); await attendre(1.9);
      const a = JEU.avant(); VQ.p.set(J.p.x - a.x * .8, J.p.y + 1.5, J.p.z - a.z * .8); await parler(TX.compte2.slice(-1), { sansVue: true, fige: true }); JEU.peur(1); Son.jouer('choc', { v: .4, t: .6 }); await attendre(1.4); await parler(TX.apres.slice(0, 3), { sansVue: true, fige: true }); noirTotal(false); JEU.trembler(.5); for (const m of [[-12.4, 1.3, -3.4, 0, 1]]) Monde.main(m.slice(0, 3), [m[3], 0, m[4]], .24, .2); await attendre(.8); J.fige = false; await parler(TX.apres.slice(3)); await attendre(.6); suite(3);
    };
  }

  // 3. Les écuries : l'avoine, l'huile, le cheval, et quelqu'un à la porte
  async function ecuries(f) {
    if (f.pt === 'b') { JEU.placer(24.4, -9, PI); f.avoine_prise = f.bidon_pris = 1; S.sac.visible = S.bidon.visible = false; JEU.hudObjets(); porte('porte_ecurie', false, { muet: true }); return entree(true); }
    delete f.avoine_prise; delete f.bidon_pris; JEU.hudObjets(); if (!f.blanc) f.blanc = 0; met(S.sac, ...PT.sac.p, .4); met(S.bidon, ...PT.bidon.p, 1);
    JEU.placer(PT.camp.p[0], PT.camp.p[2], 0); S.sortie = false; await attendre(1.6); await parler(TX.faim); S.sortie = true; objectif(OB.ecurie);
    passage(() => J.p.x > 9 && J.p.z > 8, async () => { VX.p.copy(devant(-7)); dire(TX.voixmoi[0], { e: VX }); etat.tension = .6; await attendre(9); VX.p.copy(devant(-3.5)); dire(TX.voixmoi[1], { e: VX }); JEU.peur(.6); await attendre(5.5); dire(DI.vrai); });
    passage(() => J.zone === 'ecurie', () => { avancee(); etat.tension = .2; }); etat.ronde = HAUT.filter(q => q[0] < 0); passage(() => J.p.x > 0, () => Mort.apparaitre(-28, 13, 'patrouille', PI / 2));
  }
  async function entree(s) {
    if (S.entre) return; S.entre = true; const f = F(); objectif(''); Mort.partir(); if (!s) await attendre(2.6); point('b'); etat.muet = false; etat.tension = 1; etat.ronde = ECU; Mort.apparaitre(24.3, 7.5, 'scene', PI); E.scene = () => { }; const p = PORTES.porte_ecurie; if (p.but) porte('porte_ecurie', false, { lui: 1 }); for (let i = 0; i < 3; i++) { Son.jouer('coup', { v: .8, p: p.c, r: .6, dist: 5 }); await attendre(.85); }
    dire(DI.entre[0], { vite: true }); objectif(OB.cacher); conseil('noir'); if (!f.cheval_libre) dans(2, () => { Son.jouer('ebroue', { v: 1, t: 1.2, p: PT.cheval.p }); dire(DI.cheval_peur); }); await attendre(dif(9, 7, 5.5)); dire(DI.entre[1], { vite: true }); await Mort.mener([[24.4, .5], [24.4, -6.5]], dif(1.0, 1.2, 1.35));
    E.scene = null; E.fait = null; E.T = 0; Mort.etat('fouille'); let T = 0; VX.p.set(E.p.x, 1.6, E.p.z); if (Math.random() < .8) dans(3.5, () => { VX.p.set(E.p.x, 1.6, E.p.z); dire(TX.voixmoi[0], { e: VX }); });
    await suivi(dt => { T += dt; return T > dif(24, 30, 36) && E.etat !== 'traque' && E.etat !== 'porte' ? 1 : undefined; }); etat.ronde = [[10, -13.4], [4, -15.2]]; E.ronde = [[4, -15.2], [-9, -16.8]]; E.points = []; E.fait = null; Mort.etat('patrouille'); E.route = null; E.pauseT = 0;
    await suivi(() => E.p.x < 12 && E.etat === 'patrouille' ? 1 : undefined); E.ronde = null; etat.ronde = HAUT.filter(q => q[1] < 0); dire(DI.parti); etat.tension = .4; objectif(OB.rentrer2); G.emilien.visible = false;
    S.rentre = async () => { etat.tension = 0; f.avoine_prise = f.bidon_pris = 0; f.nourri = 1; JEU.hudObjets(); await parler(TX.avoine); await attendre(.5); enchainer(4); };
  }

  // 4. Deux voix : deux coups en bas, trois coups à l'ouest
  async function deuxVoix(f, s) {
    G.emilien.visible = false; if (!G.achille2) { const e = G.achille2 = Gens.creer('achille'); e.chapeau = null; e.fige = true; } { const p = PT.gaz_doc.p, e = place('achille2', p[0], p[2], 1.2, 'ventre'); e.fige = true; met(S.veste, p[0] + .1, sol(p[0], p[2]) + .20, p[2], .4); }
    if (f.pt === 'c') { JEU.placer(-29.6, 31.4, -PI / 2); return ramener(f); }
    if (!s) JEU.placer(PT.camp.p[0], PT.camp.p[2], 0);
    if (f.pt !== 'b') { S.sortie = false; await attendre(.6); await parler(TX.depart); S.sortie = true; objectif(OB.code); await tuyau('tuyau_carr', 3); await attendre(2.4); await coups(2, [-14, -6, 22], { v: .85, t: .5, pas: 1.1 }); await attendre(1.6); await coups(3, [-34, 2, 2], { v: .85, t: .72, pas: .8, dist: 8 }); dire(DI.coups3); await attendre(4); point('b'); } else { JEU.placer(-10.9, 12.1, PI / 2); }
    S.sortie = true; objectif([OB.deux, '· ' + OB.gauche, '· ' + OB.bas].join('\n')); etat.tension = .5; etat.ronde = HAUT; Mort.apparaitre(34, 9, 'patrouille', -PI / 2);
    // l'appel de l'ouest, tant que le vrai n'est pas trouvé
    let ta = 5, i = 0; suivi(dt => { if (f.libre) return 1; if ((ta -= dt) < 0) { ta = 17 + Math.random() * 6; const d = loin(-42, -8); if (J.p.y > -1 && d < 34 && !S.piege) { VX.p.set(d < 12 ? -46 : -36, 1.5, -6.6); dire(TX.faux_e1[i++ % 2], { e: VX, dist: 7 }); } } });
    passage(() => J.zone === 'gaz' && J.p.x < -43 && !f.jeton, () => dire(DI.corps));
    // le vrai, derrière l'éboulis
    passage(() => J.p.y < -3 && J.p.x < -24, () => { S.parle = true; dire(TX.vrai_e1[0], { e: { tete: o => o.set(-34, -2.6, 30.4) }, dist: 5 }); objectif(OB.blocs); blocs(f); });
  }
  // sous la veste, votre numéro ; et la voix est derrière vous
  async function fausse() { S.piege = true; await attendre(3.2); dire(DI.fausse); await attendre(4); VX.p.copy(devant(-1.6)); JEU.lanterneSur(false); dire(TX.faux_e2[0], { e: VX }); Son.jouer('choc', { v: .35, t: .6 }); JEU.peur(1); await attendre(3.4); JEU.lanterneSur(true); etat.ronde = [[-31, -4], [-24, -12], [-30, 3]]; Mort.apparaitre(-24, -12, 'patrouille', PI); await attendre(20); etat.ronde = HAUT; }
  async function blocs(f) {
    let n = 0, T = 0; await suivi(dt => {
      const t = JEU.tientAgir() && loin(-31.9, 30.8) < 2.6 && !J.cache && !J.fige; if (t) { T += dt / dif(1.5, 1.9, 2.3); if ((S.gr = (S.gr || 0) - dt) < 0) { S.gr = .7; Son.jouer('gratte', { v: .5, t: .6, p: [-32, -2.8, 30.8], r: .3 }); JEU.trembler(.08); } } else T = Math.max(0, T - dt); JEU.jauge(T > 0 ? Math.min(.99, T) : 0); if (T < 1) return;
      T = 0; JEU.jauge(0); const o = N['bloc_' + (5 - n)], a = o.position.clone(), b = V(-30.7 + (n % 2) * .3, sol(-30.7, 30.8 + (n % 3 - 1) * 1.0) + .18, 31.0 + (n % 3 - 1) * 1.05), r = o.rotation.z; let q = 0; suivi(d2 => { q = Math.min(1, q + d2 * 2.4); o.position.lerpVectors(a, b, q); o.position.y += Math.sin(q * PI) * .15; o.rotation.z = r + q * 1.4; if (q >= 1) { Son.jouer('pierre', { v: .9, t: .7, p: [b.x, b.y, b.z], r: .5 }); return 1; } }); dire(DI.bloc[n], { vite: true }); n++;
      Mort.entendre(-32, 30.8, 30, { fort: 1 }); if (n === 2) { etat.ronde = BAS; if (E.d > 30 || !E.actif) { Mort.apparaitre(9, 24, 'patrouille', PI); E.but = [-22, 33.2]; Mort.etat('enquete'); } } return n >= 6 ? 1 : undefined;
    });
    f.libre = 1; Chemins.OBS.blocs.on = false; point('c'); await attendre(.7); ramener(f, true);
  }
  async function ramener(f, s) {
    f.libre = 1; Chemins.OBS.blocs.on = false; const e = G.emilien; if (!s) for (let i = 0; i < 6; i++) N['bloc_' + i].position.set(-30.7 + (i % 2) * .3, sol(-30.7, 31) + .18, 31 + (i % 3 - 1) * 1.05); place('emilien', -34.4, 30.1, PI / 2, 'effroi'); e.mince = true; E.muet = false; const av = E.scene; E.scene = E.actif ? () => { Mort.etre.pose = 'mort_debout'; } : null;
    await marcher(e, [[-31.6, 30.9]], 2.0); e.vers(J.p.x, J.p.z); await parler(TX.vrai_e2); E.scene = null; S.sortie = true; objectif(OB.ramener); etat.tension = .8; etat.ronde = HAUT; if (!E.actif || !s) Mort.apparaitre(...(s ? [-11.5, 33.7] : [19, 11]), 'patrouille', PI / 2); E.points = null; Mort.etat('patrouille'); E.route = null; E.doute = 0; E.ronde = s ? [[10.3, 17.3], [15, 11.2], [27, 9.8]] : [[27, 9.8], [36, 9], [43, 7.5]]; J.invisible = true; dans(5, () => { J.invisible = false; }); dans(45, () => { E.ronde = null; }); const pas = accompagner(e); S.avec = true; suivi(dt => { if (!S.avec) return 1; pas(dt); });
    S.rentre = async () => { S.avec = false; etat.tension = 0; objectif(''); if (e.p.distanceTo(J.p) > 3) { const a = JEU.avant(); e.p.set(J.p.x - a.x, J.p.y, J.p.z - a.z); } e.pose = 'debout'; e.mince = false; await parler(TX.retour); f.sauve = 1; J.fige = true; JEU.noir(1, 2); await attendre(1.5); delete f.pt; JEU.noir(0, 2); aller(5); };
  }

  // 5. Le compte : quatorze hommes, et l'un d'eux n'est pas descendu
  async function compte(f) {
    if (!f.pt) JEU.ecrire('compte', { etape: 5, f: JSON.parse(JSON.stringify(f)) }); JEU.placer(PT.camp.p[0], PT.camp.p[2] - 1.2, 0); S.sortie = false; objectif(''); J.fige = true; const S5 = S.spots = {}; for (const c of TROIS) S5[c] = G[NOMS[c]].p.clone();
    if (f.pt !== 'b') { allumer(false); S.lan = true; J.lanterne = false; Monde.A.noir = .006; await attendre(2.2); await parler(TX.compte3, { sansVue: true, serre: true, fige: true }); await attendre(1.4); noirTotal(false); JEU.lanterneSur(true, true); await attendre(.8); await parler(TX.quatorze); point('b'); } else { J.allumee = true; }
    J.fige = false; J.allumee = true; S.enquete = true; f.q_B = f.q_B || 0; objectif(OB.faux + '\n' + OB.faux2); etat.tension = .3;
    suivi(() => S.enquete ? undefined : 1);
  }
  const lettre = n => ({ G: 'jeton_g', L: 'jeton_l', O: 'jeton_o' })[n];
  // trois façons de savoir : le souffle, le jeton, le souvenir
  async function eprouver(c) {
    const f = F(), n = NOMS[c], e = G[n], faux = c === f.faux; J.fige = true; JEU.voir(JEU.capVers(e.p.x, e.p.z), -.45, 4, 1.2); e.regard = J.tete; await attendre(.5);
    const i = await JEU.choisir(['Approcher la lampe de sa bouche.', 'Lui demander son jeton.', 'Le premier soir, au tuyau, qu’avez-vous entendu ?', 'Le laisser.']);
    if (i === 0) await flammeSur(e, !faux); if (i === 1) { Son.jouer('objet', { v: .5, t: 1.2 }); dire(DI[faux ? 'jeton_f' : lettre(c)], { vite: true }); if (faux) dire(DI.deja); await attendre(faux ? 5 : 3); }
    if (i === 2) { J.fige = false; await parler([...TX.question, ...TX[{ G: 'gaspard_', L: 'leonce_', O: 'octave_' }[c] + (faux ? 'f' : 'v')]]); } J.fige = false;
  }
  // la caméra s'approche, la lampe est tenue devant la bouche
  async function flammeSur(e, vivant) {
    const h = e.tete(V(0, 0, 0)), a = V(J.p.x - h.x, 0, J.p.z - h.z).normalize(), p0 = J.p.clone(), y0 = J.yaw, o = S.lampeT, fl = o.getObjectByName('flamme'), c = [h.x + a.x * .72 + a.z * .10, h.y - .02, h.z + a.z * .72 - a.x * .10], b = [h.x + a.x * .24 - a.z * .085, h.y - .20, h.z + a.z * .24 + a.x * .085]; let T = 0;
    J.sansMain = true; JEU.lampeLibre = true; o.visible = true; o.position.set(...b); JEU.cine = () => [c, [h.x + a.x * .12, h.y - .06, h.z + a.z * .12]]; Son.jouer('drap', { v: .2 }); if (vivant) for (let i = 0; i < 2; i++) dans(.6 + i * 1.7, () => Son.jouer('expire', { v: .55, p: [h.x, h.y, h.z], dist: 1 }));
    await suivi(dt => { T += dt; const u = vivant ? Math.max(0, Math.sin((T - .5) * 3.7)) : 0; fl.rotation.set(-a.z * -1.05 * u, 0, a.x * -1.05 * u); fl.scale.set(1, 1 - .25 * u, 1); lum.lan.position.set(b[0], b[1] + .11, b[2]); lum.lan.intensity = .62 * (1 - .22 * u + .03 * Math.sin(T * 11)); return T > 4.4 ? 1 : undefined; });
    fl.rotation.set(0, 0, 0); o.visible = false; JEU.cine = null; JEU.lampeLibre = false; J.sansMain = false; J.p.copy(p0); J.solY = p0.y; J.yaw = y0; J.cx = undefined; dire(vivant ? DI.flamme_v : DI.flamme_f, { vite: true }); if (!vivant) JEU.peur(.5); await attendre(1.4);
  }
  async function lumiereMoi() { if (F().moi) return; F().moi = 1; await attendre(.5); JEU.voir(J.yaw, -.5, 3, 3); dire(DI.flamme_moi); JEU.peur(.6); }
  async function juger() {
    const f = F(); await parler(TX.choix); const L = [...TROIS.map(c => [TXT.noms[c] + '.', c]), ['Je ne condamne personne.', '-'], ...(f.jeton ? [['Moi.', 'moi']] : []), ['Laissez-moi encore regarder.', '']].filter((x, i, a) => a.length <= 6 || x); J.fige = true; const i = await JEU.choisir(L.map(q => q[0])), c = L[i][1]; J.fige = false; if (!c) return;
    S.enquete = false; objectif(''); f.choix = c;
    if (c === 'moi') { f.fin = 'E'; await parler(TX.moi); await attendre(1); J.fige = true; for (const n of ['fulgence', 'casimir', 'theophile', 'desire']) marcher(G[n], [[-8.6, 5.8]], 1.5); await attendre(2.2); JEU.noir(1, 1.2); await attendre(2.6); return finir('E'); }
    if (c === '-') { f.fin = 'B'; await parler(TX.personne); }
    else {
      const e = G[NOMS[c]]; e.pose = 'effroi'; if (c === f.faux) {
        f.fin = 'A'; e.tete(VQ.p); await parler(TX.juste[c].slice(0, 2)); J.fige = true; e.tete(VQ.p); const x = e.p.x, z = e.p.z; allumer(false); await attendre(.35); e.visible = false; Mort.apparaitre(x, z, 'scene', Math.atan2(J.p.x - x, J.p.z - z)); E.scene = () => { Mort.etre.pose = 'mort_debout'; Mort.etre.regard = J.tete; }; Mort.etre.gueule = .3; JEU.voir(JEU.capVers(x, z), .06, 12, 2.6); Son.jouer('choc', { v: .9 }); JEU.trembler(1); JEU.peur(1); for (const n in G) if (G[n].visible && n !== 'achille2' && G[n].pose === 'contre') G[n].pose = 'effroi'; await attendre(1.0);
        await parler(TX.juste[c].slice(2), { fige: true }); J.invisible = true; E.interdites.clear(); PORTES.porte_refuge.barree = false; await Promise.race([Mort.mener([[-8.6, 5.0], [-8.7, 11.5]], 5, { pose: 'mort_traque' }), attendre(4)]); Mort.partir(); porte('porte_refuge', false, { claque: true, lui: 1 }); allumer(true); await attendre(1); J.fige = false;
      } else { f.fin = 'C'; f.innocent = c; await parler(TX.injuste[c].slice(0, 2)); J.fige = true; PORTES.porte_refuge.barree = false; porte('porte_refuge', true, { lui: 1 }); G.fulgence.pose = 'debout'; const s = marcher(e, [[-8.6, 5.8], [-8.7, 10.5]], 1.7); marcher(G.fulgence, [[-8.4, 4.6]], 1.6); await attendre(1.2); await parler(TX.injuste[c].slice(2), { fige: true }); await Promise.race([s, attendre(5)]); porte('porte_refuge', false, { claque: true, lui: 1 }); e.visible = false; await attendre(1.6); Son.jouer('coup', { v: .6, p: PORTES.porte_refuge.c }); await attendre(2); J.fige = false; }
    }
    await attendre(1); JEU.courantAir = 1.5; await parler(TX.partir); suite(6);
  }

  // 6. La remontée : le barrage, la voix, la course, la porte, l'échelle
  const vivants = f => Object.keys(NOMS).filter(c => !(f.fin === 'A' && c === f.faux) && !(f.fin === 'C' && c === f.innocent));
  async function remontee(f) {
    JEU.courantAir = 1.2; etat.tension = .6; E.interdites.clear(); const L = vivants(f), file = L.filter(c => c !== 'B');
    if (f.pt === 'b') { ouvrir(true); JEU.placer(43.4, -15.2, JEU.capVersDe(43.4, -15.2, 46.3, -21.6)); return course(f, []); }
    JEU.placer(37.0, -10.9, JEU.capVersDe(37, -10.9, 42.6, -14.3)); place('basile', 40.6, -13.15, [42.6, -14.3]); lampe('b', 40.6, 1, -13.1, 1.3, { e: G.basile, r: 10 }); [[39.7, -11.4], [39.0, -12.4], [38.4, -11.0], [38.0, -12.0], [36.8, -9.9], [36.0, -11.4], [35.0, -9.8], [34.6, -11.2], [33.6, -9.8], [33.2, -11.4], [32.2, -9.9], [31.6, -11.2]].forEach((q, i) => { if (file[i]) { const e = place(NOMS[file[i]], q[0], q[1], [42, -14]); e.mince = true; } }); lampe('q', 33.4, 1, -10.6, 1, { e: G[NOMS[file[8]]], r: 8 });
    await attendre(1.4); await parler(TX.barrage); objectif(OB.planches); conseil('planche', { d: 7, encore: true }); S.arrache = true; let n = 0, T = 0, tk = 3; Mort.apparaitre(24.4, 2, 'scene', PI); E.scene = () => { }; const D = dif(75, 55, 44); let T0 = 0, venu = 0;
    await suivi(dt => {
      T0 += dt; if ((tk -= dt) < 0 && !venu) { tk = Math.max(2, 7 - T0 * .08); for (let i = 0; i < 3; i++) dans(i * .4, () => Son.jouer('coup', { v: .9, p: PORTES.porte_ecurie.c, r: .7, dist: 6 })); if (T0 > 12 && T0 < 20) dire(DI.frappe[0]); } if (T0 > D && !venu) { venu = 1; J.invisible = false; E.scene = null; E.p.set(20, sol(20, -10), -10); E.dernier.copy(J.p); Mort.traquer(); }
      const t = JEU.tientAgir() && loin(PT.barrage.p[0], PT.barrage.p[2]) < 2.8 && !J.fige; if (t) { T += dt / dif(1.2, 1.6, 2.0); if ((S.gr = (S.gr || 0) - dt) < 0) { S.gr = .55; Son.jouer('craque', { v: .6, t: 1.2, p: PT.barrage.p }); JEU.trembler(.12); } } else T = Math.max(0, T - dt * 1.4); JEU.jauge(T > 0 ? Math.min(.99, T) : 0); if (T < 1) return;
      T = 0; JEU.jauge(0); tomber(5 - n); dire(DI.planche[n], { vite: true }); n++; return n >= 6 ? 1 : undefined;
    });
    f.ouvert = 1; S.arrache = false; ouvrir(false); point('b'); f.pt = 'b'; JEU.effacer(); dire(TX.ouvert[0], { e: G.basile, vite: true }); dire(TX.ouvert[1], { e: G.emilien }); const route = [[46.2, -21], [46.2, -27], [42, -33.6], [34.3, -38.1], [25, -40.5], [12, -41], [3, -41]]; L.forEach((c, i) => dans(i * .35, () => marcher(G[NOMS[c]], route, 4.3).then(() => { G[NOMS[c]].visible = false; }))); course(f, L);
  }
  function tomber(i) { const o = N['planche_' + i], t = PT.barrage.t; let q = 0; Son.jouer('bris', { v: .7, t: 1.2, p: PT.barrage.p }); JEU.trembler(.35); const a = o.position.clone(), y = sol(PT.barrage.p[0], PT.barrage.p[2]) + .06; suivi(dt => { q = Math.min(1, q + dt * 1.7); o.position.set(a.x - t[0] * .5 * q, a.y + (y - a.y) * q * q, a.z - t[1] * .5 * q); o.rotation.x = o.userData.r0.x + q * 1.4; return q >= 1 ? 1 : undefined; }); }
  function ouvrir(net) { Chemins.OBS.barrage.on = false; if (net) for (let i = 0; i < 6; i++) { const o = N['planche_' + i]; o.position.y = sol(PT.barrage.p[0], PT.barrage.p[2]) + .05; o.rotation.x = 1.5; } }
  async function course(f, L) {
    f.ouvert = 1; if (E.etat !== 'traque') { Mort.partir(); J.invisible = true; } objectif(OB.courir); await suivi(() => J.p.z < -20.5 ? 1 : undefined); if (E.etat === 'traque') Mort.partir(); J.invisible = true;
    VX.p.set(43.4, 1.6, -15); await parler(TX.rappel, { sansVue: true }); const c = await parler([TX.rappel_choix], { sansVue: true });
    if (c === 'retourne') {
      f.fin = 'D'; objectif(''); let q = 0; suivi(dt => { if (S.fini) return 1; if ((q -= dt) < 0) { q = 8; VX.p.set(41.5, 1.5, -13.4); dire(TX.faux_e1[1], { e: VX, dist: 5 }); } }); await suivi(() => loin(43, -14.6) < 3 ? 1 : undefined); S.fini = true; dire(DI.fausse, { vite: true }); await attendre(3.4); JEU.lanterneSur(false); VX.p.copy(devant(-.9)); dire(TX.faux_e2[0], { e: VX }); JEU.peur(1); Son.jouer('choc', { v: .5, t: .6 }); await attendre(2.4); JEU.noir(1, 2); J.fige = true; await attendre(2.6); return finir('D');
    }
    // il était derrière
    Mort.apparaitre(42.6, -14.4, 'patrouille', 0); J.invisible = false; J.souffle = 1; J.essouffle = false; E.dernier.copy(J.p); Mort.traquer(); E.frein = dif(.86, .96, 1.0) * douceur(); JEU.peur(1); etat.tension = 1; let T = 0, aide = 0; suivi(dt => { T += dt; if (S.finC) return 1; if (E.etat !== 'traque' && E.actif && !E.scene) { E.dernier.copy(J.p); Mort.traquer(); } if (f.cheval_libre && !aide && T > 5) { aide = 1; Son.jouer('ebroue', { v: 1, p: [E.p.x, 1, E.p.z], dist: 5 }); for (let i = 0; i < 6; i++) dans(i * .22, () => Son.jouer('sabot', { v: 1, p: [E.p.x, 1, E.p.z], dist: 5 })); dire(DI.cheval_aide, { vite: true }); E.frein *= .55; dans(7, () => { E.frein = dif(.86, .96, 1) * douceur(); }); } });
    porte('porte_haut', true, { muet: true }); place('basile', 5.6, -40.0, PI / 2); G.basile.mince = true; lampe('b', 5.6, 6.7, -40, 1.3, { e: G.basile, r: 10 }); if (L.includes('E') || !L.length) { place('emilien', .6, -42.0, PI / 2); G.emilien.mince = true; }
    passage(() => J.p.x < 24 && J.p.z < -36, () => { JEU.effacer(); dire(TX.haut[0], { e: G.basile, dist: 6 }); objectif(OB.porte); });
    S.haut = async () => {
      S.finC = true; dire(DI.barree, { vite: true }); const p = PORTES.porte_haut; E.scene = () => { }; await attendre(1.2); Mort.apparaitre(9.0, -41, 'scene', -PI / 2); E.scene = () => { Mort.etre.pose = 'mort_frappe'; }; for (let i = 0; i < 3; i++) { Son.jouer('coup', { v: 1, p: p.c, r: .5, dist: 4 }); JEU.trembler(.25); await attendre(.85); } dire(DI.frappe); await attendre(3.4); if (f.fin === 'C') { VQ.p.set(8.4, 7.2, -41); dire(TX.appel_c[0], { e: VQ }); JEU.peur(1); await attendre(5.5); }
      etat.tension = 0; objectif(OB.echelle); await parler(TX.lumiere); S.monter = async () => { J.fige = true; JEU.voir(JEU.capVers(PT.puits.p[0], PT.puits.p[2]), 1.15, 1.4); Son.jouer('objet', { v: .4, t: .6 }); let T = 0; suivi(dt => { T += dt; J.oeilY += dt * .6; post.blanc && (post.blanc.value = Math.min(1, T / 5)); return T > 6 ? 1 : undefined; }); await attendre(4.6); JEU.noir(1, 1.4); await attendre(2.6); if (post.blanc) post.blanc.value = 0; Mort.partir(); finir(f.fin || 'B'); };
    };
  }

  // ------------------------------------------------------------ les fins
  async function finir(k) {
    const f = F(), X = TXT.fins[k], c = $('carton'), nom = f.innocent ? TXT.noms[f.innocent] : ''; f.fin = k; objectif(''); JEU.effacer(); J.fige = true; etat.muet = true; Mort.partir(); c.querySelector('small').hidden = true; [110, 164.8, 220].forEach((q, i) => dans(i * 1.4, () => Son.note(q, .15, 6)));
    for (const [i, x] of X.t.entries()) {
      const s = x.replace('{nom}', nom); JEU.carton(s); Son.note([146.8, 130.8, 116.5, 110][i % 4], .16, 6); if (k === 'A' && i === 3) for (let q = 0; q < 3; q++) dans(2.4 + q * .95, () => Son.jouer('tuyau', { v: .9, t: .5, r: 1 }));
      if (k === 'E' && i === 2) { await attendre(4); JEU.dite(TX.seul[0], null); await attendre(3); } if (k === 'E' && i === 3) { await attendre(1.4); VQ.p.copy(JEU.cam.position).add(V(.3, 0, .5)); JEU.dite(TX.seul[1], VQ); }
      await attendre((3.4 + s.length * .045) * REG.duree + (k === 'A' && i === 3 ? 2.6 : 0)); c.classList.remove('la'); await attendre(1.1);
    }
    const L = JEU.lire('fins') || []; if (!L.includes(k)) L.push(k); L.sort(); JEU.ecrire('fins', L); $('fin-num').textContent = 'Fin « ' + X.n + ' »'; $('fin-morts').textContent = (L.length === 5 ? 'Vous avez vu les cinq fins.' : L.length === 1 ? 'Il existe cinq fins.' : 'Vous avez vu ' + ['', '', 'deux', 'trois', 'quatre'][L.length] + ' fins sur cinq.') + (k === 'A' || k === 'B' || k === 'C' || k === 'D' ? f.faux && k !== 'D' ? ' Dans cette partie, celui de trop avait pris la place de ' + TXT.noms[f.faux] + '. Il change d’une partie à l’autre.' : '' : '');
    $('fin-indice').textContent = L.length < 5 ? 'Pour en voir une autre, choisissez « Rejouer la fin » à l’écran titre. ' + (L.includes('E') ? '' : 'L’une des fins demande d’avoir suivi la voix de l’ouest, au quatrième chapitre.') : ''; Son.silence(5); JEU.terminer();
  }

  // ------------------------------------------------------------ à chaque image
  function tic(dt) {
    for (const b of [...B]) { if (!B.includes(b)) continue; const r = b.f(dt); if (r !== undefined) { const i = B.indexOf(b); if (i >= 0) B.splice(i, 1); b.ok(r); } }
    const q = S.tuyau; if (q && q.k && JEU.t - q.t > 1.7) { if (q.k === q.but) { S.tuyau = null; $('conseil').classList.remove('la'); q.ok(); } else { q.k = 0; dire(DI.rate, { vite: true }); } }
    grisou(dt);
  }
  // le gaz : au plafond. Debout, la flamme bleuit puis meurt, et l'air manque
  let expo = 0, air = 1, dansGaz = false;
  function grisou(dt) {
    let k = 0; for (const [x, z, r] of PT.gaz) k = Math.max(k, JEU.borne((r - loin(x, z)) / 1.2, 0, 1)); const debout = k * (J.acc ? .22 : 1); Monde.A.gaz += ((J.allumee ? debout : 0) - Monde.A.gaz) * (1 - Math.exp(-dt * 3));
    if (k > .3 && !dansGaz) { dansGaz = true; if (J.allumee) dire(DI.gaz); conseil('gaz', { d: 9, encore: true }); } if (k < .05 && dansGaz) { dansGaz = false; JEU.lampeMorte = false; }
    if (debout > .5) { expo += dt; if (expo > dif(8, 5.5, 4.5) && J.allumee) { JEU.lanterneSur(false); JEU.lampeMorte = true; dire(DI.eteinte, { vite: true }); } if (expo > 3) air -= dt / dif(17, 12, 10); } else { expo = Math.max(0, expo - dt * 2); air = Math.min(1, air + dt / 3); if (JEU.lampeMorte && J.acc && expo <= 0) JEU.lampeMorte = false; }
    if (air < .995) { JEU.jauge(Math.max(.02, air)); post.eau.value = Math.max(post.eau.value, (1 - air) * .9); S.gazJ = 1; if (air < .45 && !S.toux) { S.toux = 1; Son.jouer('toux', { v: .6 }); dans(3, () => S.toux = 0); } } else if (S.gazJ) { S.gazJ = 0; JEU.jauge(0); }
    if (air <= 0 && !J.fige) { air = 1; expo = 0; J.fige = true; dire(DI.gaz_mort, { vite: true }); JEU.noir(1, 2.2); dans(2.6, () => { JEU.noir(0); etat.f = JSON.parse(instant); aller(etat.etape, true); dire(DI.prise); }); }
  }
  function toujours(dt) {
    avancerGens(dt);
    for (const l of lampes) if (l.e) { const m = l.e.os.main_d.getWorldPosition(V(0, 0, 0)); l.o.position.set(m.x, m.y - .27, m.z); l.o.rotation.y = l.e.g.rotation.y; l.o.visible = l.e.visible; const f = Monde.feux.find(q => q.id === 'l_' + l.id); if (f) { f.p[0] = m.x; f.p[1] = m.y - .16; f.p[2] = m.z; f.i = l.e.visible ? l.i : 0; } }
    if (!JEU.parole) for (const k in G) { const e = G[k]; if (!e.visible || e.fige) continue; const d = Math.hypot(e.p.x - J.p.x, e.p.z - J.p.z); e.regard = d < 3.4 && e.pose !== 'genoux' ? J.tete : null; }
    if (N && N.cheval.visible) { const t = JEU.t; if (!F().cheval_libre) N.cheval.position.y = N.cheval.userData.p0.y; N.cheval.scale.y = 1 + .004 * Math.sin(t * 1.4); }
  }

  // ------------------------------------------------------------ écran titre et plans du film
  function titre() {
    vide(); etat.etape = -1; J.lanterne = false; Monde.A.noir = .06; lampe('t', -15.2, sol(-15.2, 12.9), 12.9, 1.9, { r: 12 }); lampe('t2', -1.0, sol(-1, 11.8), 11.8, 1.2, { r: 9 }); const e = Mort.etre; e.poser([-7.4, sol(-7.4, 12.2), 12.2], -PI / 2); e.pose = 'mort_debout'; e.regard = null; e.gueule = 0; e.visible = true;
  }
  const vueTitre = t => [[-20.6 + Math.sin(t * .11) * .25, 1.32 + Math.sin(t * .17) * .04, 12.95], [-7 + Math.sin(t * .07) * .5, 1.25, 12.25]];
  function tourner(x, z) { JEU.remise(); vide(); etat.etape = -1; J.p.set(x, sol(x, z), z); J.zone = JEU.zoneDe(x, z); Monde.A.noir = .06; }
  const n1 = (f, v, d = 0) => d ? dans(d, () => Son.note(f, v)) : Son.note(f, v);
  PLANS.push(
    { d: 8.4, x: 'descente', pose() { tourner(-1, -41); lampe('f1', -3.6, sol(-3.6, -42), -42, 1.5); [['fulgence', -3.4, -40.0], ['desire', -4.2, -42.4], ['emilien', -2.4, -40.7]].forEach(([n, x, z]) => { const e = place(n, x, z, PI / 2); marcher(e, [[7, -41 + (z + 41) * .4]], 1.0); }); lampe('fe', -2.4, 6.4, -40.7, 1.1, { e: G.emilien }); porte('porte_haut', true, { muet: true }); n1(110, .2); n1(164.8, .13, 2.6); }, im: k => [[4.6, 7.15, -42.0], [3.6, 7.1, -41.7], [-6, 7.0, -41], [-6, 7.4, -41], 52, k] },
    { d: 7.8, x: 'feu', pose() { tourner(-4, 12.4); lampe('f1', -5.2, sol(-5.2, 13.2), 13.2, 1.3, { r: 10 }); n1(98, .2); Son.jouer('gronde', { v: 1, t: .8, d: 1.2 }); let x = 40, T = 0; const f = Monde.feu('souffle', [x, 1.2, 9], 0, { c: 0xff7a22, r: 26, vif: 3 }); S.film = dt => { T += dt; if (T < 1.6) return; x -= dt * 13; const z = 12.3; f.p[0] = Math.max(-9.5, x); f.p[2] = z; f.i = JEU.borne((T - 1.6) * 3.2, 0, 11); JEU.trembler(.5); }; Son.jouer('souffle_feu', { v: .9, d: 1.4 }); }, im: k => [[-13, 1.4, 12.0], [-13.4, 1.4, 12.0], [6, 1.3, 12.4], [6, 1.3, 12.4], 60, k] },
    { d: 8.0, x: 'foule', doc: 'foule.jpg', r: -1, zoom: [42, 55, 1.35], pose() { n1(146.8, .2); n1(174.6, .13, 3); } },
    { d: 7.8, x: 'arret', pose() { tourner(39, -11.4); lampe('f1', 40.4, sol(40.4, -12.0), -12.0, 1.2, { r: 8 }); met(S.pelle, 41.4, sol(41.4, -12.9) + .05, -12.9, .4); n1(130.8, .2); n1(123.5, .13, 3); coups(3, [44, 1.5, -16], { v: .5, t: .55, pas: .9 }); }, im: k => [[38.3, 1.35, -11.6], [39.3, 1.3, -12.1], [42.6, 1.35, -14.3], [42.6, 1.35, -14.3], 50, k] },
    { d: 8.2, x: 'treize', doc: 'treize.jpg', r: .8, zoom: [50, 45, 1.3], pose() { n1(146.8, .2); n1(220, .12, 3.2); Son.jouer('papier', { v: .4 }); } },
    { d: 7.8, x: 'une', doc: 'une.jpg', r: -1.2, zoom: [50, 30, 1.25], pose() { n1(174.6, .2); n1(207.7, .13, 3); Son.jouer('papier', { v: .5 }); } },
    { d: 8.6, x: 'quatorze', pose() { tourner(-10, 33.7); Monde.A.noir = .10; lampe('f2', 2.2, -2.3, 30.2, 1.8, { r: 13 }); const e = place('octave', -8.0, 33.2, [0, 31]); marcher(e, [[0.6, 31]], .8); n1(110, .2); n1(138.6, .14, 3.4); }, im: k => [[-13.4, -2.45, 33.9], [-12.4, -2.4, 33.8], [0, -2.6, 31.2], [0, -2.6, 31.2], 48, k] },
  );
  const toujours2 = dt => { toujours(dt); if (S.film && JEU.film) S.film(dt); };
  return { preparer, aller, vide, titre, vueTitre, tic, toujours: toujours2, rondes, porteDit, porteFait, porteFermee, verrou, poser, lanterne, qui, G, S, sujet, avancee, suivi, juger, eprouver, finir, flammeSur, VX, VQ };
})();
