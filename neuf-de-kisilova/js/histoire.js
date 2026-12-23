// Le déroulé : qui est où, ce que l'on peut faire, et ce qui arrive chaque nuit. Attention : ce fichier dévoile l'histoire.
'use strict';
const HISTOIRE = (() => {
  const { J, etat, PORTES, PLANS, V, REG, attendre, dans, dire, objectif, conseil, parler, lireDoc, agir, passage, porte } = JEU, E = Mort.E, PI = Math.PI;
  let N, M, PT, fx, lum, post, instant = '{}', B = [], marches = [], cl = null, ZF = 0;
  const G = {}, S = {}, INIT = {}, F = () => etat.f, TX = TXT.d, OB = TXT.obj, DI = TXT.dit, dif = (a, b, c) => [a, b, c][REG.difficulte], $ = id => document.getElementById(id);
  const loin = (x, z) => Math.hypot(J.p.x - x, J.p.z - z), sol = (x, z) => Chemins.solDe(x, z), NB = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'], Maj = s => s[0].toUpperCase() + s.slice(1);
  const suivi = fn => new Promise(ok => B.push({ f: fn, ok, T: 0 }));      // une fonction à chaque image ; dès qu'elle rend autre chose que rien, c'est fini
  const HEURE = [0, 0, 1, 2, 2, .05, 2, 2, .1, 1.7, .15, 2, 2, 3, 0], NUITS = [3, 4, 6, 7, 9, 11, 12];

  // ------------------------------------------------------------ préparer : habitants, objets, actions
  function preparer() {
    ({ N, M, PT, fx, lum, post } = JEU.monde); ZF = PT.fosse.p[1];
    for (const n of ['radovan', 'stana', 'teodor', 'milos', 'ruza', 'jovan']) G[n] = Gens.creer(n); G.ruza.voutee = .34;
    G.pope = Gens.creer('teodor'); G.pope.mesh.material = G.pope.mesh.material.map((m, i) => { const c = m.clone(); if (i === 0) c.color.setRGB(2.6, 1.7, 1.2); if (i === 2) c.color.setRGB(.35, .30, .26); return c; });
    for (let i = 0; i < 8; i++) G['v' + i] = Gens.creer('voile'); G.nu = Gens.creer('voile_nu'); for (const k in G) if (/^v\d|nu/.test(k)) G[k].voile = true;
    { const fond = new THREE.Mesh(new THREE.BoxGeometry(3.16, 1.9, 2.0), new THREE.MeshStandardMaterial({ color: 0x1a110b, roughness: 1, side: THREE.BackSide, envMapIntensity: .2 })); fond.position.y = -.98; N.fosse_ouverte.add(fond); }   // de la terre derrière les parois de la fosse
    const ma = S.marteau = N.maillet.clone(); ma.visible = true; ma.scale.set(.62, .85, .62); ma.rotation.x = PI / 2; ma.position.set(-.02, -.085, .21); ma.traverse(o => o.castShadow = true); G.jovan.os.main_d.add(ma);
    for (const n of ['poutre', 'dalle', 'cloche', 'corde_cloche']) INIT[n] = { p: N[n].position.clone(), r: N[n].rotation.clone() };
    const pose = (k, o) => { S[k] = o; o.visible = false; JEU.monde.scene.add(o); return o; };
    pose('lampe', N.lanterne.clone()); pose('branche', N.branche.clone()); pose('fagot', N.branche.clone()); pose('epaule', N.poutre.clone());
    const co = pose('corde', new THREE.Group()); for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(.17 + .012 * (i % 2), .016, 7, 26), M.corde); t.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(t.geometry.attributes.position.count * 3).fill(1), 3)); t.rotation.x = PI / 2 + .05 * (i % 3 - 1); t.position.y = .02 + i * .026; t.castShadow = true; co.add(t); }
    for (let i = 0; i < 4; i++) { const t = pose('tombe' + i, N.tombe_neuve.clone()); t.position.set(...PT.suite[i]); }
    actions();
  }
  const drap = e => V(e.p.x + .05, e.p.y + .72, e.p.z);      // la tête, sous le drap
  const tete = n => () => G[n].visible ? G[n].tete(V(0, 0, 0)) : null;
  const pt = (n, dy = 0) => { const p = PT[n].p; return [p[0], p[1] + dy, p[2]]; };
  function actions() {
    const A = (id, p, si, f, o) => agir(id, p, si, f, o), k = (...L) => L.includes(etat.etape);
    for (const n of ['radovan', 'stana', 'teodor', 'milos', 'ruza', 'jovan']) A('g_' + n, tete(n), () => sujet(n) ? 'Parler à ' + TXT.noms[{ radovan: 'R', stana: 'S', teodor: 'T', milos: 'M', ruza: 'Z', jovan: 'J' }[n]] : null, async () => { const [L, f] = sujet(n); await parler(L, qui()); f && f(); }, { r: 2.6, ang: .34 });
    A('registre', pt('registre', .05), () => k(0, 1, 2) ? 'Lire le registre' : null, () => lireDoc('registre'), { ang: .3 });
    A('bureau', pt('bureau', .05), () => k(2) && F().barre && !F().carnet ? 'Écrire vos notes' : k(10) && F().r4 && F().s4 ? 'Attendre la nuit' : k(14) && !F().ecrit ? 'Écrire le rapport' : null, () => k(2) ? carnet() : k(10) ? JEU.chapitre(11, () => aller(11)) : rapport(), { r: 2.2, ang: .4 });
    A('tombe', () => V(PT.fosse.p[0], ZF + .15, PT.fosse.p[2]), () => k(5) && !F().tombe ? 'Regarder la tombe' : null, () => { F().tombe = 1; JEU.voir(JEU.capVers(-15.3, -50.5), -.7, 3, 3); dire(DI.tombe); avancee(); }, { r: 3, ang: .5 });
    A('aubepine', () => { const x = JEU.borne(J.p.x, 6.7, 9.3), z = JEU.borne(J.p.z, -34.2, -27.9); return V(x, sol(x, z) + 1.1, z); },   // toute la haie, au plus près
      () => k(5) && F().aub && !F().branche ? 'Couper la branche' : null, () => { F().branche = 1; F().brin = 1; Son.jouer('craque', { v: .7, t: 1.4 }); dire([DI.branche, DI.brin]); J.porte2 = 1; avancee(); }, { r: 2.6, ang: .7 });
    A('corde', () => S.corde.visible ? S.corde.position : null, () => k(8) && !F().corde ? 'Prendre la corde' : null, prendreCorde, { r: 2.4, ang: .5 });
    A('cloche', () => { const c = PT.cloche.p; return V(c[0], c[1] + .25, c[2]); }, () => k(4) && !F().cloche ? 'Sonner la cloche' : k(8) && F().corde && !F().corde_ok ? 'Attacher la corde' : k(1) && !F().essai_cloche ? 'Toucher la corde' : null, () => {
      if (k(4)) return sonnerNuit(); if (k(1)) { F().essai_cloche = 1; return sonner(.35); } F().corde_ok = 1; N.corde_cloche.visible = true; dans(.5, () => sonner(.8)); dire(DI.nouee); avancee();
    }, { r: 2.4, ang: .6 });
    A('cierges', () => N.cierges_paquet.visible ? N.cierges_paquet.position : null, () => k(8) && !F().cierges ? 'Prendre les cierges' : null, () => { F().cierges = 1; N.cierges_paquet.visible = false; Son.jouer('papier', { v: .4 }); dire(DI.cierges); avancee(); }, { r: 2.4, ang: .5 });
    A('dalle', pt('dalle', .05), () => (k(8) && F().aveu || k(10)) && !F().dalle ? 'Soulever la dalle' : F().dalle && !F().souliers && k(8, 10) ? 'Prendre ce qu’il y a dessous' : null, () => F().dalle ? prendreSouliers() : leverDalle(), { r: 2.4, ang: .5 });
    A('poutre', () => N.poutre.visible ? N.poutre.position : null, () => k(7) && !F().mise && !J.porte ? 'Porter la poutre' : null, () => { J.porte = 'La poutre, à deux mains'; J.acc = false; N.poutre.visible = false; Son.jouer('craque', { v: .4 }); if (!F().poutre) { F().poutre = 1; dire(DI.poutre); } objectif(OB.rapporter + '\nAgir : la poser'); JEU.hudObjets(); }, { r: 2.5, ang: .6 });
    A('tenir', () => V(...PORTES.porte_eglise.c), () => S.tient ? 'Tenir la porte' : null, () => { }, { r: 2.6, ang: 1.2, tenir: true });
    for (let i = 1; i < 5; i++) A('volet_' + i, pt('volet_' + i), () => k(9) && S.siege ? 'Tenir le volet' : null, () => { }, { r: 2.4, ang: .8, tenir: true });
    for (const n in G) if (G[n].voile) A('d_' + n, () => G[n].visible ? drap(G[n]) : null, () => k(9) && S.compte ? 'C’est lui' : null, () => designer(n), { r: 2.1, ang: .34 });
    A('dormir', () => V(PT.lit_logis.p[0] - .5, PT.lit_logis.p[1] + .7, PT.lit_logis.p[2]), () => k(4) && S.dormir ? 'Se cacher jusqu’au matin' : null, () => { S.dormir = false; Mort.partir(); dire(DI.dors); JEU.chapitre(5, () => aller(5)); }, { r: 2.6, ang: .6 });
  }
  const qui = () => ({ R: G.radovan, S: G.stana, T: G.teodor, M: G.milos, Z: G.ruza, J: G.jovan, '?': VOIX });
  const VOIX = { n: 'porte_logis', tete: o => o.set(...PORTES[VOIX.n].c).add(V(0, .45, 0)) };

  // ------------------------------------------------------------ décor de chaque étape
  function place(n, x, z, vers, pose = 'debout', y) { const e = G[n]; e.poser([x, y === undefined ? sol(x, z) : y, z], typeof vers === 'number' ? vers : Math.atan2(vers[0] - x, vers[1] - z)); e.pose = pose; e.regard = null; e.parle = 0; e.vit = 0; e.visible = true; e.animer(.1, true); return e; }
  const met = (o, x, y, z, r = 0) => { o.visible = true; o.position.set(x, y, z); o.rotation.set(0, r, 0); return o; };
  const FOY = [[.42, 0, -.12, 0], [.30, .13, -.12, .05], [.27, -.14, -.12, .04]], FOF = [[.5, 0, -.05, 0], [.36, .17, -.05, .06], [.40, -.16, -.05, -.05]];
  const foyer = (m, i = 2.1) => Monde.feu('feu_' + m, PT['feu_' + m].p, i, { fl: m === 'forge' ? FOF : FOY });
  function cierges(i) {                                   // 0 : éteints. La couronne du plafond et le porte-cierges
    if (!i) { Monde.eteindre('couronne'); Monde.eteindre('porte_cierges'); return; }
    const fl = []; for (let q = 0; q < 8; q++) fl.push([.055, .64 * Math.sin(PI / 4 * q), .30, .64 * Math.cos(PI / 4 * q), .5]);
    Monde.feu('couronne', [19.2, 7.72, -45], 1.5 * i, { c: 0xffa858, r: 10, vif: .7, fl }); Monde.feu('porte_cierges', [21.3, 6.75, -46.55], 1.3 * i, { c: 0xffa050, r: 8, vif: .9 });
  }
  function vide() {
    for (const k in G) { G[k].visible = false; G[k].geste = 1; } for (const n of ['tombe_neuve', 'fosse_ouverte', 'cercueil', 'couvercle', 'pieu', 'maillet', 'barque', 'branche', 'souliers', 'livre', 'papier', 'encrier', 'sac_mil', 'cierge', 'cierges_paquet', 'chapeau', 'manteau']) N[n].visible = false;
    for (const k in S) if (S[k] && S[k].isObject3D && k !== 'marteau') S[k].visible = false; else if (k !== 'marteau') S[k] = null; [...Monde.feux].forEach(q => Monde.eteindre(q.id)); marches = []; B = []; cl = null;
    for (let i = 1; i < 5; i++) N['volet_' + i].rotation.y = 0; for (const n in INIT) { N[n].visible = true; N[n].position.copy(INIT[n].p); N[n].rotation.copy(INIT[n].r); } N.tertre_peter.visible = true; N.tertre_peter.scale.set(1, 1, 1); N.tertre_peter.position.y = ZF; fx.sang.clear(); Gens.lueur.value = 0; Son.suivre('volet', 'gratte', null, 0, .1);
  }
  function fosseOuverte(corps) { N.tertre_peter.visible = false; N.fosse_ouverte.visible = N.cercueil.visible = true; met(N.couvercle, -17.4, sol(-17.4, -52.1) + .05, -52.1, .5); }
  function decor(k) {
    vide(); const f = F(); Monde.heure(HEURE[k]); etat.nuit = NUITS.includes(k); etat.barrer = etat.nuit || k === 2; etat.cachettes = etat.nuit;
    let n = 0; for (const c of ['milos_mort', 'ruza_mort', 'teodor_mort', 'stana_morte']) if (f[c] && k > { milos_mort: 4, ruza_mort: 7, teodor_mort: 9, stana_morte: 12 }[c]) S['tombe' + n++].visible = true;
    met(N.encrier, -19.62, .949, 8.92); met(N.papier, -19.95, .950, 9.05, .1); met(N.livre, PT.registre.p[0], PT.registre.p[1], PT.registre.p[2], -PI / 2);
    const feuJour = !etat.nuit ? 1.7 : .9; foyer('logis', k === 3 || k === 4 ? .75 : feuJour); for (const m of ['stana', 'kmet', 'ruza', 'milos']) if (!(m === 'milos' && f.milos_mort || m === 'ruza' && f.ruza_mort || m === 'stana' && f.stana_part && k > 11)) foyer(m, feuJour); foyer('forge', etat.nuit ? .8 : 2.4); cierges(k === 9 ? 1 : .8);
    if (f.corde_ok || k < 6) N.corde_cloche.visible = true; else N.corde_cloche.visible = false;
    if (k === 6 || k === 7) fosseOuverte(); if (f.pendue && k >= 5) accrocher(f.pendue);
    if (k > 7) { N.poutre.visible = true; N.poutre.position.set(14.3, sol(15, -45) + .07, -47.4); couchee(N.poutre); }
    if (k === 7 && f.mise) barrerEglise();
    J.lanterne = k > 0 && !(f.brule_lanterne && k > 9); if (k !== 11) J.allumee = false;
    if (f.dalle) ouvrirDalle(true); if (f.dalle && !f.souliers) met(N.souliers, PT.dalle.p[0], PT.dalle.p[1] - .02, PT.dalle.p[2], .4);
    // chacun à sa place
    if (!etat.nuit && k !== 13 && k !== 14) {
      place('radovan', PT.kmet.p[0], PT.kmet.p[2], [-4, 0]); place('stana', 14, -12.55, [15.6, -9], 'mains_jointes'); place('jovan', PT.jovan.p[0], PT.jovan.p[2], [PT.feu_forge.p[0] + 1.1, PT.feu_forge.p[2] - .4], 'forge');
      if (!f.teodor_mort) k === 5 ? place('teodor', -12.3, -48.3, [-15, -50.5], 'mains_jointes') : place('teodor', PT.pope.p[0], PT.pope.p[2], [17, -45], 'debout');
      if (!(f.ruza_mort && k > 7)) { place('ruza', PT.ruza.p[0], PT.ruza.p[2], [43.6, -9.1]); met(N.sac_mil, ...PT.mil.p); if (f.mil !== undefined) N.sac_mil.visible = false; }
      if (!(f.milos_mort && k > 4)) k < 3 ? place('milos', -9.2, 38.7, [-7.7, 36.6]) : place('milos', 5.7, .6, [3, 2], 'bras_croises');
      if (k === 8 && !f.cierges) met(N.cierges_paquet, PT.cierges.p[0], PT.cierges.p[1] + .01, PT.cierges.p[2], .5);
      if (k === 8 && !f.corde) { met(S.corde, -45.6, sol(-45.6, 13.4), 13.4); const c = met(N.manteau, ...PT.manteau_grange.p, PI); c.position.y = PT.manteau_grange.p[1]; }
    }
    for (const m of ['kmet', 'stana', 'ruza', 'milos']) if (etat.nuit && !maisonVide(m)) for (const s of ['', '_ar']) PORTES['porte_' + m + s].barree = true;
  }
  const maisonVide = m => { const f = F(), k = etat.etape; return m === 'milos' ? !!(f.milos_mort || k === 4) : m === 'ruza' ? !!f.ruza_mort && k > 7 : m === 'stana' ? !!(f.stana_part && k >= 11) || !!(f.stana_reste && k >= 11) : false; };
  const couchee = o => { const b = new THREE.Box3().setFromObject(o).getSize(V(0, 0, 0)); if (b.x < b.z) o.rotation.y += PI / 2; };
  function barrerEglise() { const o = N.poutre; o.visible = true; o.rotation.set(0, 0, 0); o.position.set(0, 0, 0); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o).getSize(V(0, 0, 0)); if (b.x > b.z) o.rotation.y = PI / 2; o.position.set(14.16, 6.55, -45); const p = PORTES.porte_eglise; p.barree = false; porte('porte_eglise', false, { muet: true }); E.interdites.add('porte_eglise'); }
  function accrocher(m) { const p = PORTES['porte_' + m], o = S.branche; o.visible = true; o.position.set(p.c[0] - p.ded[0] * .09, p.c[1] + .42, p.c[2] - p.ded[1] * .09); o.rotation.set(0, Math.atan2(-p.ded[0], -p.ded[1]), 0); E.interdites.add('porte_' + m); }

  // ------------------------------------------------------------ passer d'une étape à l'autre
  function aller(k, garde) {
    JEU.remise(); etat.etape = k; decor(k); if (!garde) { instant = JSON.stringify(F()); JEU.sauver(); } JEU.retour(() => { etat.f = JSON.parse(instant); aller(k, true); }); JEU.hudObjets(); ETAPES[k](F(), false);
  }
  function enchainer(k) { etat.etape = k; delete F().pt; instant = JSON.stringify(F()); JEU.sauver(); JEU.retour(() => { etat.f = JSON.parse(instant); aller(k, true); }); JEU.hudObjets(); ETAPES[k](F(), true); }
  const point = n => { F().pt = n; instant = JSON.stringify(F()); JEU.sauver(); };
  const suite = k => { delete F().pt; return JEU.chapitre(k, () => aller(k)); };
  const lister = (t, L) => { const R = L.filter(q => !q[0]).map(q => q[1]); objectif(!t && R.length === 1 ? R[0] : [t, ...R.map(q => '· ' + q)].filter(Boolean).join('\n')); };

  // ------------------------------------------------------------ conversations du jour
  function sujet(n) {
    const f = F(), k = etat.etape, note = (c, q) => () => { f[c] = 1; q && q(); avancee(); }; if (etat.nuit || k > 10) return null;
    if (n === 'radovan') return k === 0 ? null : k < 3 ? [TX.radovan1] : k === 5 ? (f.r2 ? null : [[...(f.milos_mort ? TX.radovan2_mort : TX.radovan2_vif), ...TX.radovan2], note('r2')]) : k === 8 ? (f.r3 ? [TX.radovan3b] : [[...(f.ruza_mort ? TX.radovan3_mort : TX.radovan3_vif), ...(f.ruza_mort && f.pendue ? TX.radovan3_reste : []), ...TX.radovan3], note('r3')]) : k === 10 ? (f.r4 ? [TX.radovan4b] : [TX.radovan4, note('r4')]) : null;
    if (n === 'stana') return k === 1 ? (f.t_stana ? null : [TX.stana1, note('t_stana')]) : k === 5 ? (f.liste ? [TX.stana2b] : f.r2 ? [TX.stana2, () => lireDoc('liste1', () => { f.liste = 1; dire(DI.ordre); avancee(); })] : null) : k === 8 && f.r3 ? (f.s3 ? [TX.stana3b] : [TX.stana3, note('s3')]) : k === 10 ? (f.s4 ? [f.stana_part ? TX.stana4b_part : TX.stana4b_reste] : [TX.stana4, note('s4')]) : null;
    if (n === 'teodor') return k === 1 ? (f.t_teodor ? [TX.teodor1b] : [TX.teodor1, note('t_teodor')]) : k === 5 ? (f.aub ? null : [TX.teodor2, note('aub')]) : null;
    if (n === 'milos') return k === 1 ? (f.t_milos ? [TX.milos1b] : [TX.milos1, note('t_milos')]) : k === 5 || k === 8 ? [TX.milos1b.slice(0, 1)] : null;
    if (n === 'ruza') return k === 1 || k === 2 ? (f.v_ruza ? [TX.ruza1b] : [TX.ruza1, note('v_ruza')]) : k === 5 ? (f.mil === undefined ? [TX.ruza2, () => { f.mil = 3; N.sac_mil.visible = false; dire(DI.mil); avancee(); }] : [TX.ruza2b]) : null;
    if (n === 'jovan') {
      if (k === 1 || k === 2) return f.v_jovan ? [TX.jovan1b] : [TX.jovan1, note('v_jovan')]; if (k === 5) return f.j2 ? null : [TX.jovan2, note('j2')]; if (k === 8) return f.r3 && !f.j3 ? [TX.jovan3, note('j3')] : null;
      if (k === 10) { if (f.brule) return [TX.jovan4b]; return [f.j4 ? [] : TX.jovan4, bruler]; }
    }
    return null;
  }
  // tout ce que Petar a laissé, au feu
  async function bruler() {
    const f = F(); f.j4 = 1; if (f.liste2) { await parler(TX.jovan4_lanterne, qui()); if (!f.brule_lanterne) return avancee(); if (f.souliers) await parler(TX.jovan4_souliers, qui()); f.brule_reste = 1; } else { await parler(TX.jovan4_rien, qui()); if (!f.brule_reste) return avancee(); if (f.souliers) await parler(TX.jovan4_souliers, qui()); }
    f.brule = 1; if (f.brule_lanterne) { J.lanterne = J.allumee = false; } Son.jouer('allumette', { v: .8, t: .5, p: PT.feu_forge.p }); Monde.feu('feu_forge', PT.feu_forge.p, 4.6, { c: 0x86b8ff, r: 12, vif: 2 }); JEU.voir(JEU.capVers(PT.feu_forge.p[0], PT.feu_forge.p[2]), -.1, 3, 4); dire([...DI.brule, ...(f.brule_lanterne ? [DI.brule_nuit] : [])]); dans(9, () => foyer('forge', 2.4)); avancee();
  }

  // ------------------------------------------------------------ où en est-on ? objectifs et fins de journée
  function avancee() {
    const f = F(), k = etat.etape; JEU.hudObjets();
    if (k === 1) {
      const n = (f.t_stana || 0) + (f.t_teodor || 0) + (f.t_milos || 0); JEU.heureVers(.28 * n, 12); if (n < 3) { lister(OB.temoins, [[f.t_stana, OB.t_stana], [f.t_teodor, OB.t_teodor], [f.t_milos, OB.t_milos]]); } else { dire(DI.soir); enchainer(2); }
    }
    if (k === 5) {
      if (!f.r2) return objectif(OB.radovan); if (f.pendue) { JEU.heureVers(1, 14); dire(DI.soir.split('.')[0] + '.'); return objectif(OB.rentrer); }
      if (f.branche) lister(f.liste && f.mil !== undefined && f.tombe ? '' : 'Avant ce soir', [[f.tombe, OB.tombe], [f.mil !== undefined, OB.ruza], [f.liste, OB.liste], [f.pendue, OB.pendre]]); else lister('Avant ce soir', [[f.tombe, OB.tombe], [f.mil !== undefined, OB.ruza], [f.liste, OB.liste], [!f.aub, OB.branche]]);
      JEU.heureVers(.05 + .12 * ((f.tombe ? 1 : 0) + (f.liste ? 1 : 0) + (f.mil !== undefined ? 1 : 0) + (f.branche ? 1 : 0)), 12);
    }
    if (k === 8) {
      if (!f.r3) return objectif(OB.radovan); const fini = f.corde_ok && f.cierges && f.s3; if (fini) { JEU.heureVers(1.1, 14); return lister(OB.soir, [[!f.aveu || f.souliers, OB.dalle]]); }
      lister('Avant la nuit', [[f.corde, OB.corde], [!f.corde || f.corde_ok, OB.nouer], [f.cierges, OB.cierges], [f.s3, OB.stana], [!f.aveu || f.souliers, OB.dalle]]); JEU.heureVers(.1 + .2 * ((f.corde_ok ? 1 : 0) + (f.cierges ? 1 : 0) + (f.s3 ? 1 : 0)), 12);
    }
    if (k === 10) { if (!f.r4) return objectif(OB.radovan); lister('', [[f.s4, OB.stana2], [f.brule, OB.jovan], [f.souliers, OB.dalle], [!f.s4, OB.nuit4]]); if (f.s4) JEU.heureVers(1, 14); }
  }

  // ------------------------------------------------------------ petits gestes
  function sonner(v = 1) { cl = { t: 0, v }; Son.jouer('cloche', { v, p: PT.cloche_haut.p, dist: 16, roll: .6, r: .4 }); }
  function carnet() {
    const f = F(), n = TXT.notes; lireDoc('carnet', () => { f.carnet = 1; dire(DI.notes); dans(3.2, () => suite(3)); }, [n.base, n.stana, n.teodor, n.milos, ...(f.v_jovan ? [n.jovan] : []), ...(f.v_ruza ? [n.ruza] : []), n.fin]);
  }
  function prendreCorde() {                               // le manteau, au fond de la grange, tombe au mauvais moment
    F().corde = 1; S.corde.visible = false; Son.jouer('drap', { v: .5 }); dire(DI.corde); avancee(); const o = N.manteau; let v = 0; passage(() => loin(PT.manteau_grange.p[0], PT.manteau_grange.p[2]) > 1.4 || JEU.vueSur(PT.manteau_grange.p) < .5, () => { Son.jouer('craque', { v: .9, p: PT.manteau_grange.p, dist: 2 }); Son.jouer('choc', { v: .45, t: 1.5 }); JEU.trembler(.7); JEU.peur(.7); suivi(dt => { v += dt * 9; o.position.y -= v * dt; o.rotation.x += dt * 1.5; if (o.position.y < sol(o.position.x, o.position.z - .3) + .16) { o.rotation.x = -PI / 2 + .1; o.position.y = sol(o.position.x, o.position.z) + .16; Son.jouer('drap', { v: .8, p: PT.manteau_grange.p }); return 1; } }); dans(1.6, () => dire(DI.chat, { vite: true })); });
  }
  function ouvrirDalle(net) { const o = N.dalle, p = INIT.dalle.p; if (net) { o.position.set(p.x + .42, p.y + .10, p.z + .22); o.rotation.set(.0, INIT.dalle.r.y + .25, .16); return; } let T = 0; Son.jouer('gratte', { v: .6, t: .5, p: PT.dalle.p }); suivi(dt => { T = Math.min(1, T + dt / 1.6); const k = T * T * (3 - 2 * T); o.position.set(p.x + .42 * k, p.y + .10 * Math.sin(k * 1.6), p.z + .22 * k); o.rotation.set(0, INIT.dalle.r.y + .25 * k, .16 * k); if (T >= 1) return 1; }); }
  function leverDalle() { F().dalle = 1; dire(DI.dalle); met(N.souliers, PT.dalle.p[0], PT.dalle.p[1] - .02, PT.dalle.p[2], .4); ouvrirDalle(); }
  function prendreSouliers() { F().souliers = 1; N.souliers.visible = false; Son.jouer('drap', { v: .5 }); dire(DI.souliers); dans(3.4, () => lireDoc('liste2', () => { F().liste2 = 1; dire(DI.ma_lanterne); JEU.peur(.8); avancee(); })); }

  // ------------------------------------------------------------ règles des portes selon l'étape
  const dedansDe = d => (J.p.x - d.c[0]) * d.ded[0] + (J.p.z - d.c[2]) * d.ded[1] > 0;
  function porteDit(n, d, m) {
    const f = F(), k = etat.etape, ici = dedansDe(d);
    if (k === 5 && f.branche && !f.pendue && !ici && ['porte_ruza', 'porte_forge', 'porte_logis'].includes(n) && !d.but) return 'Ouvrir, ou accrocher l’aubépine';
    if (n === 'porte_eglise') { if (k === 6 && !f.vu) return 'Ouvrir'; if (k === 6 && !ici) return 'Frapper'; if (k === 7 && f.mise) return null; if (k === 7 && ici && !d.but && J.porte) return 'Barrer avec la poutre'; if (k === 7 && ici && !d.but) return 'Ouvrir'; if (k === 8 && f.corde_ok && f.cierges && f.s3 && !ici) return 'Entrer pour la nuit'; if (k === 9) return null; }
    if (d.cassee && !d.but) return null;
    if (d.cassee && d.but) return null;
  }
  function porteFait(n, d, m) {
    const f = F(), k = etat.etape, ici = dedansDe(d);
    if (k === 5 && f.branche && !f.pendue && !ici && ['porte_ruza', 'porte_forge', 'porte_logis'].includes(n) && !d.but) { (async () => { J.fige = true; const c = await JEU.choisir(['Ouvrir la porte.', 'Accrocher la branche ici. Il n’y en a qu’une.']); J.fige = false; if (!c) return porte(n, true, {}); f.pendue = m; accrocher(m); Son.jouer('craque', { v: .5, t: 1.6 }); dire(DI.pendue); avancee(); })(); return true; }
    if (n === 'porte_eglise') {
      if (k === 6) { if (f.vu) frapperEglise(); else { Son.jouer('coup', { v: .5, t: 1.3, p: d.c }); dire(DI.ferme_dedans, { vite: true }); } return true; }
      if (k === 7 && ici && !d.but && J.porte) { f.mise = 1; J.porte = null; JEU.hudObjets(); barrerEglise(); Son.jouer('coup', { v: .9, t: .8, p: d.c }); JEU.trembler(.3); dire(DI.tient); assaut(); return true; }
      if (k === 8 && f.corde_ok && f.cierges && f.s3 && !ici) { suite(9); return true; }
    }
    if (k === 3 && !S.passe) { dire(DI.pas_encore, { vite: true }); return true; }
    return false;
  }
  function porteFermee(n, barre) { if (barre && etat.etape === 2) dans(.7, () => { const a = PORTES.porte_logis.barree || PORTES.porte_logis.barrera, b = PORTES.porte_logis_ar.barree || PORTES.porte_logis_ar.barrera; if (a && b && J.zone === 'logis') { if (!F().barre) { F().barre = 1; dire(DI.barre); objectif(OB.carnet); } } else if (J.zone === 'logis') dire([DI.barre, DI.deux]); }); }
  const verrou = (n, m) => etat.nuit && ['kmet', 'stana', 'ruza', 'milos'].includes(m) && !maisonVide(m) || (etat.etape === 9);
  // en pleine nuit, il va d'un point à l'autre ; ceux des maisons le font frapper aux portes
  const RONDE = [[-34, 0], [-26, 0], [-18, 1], [-9, 1], [0, 1], [8, 1], [16, 0], [24, 0], [33, 0], [41, 0], [-2, 14], [0, 25], [-1, 34], [3, -12], [1.5, -22], [3.2, -32], [5, -39], [-30, 9], [-24, -6], [-14.5, 16.5], [27, -9], [17, -17], [12, 17], [37, -4], [-38, 6], [-18.7, -12], [15.6, -11], [17.5, 11], [-17, 11]];
  const rondes = () => etat.ronde || RONDE;

  // ------------------------------------------------------------ le mort, joué en direct
  const libre = () => { E.scene = () => { }; };
  async function cogner(n, v = 1, r = .85) { const p = PORTES[n], e = Mort.etre; libre(); E.cap = Math.atan2(p.c[0] - E.p.x, p.c[2] - E.p.z); e.pose = 'mort_frappe'; for (let i = 0; i < 3; i++) { e.coup = 1; Son.jouer('coup', { v, p: p.c, r: .35, dist: 4 }); dans(.16, () => e.coup = 0); if (loin(p.c[0], p.c[2]) < 7) JEU.trembler(.12); await attendre(r); } e.pose = 'mort_debout'; }
  async function forcer(n, coups, r) { const p = PORTES[n], e = Mort.etre; libre(); E.cap = Math.atan2(p.c[0] - E.p.x, p.c[2] - E.p.z); e.pose = 'mort_force'; for (let i = 0; i < coups; i++) { e.coup = 1; Son.jouer('coup', { v: 1, t: .72, p: p.c, r: .4, dist: 5 }); Son.jouer('craque', { v: .8, p: p.c, d: .08, dist: 3 }); JEU.trembler(loin(p.c[0], p.c[2]) < 9 ? .4 : .1); dans(.25, () => e.coup = 0); await attendre(r); } p.barree = false; p.cassee = true; Son.jouer('bris', { v: 1, p: p.c, r: .5, dist: 5 }); porte(n, true, { claque: true, lui: 1 }); }
  const calme = () => !E.actif || E.etat === 'absent' || /patrouille|retrait|compte/.test(E.etat);

  // ============================================================ les étapes
  const ETAPES = [
    // 0. L'arrivée : la rue vide, le puits, la lanterne
    f => {
      JEU.placer(PT.depart.p[0], PT.depart.p[2], -PI / 2); objectif(OB.puits); passage(() => J.p.x > -48, () => dire(DI.route)); passage(() => J.p.x > -18, () => dire(DI.place));
      passage(() => loin(PT.kmet.p[0], PT.kmet.p[2]) < 4.4, async () => { await parler(TX.radovan0, qui()); J.lanterne = true; Son.jouer('loquet', { v: .5, t: 1.4 }); dire(DI.lanterne); enchainer(1); dans(5, () => conseil('lanterne')); });
    },
    // 1. Les témoins
    (f, s) => { if (!s) JEU.placer(1.5, 3.4, JEU.capVers(3, 2)); if (!s) JEU.placer(1.2, 3.2, -PI / 2); passage(() => J.p.z < -36 && J.p.x < -3, () => dire(DI.croix)); avancee(); },
    // 2. Le premier soir : barrer, écrire
    (f, s) => { etat.barrer = true; if (!s) JEU.placer(-9, 2, PI / 2); else JEU.heureVers(1, 16); objectif(OB.rentrer); passage(() => J.zone === 'logis', () => { objectif(OB.barrer); JEU.heureVers(1.6, 40); }); },
    nuit1a, nuit1b,
    // 5. Deuxième jour
    f => { JEU.placer(PT.reveil.p[0], PT.reveil.p[2], JEU.capVersDe(PT.reveil.p[0], PT.reveil.p[2], -15.4, 8.3)); avancee(); passage(() => f.pendue && J.zone === 'logis', () => { dire(DI.soir); suite(6); f.ruza_mort = f.pendue === 'ruza' ? 0 : 1; }); },
    nuit2a, nuit2b,
    // 8. Troisième jour
    f => { JEU.placer(17.6, -45, PI / 2); avancee(); porte('porte_eglise', true, { muet: true }); },
    siege,
    // 10. Quatrième jour. À partir d'ici, on peut rejouer pour voir une autre fin.
    f => { JEU.ecrire('nuit4', { etape: 10, f: JSON.parse(JSON.stringify(f)) }); JEU.placer(15.6, -45, PI / 2); porte('porte_eglise', true, { muet: true }); avancee(); },
    nuit4a, nuit4b, aube, bureau,
  ];

  // 3. Trois coups à la porte
  async function nuit1a(f) {
    const R = PT.reveil.p; JEU.placer(R[0], R[2], JEU.capVersDe(R[0], R[2], -15.4, 8.3)); PORTES.porte_logis.barree = PORTES.porte_logis_ar.barree = true; delete f.ouvre;
    if (f.pt !== 'b') { await attendre(2.6); dire(DI.n1[0]); await attendre(3); etat.silence = true; await attendre(3); dire(DI.n1[1]); await attendre(2.5); Mort.apparaitre(-15.4, -7, 'scene', 0); E.scene = () => { }; const m = Mort.mener([[-15.4, 7.0]], 1.05); await attendre(4.5); dire(DI.pas); await m; await attendre(1.6); point('b'); }
    else { etat.silence = true; Mort.apparaitre(-15.4, 7.0, 'scene', 0); libre(); await attendre(2); }
    await cogner('porte_logis'); await attendre(3.2); await cogner('porte_logis', 1, .7); await attendre(1.4); VOIX.n = 'porte_logis';
    const c = await parler(TX.porte1, qui());
    if (c === 'ouvre') { porte('porte_logis', true, { vit: 3 }); await attendre(.45); return JEU.prise(); }
    if (c === 'invite') { f.invite = 1; await attendre(1); await cogner('porte_logis', 1, .5); } else await attendre(2.4);
    // la fenêtre
    const W = [-18.9, 1.62, 8.27]; await Mort.mener([[-18.9, 7.62]], 1.1); libre(); E.cap = 0; Mort.etre.pose = 'mort_debout'; Mort.etre.regard = J.tete; Gens.lueur.value = .10; dire(DI.fenetre); let T = 0; const ampoule = V(-18.9, 2.0, 7.0); lum.aux.position.copy(ampoule); lum.aux.color.setHex(0x8fb0c8); JEU.aux(.35);
    await suivi(dt => { T += dt; if (T > 9 || (T > 1.2 && JEU.vueSur(W) < .28 && loin(W[0], W[2]) < 6)) return 1; }); Son.jouer('choc', { v: .5 }); JEU.trembler(.7); JEU.peur(.8); Son.jouer('coup', { v: 1, t: 1.5, p: W, dist: 4 }); await attendre(1.1); JEU.aux(0); Gens.lueur.value = 0; Mort.etre.regard = null;
    await Mort.mener([[-14.4, 14.35]], 2.3); await attendre(.5); objectif(OB.cacher); dire(DI.arriere); conseil('accroupi'); await forcer('porte_logis_ar', f.invite ? dif(7, 5, 4) : dif(9, 7, 5), 1.45);
    await attendre(.7); S.passe = true; if (!J.cache) { E.scene = null; Mort.traquer(); } else { await Mort.mener([[-14.6, 12.2]], 1.0); E.scene = null; E.fait = null; E.T = 0; Mort.etat('fouille'); }
    E.ronde = [[-14.4, 19], [-27, 19], [-37, 10]]; await suivi(() => E.etat === 'patrouille' && JEU.zoneDe(E.p.x, E.p.z) !== 'logis' && E.d > 5 ? 1 : undefined); E.scene = null; let T3 = 0; await suivi(dt => (T3 += dt) > 16 || E.d > 11 || !E.actif ? 1 : undefined);
    Mort.partir(); objectif(''); dire([DI.parti]); await attendre(3); etat.silence = false; dire(DI.traces); await attendre(4.5); enchainer(4);
  }

  // 4. Le cri de Miloš : la cloche, ou lui
  async function nuit1b(f, s) {
    if (!s) { JEU.placer(-17.4, 10.6, JEU.capVersDe(-17.4, 10.6, -15.4, 8.3)); const p = PORTES.porte_logis_ar; p.cassee = true; porte('porte_logis_ar', true, { muet: true }); PORTES.porte_logis.barree = true; }
    S.passe = true; for (const n of ['porte_milos', 'porte_milos_ar']) PORTES[n].barree = false; PORTES.porte_milos.cassee = true; porte('porte_milos', true, { muet: true }); PORTES.porte_milos.cassee = false; delete f.cloche; delete f.milos_mort; delete f.milos_vit;
    Monde.eteindre('feu_milos'); Monde.feu('feu_milos', PT.feu_milos.p, .9, { fl: FOY.map(q => [q[0] * .5, ...q.slice(1)]) }); allonger('milos', PT.lit_milos.p); Mort.apparaitre(-11.2, 40.2, 'scene', -PI / 2); E.scene = () => { Mort.etre.pose = 'mort_compte'; }; E.muetNuit = E.muet = true;
    const cri = v => Son.jouer('cri', { v, p: [-10, 1.6, 38.5], dist: 26, roll: .5, r: .55 }), t0 = JEU.t, D = dif(130, 85, 68); await attendre(.6); cri(1); dire(DI.cri); objectif(OB.cri); JEU.peur(.6); let tc = JEU.t + 11, vu = false; S.t0 = t0; S.D = D;
    let ch = 0; const surpris = dt => { ch = J.zone === 'milos' ? ch + (dt || 0) : 0; return ch > 2.6 || (loin(-9, 39) < 6.2 && Chemins.voit([J.tete.x, J.tete.y, J.tete.z], [-11, 1.4, 40])); };   // on le voit, ou l'on reste trop longtemps dans la pièce à côté
    const r = await suivi(dt => { if (JEU.t > tc && !f.cloche) { tc = JEU.t + 10 + Math.random() * 4; cri(.9); } if (f.cloche) return 'cloche'; if (surpris(dt)) return 'vu'; if (JEU.t - t0 > D) return 'tard'; });
    if (r === 'cloche') { f.milos_vit = 1; dire(DI.cloche); Mort.partir(); E.muetNuit = E.muet = false; await attendre(4); return voirMilos(f); }
    if (r === 'tard') { f.milos_mort = 1; objectif(OB.voir_milos); const q = await suivi(dt => f.cloche ? 'cloche' : surpris(dt) ? 'vu' : undefined); if (q === 'cloche') { Mort.partir(); E.muetNuit = E.muet = false; dire(DI.cloche); return voirMilos(f); } }
    f.milos_mort = 1; J.souffle = 1; J.essouffle = false; G.milos.pose = 'gisant'; G.milos.fige = true; E.muetNuit = E.muet = false; Son.jouer('choc', { v: .5, t: .8 }); JEU.peur(1); await attendre(.9); const e = Mort.etre; E.scene = () => { e.pose = 'mort_debout'; e.regard = J.tete; E.cap = Math.atan2(J.p.x - E.p.x, J.p.z - E.p.z); }; await attendre(dif(2.6, 1.8, 1.3)); E.scene = null; E.frein = .84; Mort.traquer(); objectif(OB.retour); rentrerNuit1();   // repu, il court moins vite
  }
  function allonger(n, p, cap = 0) { place(n, p[0], p[2], cap, 'couche', p[1] - .13); }
  function sonnerNuit() { const f = F(); f.cloche = 1; sonner(1); dans(1.9, () => sonner(1)); dans(3.8, () => sonner(.9)); JEU.trembler(.2); }
  async function voirMilos(f) {
    objectif(OB.voir_milos); if (f.milos_vit) place('milos', -8.6, 38.4, [-7.7, 36.6], 'effroi'); await suivi(() => J.zone === 'milos' ? 1 : undefined);
    if (f.milos_vit) { G.milos.pose = 'debout'; await parler(TX.milos_sauve, qui()); } else { G.milos.pose = 'gisant'; dire([...DI.milos_mort, DI.milos_mort2]); await attendre(6); }
    Mort.apparaitre(0, 12, 'patrouille', 0); objectif(OB.retour); conseil('grillons'); rentrerNuit1();
  }
  async function rentrerNuit1() { etat.ronde = [[-2, 6], [0, 14], [0, 24], [-8, 12], [-20, 2], [6, 2], [-1, 31], [-9, 1]]; dans(9, () => conseil('accroupi')); let T = 0; await suivi(dt => { T = J.zone === 'logis' && calme() ? T + dt : 0; if (T > 1.5) return 1; }); S.dormir = true; objectif(OB.dormir); }

  // 6. La lumière au cimetière
  async function nuit2a(f, s) {
    const R = PT.reveil.p, lp = [-13.1, sol(-13.1, -48.9), -48.9]; met(S.lampe, ...lp); Monde.feu('lampe', [lp[0], lp[1] + .25, lp[2]], 1.5, { c: 0xff9440, r: 9, fl: [.09, 0, -.17, 0, .6] }); met(N.chapeau, 2.6, sol(2.6, -44.6), -44.6, 1); N.corde_cloche.visible = false; PORTES.porte_eglise.barree = true;
    if (f.pt === 'b') { JEU.placer(-13.4, -47.6, 0); f.vu = 1; } else {
      JEU.placer(R[0], R[2], JEU.capVersDe(R[0], R[2], -15.4, 8.3)); PORTES.porte_logis.barree = PORTES.porte_logis_ar.barree = true; const bec = d => dans(d, () => Son.jouer('pelle', { v: .9, p: [-15, 6, -50], dist: 30, roll: .45, r: .5 })); bec(2); bec(4); bec(6.2); await attendre(6.5); dire(DI.lumiere); objectif(OB.lumiere); let tb = JEU.t + 6;
      etat.ronde = [[8, 1], [16, 0], [24, 0], [33, 0], [41, 0], [-2, 14], [0, 25], [27, -9], [12, 17], [37, -4], [15.6, -11], [-9, 1]]; Mort.apparaitre(24, 0, 'patrouille', PI); E.loin = 30; conseil('mil', { d: 8 });
      await suivi(() => { if (JEU.t > tb && loin(-15, -50) > 16) { tb = JEU.t + 5; bec(0); } return loin(-15, -50) < 3.6 ? 1 : undefined; }); f.vu = 1; point('b');
    }
    E.loin = 0; etat.ronde = [[1, -45], [-9, -46], [4, -38], [-19, -45], [6, -47]]; JEU.voir(JEU.capVers(-15, -50.5), -.85, 3, 2.6); dire(DI.cercueil); JEU.peur(.7); lum.aux.position.set(-14.6, ZF + .7, -49.7); lum.aux.color.setHex(0xffb070); JEU.aux(.55); dans(9, () => JEU.aux(0)); await attendre(3); Son.jouer('bris', { v: .8, p: [13, 6.5, -45], dist: 14, roll: .5, r: .5 }); Son.jouer('cloche', { v: .25, t: .9, p: PT.cloche_haut.p, dist: 12 }); await attendre(2.4); dire(DI.corde_coupee); objectif(OB.eglise); Mort.apparaitre(4.4, -31, 'patrouille', PI); E.pauseT = 0;
  }
  async function frapperEglise() {
    if (S.ouvre) return; S.ouvre = true; const p = PORTES.porte_eglise; Son.jouer('coup', { v: .7, t: 1.25, p: p.c }); dans(.4, () => Son.jouer('coup', { v: .7, t: 1.25, p: p.c })); await attendre(.9); J.invisible = true; place('radovan', 15.2, -44.2, [13.6, -45], 'effroi'); VOIX.n = 'porte_eglise';
    await parler(TX.eglise2, qui()); Mort.repousser([-9, -46], 0); porte('porte_eglise', true, { vit: 3 }); await suivi(() => J.zone === 'eglise' && J.p.x > 14.6 ? 1 : undefined); J.fige = true; porte('porte_eglise', false, { vit: 3 }); G.radovan.pose = 'debout'; G.radovan.vers(J.p.x, J.p.z); await attendre(.6); await parler(TX.eglise2b, qui()); J.invisible = false; Mort.partir(); enchainer(7);
  }

  // 7. La poutre, puis la porte à tenir jusqu'au coq
  async function nuit2b(f, s) {
    N.corde_cloche.visible = false; PORTES.porte_eglise.barree = false; const c = PT.sieges[4]; place('radovan', c[0], c[2], PI / 2, 'assis', sol(18.3, -45)); met(N.chapeau, 2.6, sol(2.6, -44.6), -44.6, 1); if (!s) JEU.placer(16, -45, PI / 2);
    if (f.pt === 'b' || f.mise) { f.mise = 1; barrerEglise(); return assaut(); }
    objectif(OB.poutre); await suivi(() => J.zone !== 'eglise' ? 1 : undefined); Mort.apparaitre(3.5, -13, 'patrouille', 0); E.loin = 0; E.interdites.add('porte_eglise'); etat.ronde = null; dans(4, () => conseil('grillons'));
  }
  // agir sans rien viser, avec la poutre : la poser
  function poser() { if (!J.porte || etat.etape !== 7) return false; const a = JEU.avant(), x = J.p.x + a.x * .5, z = J.p.z + a.z * .5; J.porte = null; N.poutre.visible = true; N.poutre.position.set(J.p.x, sol(J.p.x, J.p.z) + .08, J.p.z); Son.jouer('coup', { v: .5, t: 1.2 }); Mort.entendre(x, z, 6); objectif(OB.rapporter); JEU.hudObjets(); return true; }
  async function assaut() {
    const f = F(), p = PORTES.porte_eglise; Mort.partir(); point('b'); etat.silence = true; await attendre(3); Mort.apparaitre(9, -45, 'scene', PI / 2); await Mort.mener([[12.7, -45]], 1.2); await cogner('porte_eglise'); await attendre(2.4); objectif(OB.tenir); S.tient = true; conseil('retenir', { d: 9 }); let force = 1; const e = Mort.etre; libre(); e.pose = 'mort_force';
    const n = dif(12, 15, 17); for (let i = 0; i < n; i++) {
      await attendre(Math.max(.75, 1.7 - i * .06) * (.8 + Math.random() * .4)); const tenu = JEU.tientAgir() && loin(p.c[0], p.c[2]) < 2.7; e.coup = 1; dans(.2, () => e.coup = 0); Son.jouer('coup', { v: 1, t: .66 + Math.random() * .1, p: p.c, r: .5, dist: 6 }); Son.jouer('craque', { v: tenu ? .4 : 1, p: p.c, d: .06 }); JEU.trembler(tenu ? .25 : .7); JEU.peur(.5);
      force -= tenu ? dif(.02, .035, .045) : dif(.12, .17, .21); JEU.jauge(Math.max(.02, Math.min(.999, force))); if (force <= 0) { S.tient = false; p.cassee = true; Son.jouer('bris', { v: 1, p: p.c, r: .5 }); N.poutre.visible = false; porte('porte_eglise', true, { claque: true, lui: 1 }); await attendre(.35); JEU.jauge(0); return JEU.prise(); }
    }
    S.tient = false; JEU.jauge(0); await attendre(2.2); Son.jouer('coq', { v: .8, p: [2, 3, 2], dist: 40, roll: .4, r: .5 }); JEU.heureVers(3, 9); await attendre(2.6); etat.silence = false; Mort.partir(); dire(DI.coq); objectif(''); await attendre(5.5); suite(8);
  }

  // 9. Le siège : quatre volets, puis un drap de trop
  const dedans = f => ['radovan', 'stana', 'teodor', 'jovan', ...(f.ruza_mort ? [] : ['ruza']), ...(f.milos_mort ? [] : ['milos'])];
  async function siege(f) {
    const L = dedans(f), C = [[20.9, -45.0], [20.2, -46.2], [22.3, -44.25], [20.0, -43.6], [18.4, -45.4], [18.5, -44.5]]; barrerEglise(); N.corde_cloche.visible = true; etat.barrer = false; etat.cachettes = false; S.lum = 1;
    if (f.pt !== 'b' && f.pt !== 'c') {
      JEU.placer(17.2, -45, -PI / 2); L.forEach((n, i) => place(n, C[n === 'teodor' ? 2 : i > 2 ? i : [0, 1, 0][i]][0], C[n === 'teodor' ? 2 : i > 2 ? i : [0, 1, 0][i]][1], [17.2, -45], n === 'stana' ? 'mains_jointes' : 'debout')); G.jovan.pose = 'bras_croises'; await attendre(2.5); await parler(TX.soir3, qui()); J.fige = true; JEU.noir(1, 3); await attendre(1.6); J.fige = false; point('b');
    }
    for (const n of L) G[n].visible = false; Monde.heure(2);
    if (f.pt !== 'c') {
      asseoir(L.length, 0); JEU.placer(19.9, -45, -PI / 2); JEU.noir(0, 1.6); Son.boucle('gusle', 0, .5); objectif(OB.volets); conseil('retenir', { d: 9 }); etat.silence = true; await attendre(3.5); S.siege = true; cierges(.7); let der = 0, vies = 3; const n = dif(7, 9, 11); Mort.apparaitre(18.1, -52, 'scene', 0); libre(); E.muet = true;
      for (let i = 0; i < n; i++) {
        let v; do v = 1 + Math.floor(Math.random() * 4); while (v === der); der = v; await attendre(1.6 + Math.random() * 1.8 - i * .06); const p = PT['volet_' + v], o = N['volet_' + v], [dx, dz] = p.dehors; Mort.apparaitre(dx, dz, 'scene', Math.atan2(p.p[0] - dx, p.p[2] - dz)); libre(); Mort.etre.pose = 'mort_force'; Mort.etre.regard = J.tete; Son.suivre('volet', 'gratte', p.p, 1.3, .1, { dist: 2.4 });
        const T0 = (6.8 - 2.4 * i / n) * dif(1.4, 1, .86); let T = 0, tenu = 0; dans(.45, () => { const a = JEU.ecart(JEU.capVers(p.p[0], p.p[2]), J.yaw); dire('R: ' + (Math.abs(a) < .7 ? 'Devant vous !' : Math.abs(a) > 2.3 ? 'Derrière vous !' : a > 0 ? 'À gauche !' : 'À droite !'), { vite: true, d: 1 }); });
        const r = await suivi(dt => { T += dt; const m = JEU.tientAgir() && loin(p.p[0], p.p[2]) < 2.2 && JEU.vueSur(p.p) < 1.1; tenu = m ? tenu + dt : Math.max(0, tenu - dt); JEU.jauge(tenu ? Math.min(.99, tenu / 1.25) : 0); o.rotation.y = p.ouv * (.03 + .24 * T / T0) * (.7 + .3 * Math.sin(T * 34)) * (m ? .3 : 1); Mort.etre.coup = .5 + .5 * Math.sin(T * 9); if (tenu > 1.25) return 'tenu'; if (T > T0) return 'passe'; });
        JEU.jauge(0); Son.suivre('volet', 'gratte', null, 0, .15);
        if (r === 'tenu') { o.rotation.y = 0; Son.jouer('coup', { v: .9, t: 1.3, p: p.p }); if (i === n - 1) break; continue; }
        vies--; o.rotation.y = p.ouv * .82; Son.jouer('bris', { v: .7, t: 1.3, p: p.p, dist: 4 }); Son.jouer('choc', { v: .7 }); JEU.trembler(1); JEU.peur(1); const e = Mort.etre, a = Math.atan2(p.p[0] - dx, p.p[2] - dz); E.libre = true; e.pose = 'mort_saute'; e.gueule = .4; e.poser([dx + (p.p[0] - dx) * .66, sol(dx, dz) + .14, dz + (p.p[2] - dz) * .66], a); e.animer(.2, true); lum.aux.position.set(p.p[0], p.p[1] + .1, p.p[2] - Math.sign(dz - p.p[2]) * .5); lum.aux.color.setHex(0xffb070); JEU.aux(.9); dire(DI.bras, { vite: true });
        S.lum = vies / 3; if (vies > 0) cierges(.25 + .45 * S.lum); await attendre(1.3); E.libre = false; e.gueule = 0; JEU.aux(0); if (!vies) { S.siege = false; cierges(0); return JEU.prise(); } o.rotation.y = 0; Son.jouer('claque', { v: .8, p: p.p });
      }
      S.siege = false; Mort.partir(); for (let i = 1; i < 5; i++) N['volet_' + i].rotation.y = 0; objectif(''); await attendre(3); dire(DI.silence); await attendre(4); point('c');
    } else { JEU.placer(19.9, -45, -PI / 2); etat.silence = true; asseoir(L.length, 0); }
    // les cierges s'éteignent, et quelqu'un s'assied
    cierges(0); lanterneNoire(true); Son.jouer('drap', { v: .8, p: [18, 6, -45] }); dire(DI.noir); await attendre(2.6); for (let i = 0; i < 3; i++) { Son.jouer('pas_nu' + i, { v: 1, p: [15 + i * .9, 5.6, -45 + (i - 1) * .4], r: .4 }); await attendre(.75); } Son.jouer('drap', { v: .7, p: [18, 6, -44] }); asseoir(L.length, 1); await attendre(2.2); Son.jouer('allumette', { v: .7 }); cierges(.55); lanterneNoire(false); dire(DI.rallume); await attendre(2.4);
    S.siege = false; await parler(TX.compter, { T: { tete: o => o.copy(drap(G[S.assis[1]])) } }, { mots: { n: NB[L.length], p: NB[L.length + 1] } }); S.compte = true; objectif(OB.compter); conseil('accroupi', { encore: true });
    const seat = S.nuPlace; Son.suivre('nu', 'souffle', [seat[0], seat[1] + .5, seat[2]], .5, .6, { dist: .8, roll: 2.2, coupe: 1600 }); let dit = {}; suivi(() => { if (!S.compte) return 1; if (J.acc) for (const n of S.assis) { const e = G[n]; if (dit[n] || Math.hypot(e.p.x - J.p.x, e.p.z - J.p.z) > 1.7 || JEU.vueSur([e.p.x + .39, e.p.y - .38, e.p.z]) > .45) continue; dit[n] = 1; dire(n === 'nu' ? DI.pieds_nus : DI.pieds, { vite: true }); if (n === 'nu') JEU.peur(1); } });
  }
  function lanterneNoire(on) { if (on) { S.lan = J.allumee; if (J.allumee) JEU.lanterneSur(false, true); J.lanterne = false; } else { J.lanterne = true; if (S.lan) JEU.lanterneSur(true, true); } }
  function asseoir(n, plus) {                              // n habitants sous leur drap, et peut-être un de plus
    for (const k in G) if (G[k].voile) G[k].visible = false; const P = PT.sieges.map((p, i) => i).sort(() => Math.random() - .5).slice(0, n + plus); S.assis = []; P.forEach((i, j) => { const nu = plus && j === 0, k = nu ? 'nu' : 'v' + i, p = PT.sieges[i], e = place(k, p[0], p[2], PI / 2, 'repos', p[1]); e.t = Math.random() * 30; S.assis.push(k); if (nu) S.nuPlace = p; });
  }
  async function designer(n) {
    if (!S.compte) return; S.compte = false; const f = F(), bon = n === 'nu', e = G.nu, M0 = Mort.etre; J.fige = true; Son.suivre('nu', 'souffle', null, 0, .1); JEU.voir(JEU.capVers(G[n].p.x, G[n].p.z), -.25, 5); await attendre(1.6);
    if (bon) {
      const x = e.p.x, z = e.p.z; Son.jouer('drap', { v: 1, p: [x, 6, z] }); await attendre(.35); e.visible = false; Mort.apparaitre(x + .1, z + .35 * Math.sign(-45 - z || 1), 'scene', Math.atan2(J.p.x - x, J.p.z - z)); E.scene = () => { M0.pose = 'mort_saute'; M0.regard = J.tete; }; M0.gueule = .5; Gens.lueur.value = .15; Son.jouer('choc', { v: 1 }); Son.jouer('cri', { v: .9, t: .55, p: [x, 7, z], r: .5 }); JEU.trembler(1.3); JEU.peur(1); await attendre(1.3); M0.gueule = .2; const p = PORTES.porte_eglise; N.poutre.visible = false; E.interdites.delete('porte_eglise'); Son.jouer('bris', { v: 1, p: p.c, r: .5 }); porte('porte_eglise', true, { claque: true, lui: 1 }); J.invisible = true; Mort.mener([[12, -45], [4, -39]], 6, { pose: 'mort_traque' }); await attendre(2.4); Gens.lueur.value = 0; Mort.partir(); lever(f); await attendre(1.2); J.fige = false; await parler(TX.bon, qui()); f.teodor_mort = 0;
    } else {
      cierges(0); lanterneNoire(true); JEU.noir(1, 12); Son.jouer('drap', { v: 1 }); await attendre(.5); Son.jouer('cri', { v: 1, t: .9, p: [20, 6.5, -44.5], r: .5 }); await attendre(2.2); Son.jouer('bris', { v: 1, p: PORTES.porte_eglise.c, r: .5 }); N.poutre.visible = false; porte('porte_eglise', true, { muet: true }); await attendre(1.4); f.teodor_mort = 1; lever(f); allonger('teodor', [20.6, sol(20, -45) + .02, -45.0], PI / 2); G.teodor.fige = true; cierges(.5); JEU.noir(0, 2); JEU.voir(JEU.capVers(20.6, -45), -.6, 4); await attendre(1.4); J.fige = false; await parler(TX.mauvais, qui());
    }
    etat.silence = false; objectif(''); await attendre(2); suite(10);
  }
  function lever(f) { for (const k in G) if (G[k].voile) G[k].visible = false; const C = [[21.4, -46.1], [22.0, -45.6], [22.3, -44.25], [21.6, -43.7], [17.0, -42.6], [16.4, -47.0]]; dedans(f).forEach((n, i) => { if (n === 'teodor' && f.teodor_mort) return; place(n, C[i][0], C[i][1], [J.p.x, J.p.z], 'effroi'); }); dans(3, () => { for (const n of dedans(f)) if (G[n].pose === 'effroi') G[n].pose = 'debout'; }); }

  // 11. Le maïs, ou les coups chez Stana
  async function nuit4a(f) {
    const R = PT.reveil.p; JEU.placer(R[0], R[2], JEU.capVersDe(R[0], R[2], -15.4, 8.3)); PORTES.porte_logis.barree = PORTES.porte_logis_ar.barree = true;
    if (!f.stana_part) {
      PORTES.porte_stana.barree = false; porte('porte_stana', true, { muet: true }); await attendre(4); etat.silence = true; await attendre(3); for (let i = 0; i < 3; i++) { Son.jouer('coup', { v: .8, p: [15.6, 1.2, -8.7], dist: 22, roll: .5, r: .5 }); await attendre(.85); } dire(DI.trois); objectif(OB.cri2); await attendre(6); dire(DI.parle); allonger('stana', [15.0, sol(15, -11.4) + .03, -11.4], 1.1); G.stana.fige = true; Mort.apparaitre(16.3, -11.6, 'scene', -PI / 2); E.scene = () => { Mort.etre.pose = 'mort_compte'; };
      await suivi(() => J.zone === 'stana' || (loin(15.6, -8.7) < 3.4 && Chemins.voit([J.tete.x, J.tete.y, J.tete.z], [16, 1, -11.4])) ? 1 : undefined); f.stana_morte = 1; J.invisible = true; dire(DI.stana_morte); JEU.peur(.8); await attendre(2.8); E.scene = () => { Mort.etre.pose = 'mort_debout'; Mort.etre.regard = J.tete; E.cap = Math.atan2(J.p.x - E.p.x, J.p.z - E.p.z); }; await attendre(3.2); Mort.etre.regard = null; await Mort.mener([[16.4, -16.5], [11, -17], [7, -9]], 1.3); return enchainer(12);
    }
    if (f.brule_lanterne) J.lanterne = false; const e = place('stana', 24.4, 13.2, [22, 6], 'mains_jointes'); objectif(OB.champ + '\n· Stana attend derrière la forge'); met(N.barque, 4.62, -.56, 57, PI / 2); etat.ronde = [[8, 1], [-2, 14], [0, 25], [-9, 1], [3, -12], [-18, 1]]; Mort.apparaitre(0, 25, 'patrouille', 0); E.loin = 34;
    if (f.pt === 'b') { JEU.placer(23.4, 11.6, JEU.capVersDe(23.4, 11.6, 24.4, 13.2)); } else { await suivi(() => loin(24.4, 13.2) < 3 ? 1 : undefined); await parler(TX.champ0, qui()); point('b'); }
    objectif(OB.champ); E.loin = 0; Mort.apparaitre(40, 34, 'patrouille', 0); etat.ronde = [[40, 34], [30, 38], [24, 29], [27, 20], [35, 24], [18, 38], [12, 42], [34, 14], [22, 36]]; let rt = 0, dit = 0, av = null, i = 0; e.virage = 6; dans(5, () => conseil('grillons'));
    const pret = await suivi(dt => {                          // elle suit, et se baisse quand il approche
      const d = Math.hypot(e.p.x - J.p.x, e.p.z - J.p.z), peur = E.actif && E.etat !== 'absent' && Math.hypot(E.p.x - e.p.x, E.p.z - e.p.z) < 9; if (peur) { e.pose = 'genoux'; av = null; if (!dit && d > 5) { dit = 1; dire(DI.attend, { vite: true }); } } else if (d > 2.3) { if ((rt -= dt) < 0 || !av) { rt = .5; av = Chemins.route(e.p.x, e.p.z, J.p.x, J.p.z); i = 1; } const v = d > 6 ? 3.4 : J.acc ? 1.4 : 2.5; e.pose = v > 2.6 ? 'court' : 'marche'; e.vit = v; let r = v * dt; while (av && r > 0 && i < av.length) { const x = av[i][0] - e.p.x, z = av[i][1] - e.p.z, l = Math.hypot(x, z); if (l < .12) { i++; continue; } const p = Math.min(l, r); e.p.x += x / l * p; e.p.z += z / l * p; r -= p; e.cap = Math.atan2(x, z); } if ((e.pasT = (e.pasT || 0) + v * dt) > .75) { e.pasT = 0; Son.jouer('mais' + (Math.random() * 3 | 0), { v: .25, p: [e.p.x, e.p.y + 1, e.p.z] }); } } else { e.pose = 'debout'; av = null; }
      e.p.y += (sol(e.p.x, e.p.z) - e.p.y) * Math.min(1, dt * 12); if (J.zone === 'ponton' && d < 7) return 1; if (J.zone === 'ponton' && J.p.z > 56 && !peur && d < 14) return 1;
    });
    if (E.etat === 'traque' || E.d < 15) Mort.repousser([10, 41], 0); J.invisible = true; dire(DI.ponton); objectif(''); await marcher(e, [[3.2, 56.6]], 2.2); await parler([...TX.barque, ...(f.souliers && !f.brule_souliers ? TX.barque_s : [])], qui()); J.fige = true; await marcher(e, [[3.5, 57]], 1.2); e.poser([4.62, -.62, 57.2], 0); e.pose = 'assis'; J.fige = false; let T = 0, bx = 4.62; Son.jouer('mais1', { v: .4, t: .5 }); suivi(dt => { T += dt; const v = Math.min(1.5, T * .3); N.barque.position.z += v * dt; N.barque.position.x += v * dt * .25; N.barque.rotation.z = Math.sin(T * 1.3) * .03; e.p.x = N.barque.position.x; e.p.z = N.barque.position.z + .2; if (T > 60) { N.barque.visible = e.visible = false; return 1; } });
    await attendre(6); etat.silence = true; Mort.apparaitre(3.1, 45.6, 'scene', 0); E.scene = () => { Mort.etre.pose = 'mort_debout'; Mort.etre.regard = J.tete; E.cap = Math.atan2(J.p.x - E.p.x, J.p.z - E.p.z); }; await attendre(1.2); JEU.voir(JEU.capVers(3.1, 45.6), 0, 2.2, 2.6); Son.jouer('choc', { v: .35, t: .7 }); JEU.peur(.8); dire(DI.regarde); await attendre(6.5); Mort.etre.regard = null; etat.silence = false; enchainer(12);
  }
  function marcher(e, pts, v = 1.3) { marches = marches.filter(m => m.e !== e); return new Promise(ok => { const R = []; let x = e.p.x, z = e.p.z; for (const q of pts) { const r = Chemins.route(x, z, q[0], q[1]) || [[x, z], q]; R.push(...r.slice(1)); [x, z] = q; } marches.push({ e, R, i: 0, v, ok }); }); }
  function avancerGens(dt) { for (const m of [...marches]) { let r = m.v * dt; const e = m.e; e.pose = m.v > 2.6 ? 'court' : 'marche'; e.vit = m.v; while (r > 0 && m.i < m.R.length) { const x = m.R[m.i][0] - e.p.x, z = m.R[m.i][1] - e.p.z, l = Math.hypot(x, z); if (l < .1) { m.i++; continue; } const p = Math.min(l, r); e.p.x += x / l * p; e.p.z += z / l * p; r -= p; e.cap = Math.atan2(x, z); } e.p.y += (sol(e.p.x, e.p.z) - e.p.y) * Math.min(1, dt * 12); if (m.i >= m.R.length) { marches.splice(marches.indexOf(m), 1); e.pose = 'debout'; m.ok(); } } }

  // 12. Le suivre jusqu'à sa tombe
  async function nuit4b(f, s) {
    fosseOuverte(); J.invisible = false; N.barque.visible = !!(s && f.stana_part); const est = !f.stana_part; if (!s) { est ? JEU.placer(14.2, -4, JEU.capVersDe(14.2, -4, 7, -9)) : JEU.placer(3, 55.5, 0); Mort.apparaitre(est ? 7 : 3.1, est ? -9 : 45.6, 'scene', PI); libre(); await attendre(1.5); } else if (est) { E.scene = () => { Mort.etre.pose = 'mort_debout'; }; }
    dire(DI.suivre); objectif(OB.suivre); if (J.allumee) conseil('lanterne'); else dans(3, () => conseil('accroupi')); const route = est ? [[3.2, -13], [1.6, -23], [3.2, -33], [3.6, -40], [-5, -46], [-12.6, -48.4]] : [[1, 38], [.4, 26], [-2, 14], [0, 3], [3.2, -13], [1.6, -23], [3.2, -33], [3.6, -40], [-5, -46], [-12.6, -48.4]];
    for (let i = 0; i < route.length; i++) {
      await Mort.mener([route[i]], dif(1.25, 1.4, 1.5)); if (E.d > 21 && i < route.length - 1) { Mort.tenir('mort_debout'); let T = 0; await suivi(dt => { T += dt; return E.d < 15 || T > 22 ? 1 : undefined; }); if (E.d > 21) dire(DI.perdu); }
      if (i === route.length - 1 || (i % 2 === 0 && route.length > 7 && i > 5)) continue;
      // il s'arrête, il se retourne
      Mort.tenir('mort_debout'); etat.silence = true; Son.jouer('craque', { v: .5, p: [E.p.x, E.p.y + 1, E.p.z] }); if (i === 0) dire(DI.retourne); await attendre(dif(1.6, 1.15, .9)); const c0 = E.cap, c1 = Math.atan2(J.p.x - E.p.x, J.p.z - E.p.z); let T = 0, vu = 0; Mort.etre.virage = 3;
      const r = await suivi(dt => { T += dt; E.cap = c0 + JEU.ecart(c1, c0) * Math.min(1, T / .7); if (E.voit && T > .6) { vu += dt * (J.allumee || E.d < 6 ? 2 : 1); Mort.etre.regard = J.tete; } if (vu > dif(1.3, .9, .7)) return 'vu'; if (T > 3.6) return 'ok'; }); Mort.etre.virage = 6; Mort.etre.regard = null; etat.silence = false;
      if (r === 'vu') { E.scene = null; Mort.traquer(); await suivi(() => E.etat === 'patrouille' ? 1 : undefined); objectif(OB.suivre); }
    }
    // il se couche, la terre se referme
    J.invisible = true; Mort.tenir('mort_debout'); let T = 0; await suivi(dt => { T += dt; return loin(-15, -50) < 7.5 || T > 45 ? 1 : undefined; }); objectif(''); JEU.voir(JEU.capVers(-15, -50.5), loin(-15, -50) < 9 ? -.24 : -.05, 1.6, 9); const e = Mort.etre, a = V(E.p.x, E.p.y, E.p.z), b = V(-15.05, ZF - 1.45, -50.5); E.libre = true; libre(); e.virage = 2.4; e.vers(-15, -50.5); await attendre(1.4); T = 0; e.pose = 'gisant'; e.doux = 2.2; e.cap = PI / 2;
    await suivi(dt => { T = Math.min(1, T + dt / 3.4); const k = T * T * (3 - 2 * T); e.p.lerpVectors(a, b, k); e.p.y = a.y + (b.y - a.y) * k * k; return T >= 1 ? 1 : undefined; }); const t = N.tertre_peter; t.visible = true; T = 0; for (let i = 0; i < 4; i++) dans(i * 1.3, () => Son.jouer('pelle', { v: .7, t: .55, p: [-15, ZF, -50.5], dist: 6 })); dire(DI.rentre); await suivi(dt => { T = Math.min(1, T + dt / 5.5); t.position.y = ZF - 1.0 * (1 - T); t.scale.set(1, .4 + .6 * T, 1); return T >= 1 ? 1 : undefined; }); N.fosse_ouverte.visible = N.cercueil.visible = false; e.visible = false; e.doux = 7; E.libre = false; Mort.partir();
    await attendre(3); Son.jouer('coq', { v: .8, p: [2, 3, 2], dist: 40, roll: .4, r: .5 }); JEU.heureVers(3, 6); await attendre(4.5); suite(13);
  }

  // 13. L'aube
  async function aube(f) {
    fosseOuverte(); const corps = Mort.etre, yc = ZF - 1.44; corps.poser([-15.05, yc, -50.5], PI / 2); corps.pose = 'gisant'; corps.gueule = .16; corps.visible = true; corps.animer(.1, true); JEU.placer(-15.1, -49.25, 0, -.3); JEU.bord = (x, z) => Math.hypot(x + 15, z + 48.2) < 1.9; J.lanterne = false; J.invisible = true; objectif('');
    const P = [['radovan', -13.0, -49.5], ['pope', -17.2, -49.6], ['jovan', -12.7, -50.9], ...(f.teodor_mort ? [] : [['teodor', -17.6, -50.8]]), ...(f.ruza_mort ? [] : [['ruza', -12.2, -48.5]]), ...(f.milos_mort ? [] : [['milos', -18.1, -48.7]])]; for (const [n, x, z] of P) place(n, x, z, [-15, -50.4], n === 'jovan' ? 'bras_croises' : 'mains_jointes'); G.radovan.pose = 'debout'; if (f.pt !== 'b') met(N.maillet, -13.4, sol(-13.4, -48.7) + .08, -48.7); lum.aux.position.set(-15, ZF + .5, -49.9); lum.aux.color.setHex(0xffd8b0); JEU.aux(.55);
    const TC = { tete: o => o.set(-15.75, yc + .1, -50.5) }; await attendre(2.8); JEU.voir(JEU.capVers(-15.5, -50.5), -1.08, 1.4, 4); await attendre(3); await parler(TX.aube, { ...qui(), V: TC });
    const o = [['pieu', TX.aube_choix.pieu], ...(f.souliers && !f.brule_souliers ? [['souliers', TX.aube_choix.souliers]] : []), ['refus', TX.aube_choix.refus]]; objectif(OB.decider); J.fige = true; const i = await JEU.choisir(o.map(q => q[1])), c = o[i][0]; objectif('');
    if (c === 'pieu') {
      f.fin = 'A'; await parler(TX.fin_pieu, qui(), { fige: true }); J.fige = true; met(N.pieu, -15.42, yc + .26, -50.5); await attendre(1.2); JEU.voir(JEU.capVers(-13.0, -49.5), .05, 2.4); await attendre(1.3);
      for (let k = 0; k < 3; k++) { Son.jouer('pieu', { v: 1, r: .25 }); JEU.trembler(.7); if (k === 0) { Son.jouer('cri', { v: .8, t: .5, p: [-15.4, ZF - 1, -50.5], r: .4 }); for (const [n] of P) G[n].pose = 'effroi'; } if (REG.sang) for (let q = 0; q < 2; q++) Monde.tache([-14.3 + Math.random() * .5, sol(-14.3, -49.6) + .03, -49.7 + Math.random() * .3], [0, 1, 0], .10 + Math.random() * .16); if (!REG.sang) JEU.noir(1, 5); await attendre(1.25); }
      JEU.noir(1, 2); await attendre(2.4); N.pieu.visible = false; corps.visible = false; N.cercueil.visible = false; Monde.feu('bucher', [-15, ZF - .7, -50.5], 5, { r: 16, fl: [[1.7, 0, -.8, 0, .7], [1.4, .55, -.8, .1, .7], [1.3, -.55, -.8, -.1, .7]] }); for (const [n] of P) G[n].pose = 'mains_jointes'; JEU.noir(0, 1.4); JEU.voir(JEU.capVers(-15, -50.5), -.5, 2); await attendre(3.4); J.fige = false; await parler(TX.fin_pieu2, qui()); await attendre(3);
    } else if (c === 'souliers') {
      f.fin = 'B'; await parler(TX.fin_souliers, { ...qui(), V: TC }); J.fige = true; met(N.souliers, -14.18, yc + .02, -50.5, PI / 2); N.souliers.visible = false; JEU.noir(1, 4); await attendre(1.2); Son.jouer('drap', { v: .7 }); N.souliers.visible = true; await attendre(1.6); corps.gueule = 0; JEU.noir(0, 1.6); JEU.voir(JEU.capVers(-14.6, -50.5), -1.08, 2); await attendre(2.6); J.fige = false; await parler(TX.fin_souliers2, { ...qui(), V: TC }); await attendre(2);
    } else { f.fin = f.brule_lanterne && f.brule_souliers ? 'D' : 'C'; await parler(f.fin === 'D' ? TX.fin_refus_brule : TX.fin_refus, qui()); await attendre(1.5); }
    JEU.sauver(); suite(14);
  }

  // 14. Le rapport, puis la fin
  const morts = f => 5 + (f.milos_mort ? 1 : 0) + (f.ruza_mort ? 1 : 0) + (f.teodor_mort ? 1 : 0) + (f.stana_morte ? 1 : 0);
  function bureau(f) { JEU.placer(-18.7, 11.5, JEU.capVersDe(-18.7, 11.5, -19.9, 9)); objectif(OB.rapport); if (!f.fin) f.fin = 'C'; }
  async function rapport() {
    const f = F(), n = morts(f), rep = f.rep = {}; f.ecrit = 1; J.fige = true; JEU.placer(-19.9, 10.0, 0, -.5); J.assis = true; dire(DI.bureau); await attendre(3); JEU.effacer();
    for (const [i, q] of TXT.rapport.entries()) { const L = q.c.filter(c => !(i === 0 && n === 9 && c[1] === 'vrai')); $('soustitre').textContent = q.q; $('soustitre').className = 'la'; const k = await JEU.choisir(L.map(c => c[0].replace('{n}', Maj(NB[n])))); rep[i] = [L[k][0].replace('{n}', Maj(NB[n])), L[k][1]]; $('soustitre').className = ''; Son.jouer('papier', { v: .5 }); await attendre(.6); }
    objectif(''); JEU.noir(1, 1.6); await attendre(2.2); etat.muet = true; const X = TXT.fins[f.fin], c = $('carton'); c.querySelector('small').hidden = true; if (f.fin === 'B') Son.jouer('gusle', { v: .4, r: .5 }); else Son.jouer('gusle', { v: .28, t: .84, r: .5 });
    const L = [...X.t, ...(f.fin === 'C' && f.invite ? [TXT.fins.C2] : [])]; for (const [i, x] of L.entries()) { JEU.carton(x); if (f.fin === 'C' && x === X.t[3]) for (let q = 0; q < 3; q++) dans(2.2 + q * .85, () => Son.jouer('coup', { v: .9, r: .5 })); await attendre((3.6 + x.length * .045) * REG.duree + (f.fin === 'C' && x === X.t[3] ? 2.6 : 0)); c.classList.remove('la'); await attendre(1.1); }
    finir(f, n, rep);
  }
  function finir(f, n, rep) {
    const L = JEU.lire('fins') || []; if (!L.includes(f.fin)) L.push(f.fin); L.sort(); JEU.ecrire('fins', L); $('fin-num').textContent = 'Fin « ' + TXT.fins[f.fin].n + ' ». ' + (L.length === 4 ? 'Vous avez vu les quatre fins.' : L.length === 1 ? 'Il y en a quatre.' : 'Vous en avez vu ' + NB[L.length] + ' sur quatre.');
    const vrai = ['Neuf, en huit jours.', 'Il décrit ce que les villageois appellent « Vampyri », sans donner lui-même d’autre cause.', 'La foule, « que la peur avait mise hors d’elle ». Pas lui.'], tb = $('compare'); tb.replaceChildren(...TXT.rapport.map((q, i) => { const r = document.createElement('tr'); for (const [t, x] of [['th', q.q], ['td', rep[i][0]], ['td', vrai[i]]]) { const o = document.createElement(t); if (t === 'th') o.scope = 'row'; o.textContent = x; r.append(o); } return r; }));
    $('fin-morts').textContent = `Dans votre partie, ${NB[n]} personnes sont mortes.` + (n === 9 ? ' Autant que dans le vrai rapport.' : ''); Son.silence(6); JEU.terminer();
  }

  // ------------------------------------------------------------ à chaque image
  let ts = 0;
  function tic(dt) {
    for (const b of [...B]) { if (!B.includes(b)) continue; const r = b.f(dt); if (r !== undefined) { const i = B.indexOf(b); if (i >= 0) B.splice(i, 1); b.ok(r); } }
    const v = JEU.vise; if (J.zone === 'dehors' && etat.etape === 0 && J.allumee) JEU.lanterneSur(false, true);
  }
  function toujours(dt) {
    avancerGens(dt); const m = JEU.mode;
    if (cl) { cl.t += dt; const a = Math.exp(-cl.t * .42) * cl.v; N.cloche.rotation.z = INIT.cloche.r.z + Math.sin(cl.t * 3.6) * .5 * a; N.corde_cloche.position.y = INIT.corde_cloche.p.y - Math.abs(Math.sin(cl.t * 1.8)) * .22 * a; if (cl.t > 14) cl = null; }
    if (S.epaule) { S.epaule.visible = !!J.porte && m === 'jeu'; if (J.porte) { const c = JEU.cam, q = new THREE.Vector3(-.34, -.30, -.42).applyQuaternion(c.quaternion), b = S.epaule; b.position.copy(c.position).add(q); if (b.userData.r === undefined) { b.rotation.set(0, 0, 0); b.position.set(0, 0, 0); b.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(b).getSize(V(0, 0, 0)); b.userData.r = s.x > s.z ? PI / 2 : 0; b.position.copy(c.position).add(q); } b.rotation.set(J.pitch * .3, J.yaw + b.userData.r + .10, 0, 'YXZ'); } }
    if (!JEU.parole) for (const k in G) { const e = G[k]; if (!e.visible || !e.nom || e.fige) continue; if (e.voile) { e.regard = null; continue; } const d = Math.hypot(e.p.x - J.p.x, e.p.z - J.p.z); e.regard = d < 5 && e.pose !== 'forge' && e.pose !== 'couche' ? J.tete : null; }
    if (G.jovan) { S.marteau.visible = G.jovan.pose === 'forge'; if (G.jovan.visible && G.jovan.pose === 'forge') { const c = G.jovan.coup || 0; if (S.cAv !== undefined && S.cAv < .74 && c >= .74 && Math.hypot(G.jovan.p.x - J.p.x, G.jovan.p.z - J.p.z) < 45) Son.jouer('enclume', { v: .5, p: [G.jovan.p.x - .5, 1.1, G.jovan.p.z], dist: 4, roll: 1.2 }); S.cAv = c; } }
  }

  // ------------------------------------------------------------ écran titre et plans du film
  function titre() { vide(); Monde.heure(1.78); foyer('logis', 2); foyer('kmet', 2); foyer('stana', 2); Monde.A.vie = 1; J.lanterne = false; const e = Mort.etre; e.poser([-6, sol(-6, .4), .4], -PI / 2); e.pose = 'mort_debout'; e.regard = null; e.gueule = 0; e.visible = true; etat.etape = -1; }
  function tourner(h, x, z) { JEU.remise(); vide(); etat.etape = -1; Monde.heure(h); for (const m of ['logis', 'stana', 'kmet', 'forge', 'ruza', 'milos']) foyer(m, 2.2); J.p.set(x, sol(x, z), z); J.zone = JEU.zoneDe(x, z); Monde.A.dedans = JEU.interieur(J.zone) ? 1 : 0; }
  const n1 = (f, v, d = 0) => d ? dans(d, () => Son.note(f, v)) : Son.note(f, v);
  PLANS.push(
    { d: 6.4, x: 'panneau', doc: 'panneau.jpg', r: -1.1, pose() { tourner(2, -29, 1); n1(220, .2); n1(110, .2); n1(261.6, .13, 2.6); } },
    { d: 6.6, x: 'carte', doc: 'carte-1717.jpg', r: .7, zoom: [59.6, 36.5, 3], pose() { n1(196, .2); n1(233.1, .13, 2.8); } },
    { d: 8.6, x: 'nuit', pose() { tourner(2, -24, 3); Monde.A.vie = 1; n1(174.6, .2); n1(207.7, .14, 3); dans(4.2, () => Son.jouer('chien', { v: .25, r: .7, d: 0 })); }, im: k => [[-31, 2.0, 2.6], [-26.5, 1.8, 1.8], [2, 2.4, -2], [2, 2.2, -2], 46, k] },
    { d: 8.6, x: 'journal', doc: 'journal-1.jpg', r: -1.4, marques: [[56, 81.5, 40, 5.2, 2.0], [2.5, 87, 93.5, 5.4, 2.7]], pose() { n1(146.8, .22); Son.jouer('papier', { v: .5 }); n1(155.6, .14, 3.4); } },
    { d: 7.2, x: 'souliers', pose() { tourner(2, 16, -11.5); met(N.souliers, 16.05, sol(16.05, -11.9), -11.9, .5); lum.aux.position.set(15.0, .9, -10.6); lum.aux.color.setHex(0x9fc0d8); JEU.aux(.5); n1(220, .18); for (let i = 0; i < 3; i++) dans(1 + i * .85, () => Son.jouer('coup', { v: .5, r: .6 })); }, im: k => [[15.2, .75, -10.4], [15.45, .52, -10.9], [16.05, 0, -11.95], [16.05, -.02, -11.95], 40, k] },
    { d: 7.4, x: 'mot', doc: 'journal-2.jpg', r: 1, marques: [[85.3, 64, 11.5, 8.6, 1.8], [4, 72.8, 38, 9, 2.3]], pose() { JEU.aux(0); n1(207.7, .2); n1(155.6, .16, 2.6); } },
    { d: 8.4, x: 'tombe', pose() { tourner(3, -15, -47.6); fosseOuverte(); const c = Mort.etre; c.poser([-15.05, ZF - 1.44, -50.5], PI / 2); c.pose = 'gisant'; c.gueule = .14; c.regard = null; c.visible = true; lum.aux.position.set(-15.2, ZF + .4, -49.8); lum.aux.color.setHex(0xffd8b0); JEU.aux(1.2); n1(146.8, .22); n1(138.6, .14, 3.6); }, im: k => [[-14.5, ZF + 1.75, -49.2], [-15.35, ZF + .55, -49.85], [-15.0, ZF - 1.3, -50.5], [-15.7, ZF - 1.3, -50.5], 48, k] },
    { d: 8.6, x: 'pieu', doc: 'journal-pieu.jpg', r: -.8, marques: [[35.5, 1, 61, 7.6, 1.8], [2, 9.5, 95, 8.3, 2.3], [2, 18.8, 95, 7.8, 2.9], [66, 79.3, 31, 7.8, 4.6], [2, 88.4, 18, 8, 5.1]], pose() { JEU.aux(0); n1(130.8, .22); Son.jouer('papier', { v: .5 }); n1(196, .14, 4.4); } },
    { d: 8.8, x: 'faute', doc: 'journal-4.jpg', r: 1.1, marques: [[17, 42, 79.5, 9.2, 2.0], [1.5, 51.3, 95, 9.4, 2.7], [1.5, 61.5, 15, 8.8, 3.4]], pose() { n1(110, .22); n1(220, .16); n1(174.6, .14, 4); } },
  );
  return { preparer, aller, vide, titre, tic, toujours, rondes, porteDit, porteFait, porteFermee, verrou, poser, G, S, sujet, avancee, suivi, morts };
})();
