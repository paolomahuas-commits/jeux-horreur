// Le moteur : joueur, portes, cachettes, dialogues, menus, entrées. L'histoire est dans histoire.js, celui qui suit dans mort.js.
'use strict';
const JEU = (() => {
  const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x)), mod = (a, b) => ((a % b) + b) % b, ecart = (a, b) => mod(a - b + Math.PI, TAU) - Math.PI;
  const CLE = 'quatorzieme-1';
  const REG = Reglages.v;                    // tous les réglages du joueur, voir reglages.js
  function lire(k) { try { return JSON.parse(localStorage.getItem(CLE + k)); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(CLE + k, JSON.stringify(v)); } catch (e) { } }

  const cam = new THREE.PerspectiveCamera(68, 1, .05, 90); cam.rotation.order = 'YXZ';
  let R, W, N, M, PT, D, fx, lum, post, HIST = null;
  let mode = 'charge';                       // charge, titre, intro, film, jeu, doc, pause, fin
  let t = 0, qualite = 1;

  // ------------------------------------------------------------ temps, textes
  let taches = [], jeton = 0;
  const dans = (s, f) => taches.push({ t: t + s, f, j: jeton });
  const attendre = s => new Promise(r => dans(s, r));
  const annuler = () => { jeton++; taches = []; };
  let sousFile = [], sousFin = 0;
  // « R: phrase » donne le nom de celui qui parle
  function dire(x, o = {}) {
    if (!x) return; if (o.vite) { sousFile = []; sousFin = 0; }
    for (const s of [].concat(x)) { const m = /^(\S): (.*)$/s.exec(s); sousFile.push({ brut: m && s, o, s: m ? m[2] : s, nom: m && m[1] !== 'V' ? TXT.noms[m[1]] : '', d: (o.d || 1.5 + (m ? m[2] : s).length * .052) * REG.duree, voix: o.voix }); }
  }
  function sousTitre(s, nom, voix) { const e = $('soustitre'); e.replaceChildren(); if (nom) { const b = document.createElement('b'); b.textContent = nom; e.append(b); } e.append(s); e.className = 'la' + (voix ? ' voix' : ''); }
  const effacer = () => { Son.taire(); sousFile = []; sousFin = 0; $('soustitre').className = ''; };
  let objFin = 0;
  function objectif(x) { const e = $('objectif'); if (e.dataset.x === x) return; e.dataset.x = x; e.classList.remove('la'); objFin = 0; setTimeout(() => { if (e.dataset.x !== x) return; e.textContent = x; montrerObjectif(); }, 700); }
  function montrerObjectif() { const e = $('objectif'), o = REG.objectif; objFin = o === 'bref' ? t + 8 : 0; e.classList.toggle('la', !!e.dataset.x && o !== 'jamais'); }
  const conseils = {}; function conseil(k, o = {}) { if (!REG.aides || (conseils[k] && !o.encore) || JEU.essai) return; conseils[k] = 1; $('conseil').textContent = TXT.aide[k].replace(/\{(\w+)\}/g, (_, q) => aides.mots[q] || ''); $('conseil').classList.add('la'); conseilFin = t + (o.d || 7); } let conseilFin = 0;

  // ------------------------------------------------------------ joueur
  const J = { p: V(0, 0, 0), yaw: 0, pitch: 0, v: V(0, 0, 0), pas: 0, phase: 0, zone: 'galerie', lanterne: false, allumee: false, court: false, acc: false, fige: false, tremble: 0, souffle: 1, essouffle: false, cache: null, air: 1, apnee: false, porte: null, oeilY: 1.66, tete: V(0, 0, 0), invisible: false };
  const T = {}, tact = { x: 0, y: 0 }, PORTES = {};
  const avant = () => V(-Math.sin(J.yaw), 0, -Math.cos(J.yaw)), capVers = (x, z) => Math.atan2(J.p.x - x, J.p.z - z);
  function zoneDe(x, z) { for (const m in PT.zones) { const q = PT.zones[m]; if (x > q[0] && x < q[2] && z > q[1] && z < q[3]) return m; } return 'galerie'; }
  const interieur = z => z === 'refuge', interieurDe = n => ({ porte_refuge: 'refuge', porte_ecurie: 'ecurie', porte_haut: 'puits' })[n];
  const dansEau = (x, z) => { const q = PT.eau; return x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && Monde.sol(x, z) < q.y - .06; };

  function deplacer(dx, dz) {
    const RA = .26, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .09)), y0 = J.p.y + .28, y1 = J.p.y + (J.acc ? 1.0 : 1.6);
    for (let k = 0; k < n; k++) for (const [ax, az] of [[dx / n, 0], [0, dz / n]]) {
      let x = J.p.x + ax, z = J.p.z + az;
      const pousse = b => {
        if (b[4] > y1 || b[5] < y0) return; const qx = borne(x, b[0], b[2]), qz = borne(z, b[1], b[3]), ex = x - qx, ez = z - qz, d = ex * ex + ez * ez; if (d >= RA * RA) return;
        if (d > 1e-9) { const l = Math.sqrt(d); x = qx + ex / l * RA; z = qz + ez / l * RA; }
        else { const m = [x - b[0], b[2] - x, z - b[1], b[3] - z], i = m.indexOf(Math.min(...m)); if (i === 0) x = b[0] - RA; else if (i === 1) x = b[2] + RA; else if (i === 2) z = b[1] - RA; else z = b[3] + RA; }
      };
      for (const b of Chemins.proches(x, z)) pousse(b); for (const q in PORTES) { const p = PORTES[q]; if (p.a < .5 && Math.abs(p.c[0] - x) < 2 && Math.abs(p.c[2] - z) < 2) pousse(p.box); }
      for (const e of Gens.tous) { if (!e.visible || e.mince) continue; const ex = x - e.p.x, ez = z - e.p.z, d = Math.hypot(ex, ez); if (d < .5 && d > .001 && Math.abs(e.p.y - J.p.y) < 1) { x = e.p.x + ex / d * .5; z = e.p.z + ez / d * .5; } }
      for (const k in Chemins.OBS) if (Chemins.OBS[k].on) pousse(Chemins.OBS[k].box);
      for (let q = 0; q < 2; q++) { const m = Chemins.mur(x, z); if (m >= .46) break; const gx = Chemins.mur(x + .15, z) - Chemins.mur(x - .15, z), gz = Chemins.mur(x, z + .15) - Chemins.mur(x, z - .15), l = Math.hypot(gx, gz) || 1; x += gx / l * (.46 - m); z += gz / l * (.46 - m); }
      const h = Chemins.solDe(x, z); if (Chemins.mur(x, z) < .34 || Math.abs(h - J.solY) > .5 || (JEU.bord && !JEU.bord(x, z))) continue;
      if (Math.hypot(x - J.p.x, z - J.p.z) > .3) continue; J.p.x = x; J.p.z = z; J.solY = h;
    }
  }
  function placer(x, z, yaw, pitch = 0) { const y = Chemins.solDe(x, z); J.p.set(x, y, z); J.solY = y; if (yaw !== undefined) { J.yaw = yaw; lanYaw = yaw; } J.pitch = pitch; J.v.set(0, 0, 0); J.zone = zoneDe(x, z); J.cache = null; J.acc = false; }

  function bruitPas(force) {
    const x = J.p.x, q = J.p.z, e = dansEau(x, q), a = J.acc ? .35 : J.court ? 1.2 : .8; Son.jouer((e ? 'pas_eau' : 'pas_gravier') + (Math.random() * 3 | 0), { v: (e ? .6 : .42) * a, t: .92 + Math.random() * .16, r: .35 });
    Mort.entendre(x, q, (J.acc ? 1 : J.court ? 15 : 4.8) + (e ? (J.acc ? 1.5 : 4) : 0));
  }
  const enMain = () => !!J.porte;            // les deux bras pris
  function bouger(dt) {
    const fl = k => T[k] && FL[k] ? 1 : 0;   // les flèches marchent toujours, sauf si elles servent à autre chose
    let ix = (T[REG.droite] || fl('ArrowRight') ? 1 : 0) - (T[REG.gauche] || fl('ArrowLeft') ? 1 : 0) + tact.x + pad.x, iz = (T[REG.avancer] || fl('ArrowUp') ? 1 : 0) - (T[REG.reculer] || fl('ArrowDown') ? 1 : 0) - tact.y - pad.y;
    const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
    if (J.fige || J.cache || choixD) ix = iz = 0;
    const cc = !!(T[REG.courir] || (REG.courir === 'ShiftLeft' && T.ShiftRight) || pad.court);
    if (REG.course === 'basculer') { if (cc && !J.cc) J.bascule = !J.bascule; if (l < .1) { if (t - J.arret > .5) J.bascule = false; } else J.arret = t; } else J.bascule = false;
    J.cc = cc; let court = ((REG.course === 'basculer' ? J.bascule : cc) || Math.hypot(tact.x, tact.y) > .96) && l > .2; if (court && J.acc && l > .2) J.acc = false; if (enMain() || J.essouffle) court = false;
    if (REG.acc === 'maintenir') J.acc = !!(T[REG.accroupi] || pad.acc || J.accT) && !J.cache;
    // l'endurance : sans limite en facile
    if (court && J.bouge) J.souffle = Math.max(0, J.souffle - dt / [60, 9, 7][REG.difficulte]); else J.souffle = Math.min(1, J.souffle + dt / (J.bouge ? 9 : 5)); if (J.souffle <= 0) J.essouffle = true; if (J.souffle > .35) J.essouffle = false;
    J.court = court; const zi = interieur(J.zone), ea = dansEau(J.p.x, J.p.z) ? .74 : 1, vit = ea * (J.acc ? 1.3 : zi ? (court ? 3.3 : 1.95) : court ? 4.6 : J.essouffle && cc ? 3.2 : 2.45) * (enMain() ? .78 : 1) * (JEU.lent || 1);
    const s = Math.sin(J.yaw), c = Math.cos(J.yaw), k = 1 - Math.exp(-dt * 9);
    J.v.x += ((ix * c - iz * s) * vit - J.v.x) * k; J.v.z += ((-ix * s - iz * c) * vit - J.v.z) * k;
    const x0 = J.p.x, z0 = J.p.z;
    if (Math.hypot(J.v.x, J.v.z) > .02) deplacer(J.v.x * dt, J.v.z * dt);
    J.p.y += (J.solY - J.p.y) * (1 - Math.exp(-dt * 13)); if (Math.abs(J.solY - J.p.y) > 1.5) J.p.y = J.solY;
    const d = Math.hypot(J.p.x - x0, J.p.z - z0), long = J.court ? 1.05 : J.acc ? .62 : .76;
    J.bouge = d / Math.max(dt, 1e-4) > .4; J.pas += d; J.phase += d / long * Math.PI;
    if (J.pas > long) { J.pas = 0; bruitPas(); }
    J.zone = zoneDe(J.p.x, J.p.z);
    // dans une cachette : retenir son souffle
    if (J.cache) { const ap = tientAgir() && J.air > (J.apnee ? 0 : .3); if (J.apnee && !ap) Son.jouer('haleter', { v: .5 }); J.apnee = ap; J.air = borne(J.air + (ap ? -dt / 8 : dt / 3), 0, 1); jauge(J.air < .999 ? J.air : 0); } else if (J.air < 1) { J.air = 1; J.apnee = false; jauge(0); }
    if (!J.cache) Son.boucle('haleter', J.essouffle ? .35 : J.souffle < .3 ? .2 : 0, .5); else Son.boucle('haleter', J.apnee ? 0 : .09, .25);
  }
  function seCacher(k) {
    const c = PT.caches[k]; Mort.vueEntrer(); J.cache = k; J.acc = false; J.p.set(c.s[0], Chemins.solDe(c.s[0], c.s[2]), c.s[2]); J.solY = J.p.y; J.yaw = Math.atan2(-c.d[0], -c.d[1]); J.pitch = 0; J.v.set(0, 0, 0); J.air = 1; J.lanAvant = J.allumee; if (J.allumee) lanterneSur(false); Son.jouer('drap', { v: .5 }); J.zone = zoneDe(c.s[0], c.s[2]); etat.f.cache = 1;
  }
  function sortir() { if (!J.cache) return; const c = PT.caches[J.cache]; J.cache = null; Mort.E.vuCache = false; J.p.set(c.s[0], Chemins.solDe(c.s[0], c.s[2]), c.s[2]); J.solY = J.p.y; Son.jouer('drap', { v: .4 }); }
  let tremAv = 0;
  function camera(dt) {
    const cache = J.cache && PT.caches[J.cache], o = cache ? cache.p[1] - J.p.y + .02 : J.assis ? 1.22 : J.acc ? .92 : 1.66; J.oeilY += (o - J.oeilY) * (1 - Math.exp(-dt * 9));
    const a = J.bouge ? REG.tete / 100 : 0; J.amp = (J.amp || 0) + (a - (J.amp || 0)) * (1 - Math.exp(-dt * 6));
    const tr = J.tremble * REG.secousses / 100; if (J.tremble > tremAv + .1) Manette.vibrer(Math.min(1, J.tremble / 1.2), Math.min(1, J.tremble / 2), 140 + J.tremble * 260); J.tremble *= Math.exp(-dt * 2.6); tremAv = J.tremble;
    J.cx = (J.cx === undefined ? J.p.x : J.cx); const cx = cache ? cache.p[0] : J.p.x, cz = cache ? cache.p[2] : J.p.z, sx = cache || J.avCache ? 1 - Math.exp(-dt * 8) : 1; J.cx += (cx - J.cx) * sx; J.cz = (J.cz === undefined ? cz : J.cz) + (cz - (J.cz === undefined ? cz : J.cz)) * sx; if (cache) J.avCache = true; else if (Math.hypot(J.cx - cx, J.cz - cz) < .04) J.avCache = false; if (Math.hypot(J.cx - cx, J.cz - cz) > 2.5) { J.cx = cx; J.cz = cz; J.avCache = false; }
    cam.position.set(J.cx + Math.cos(J.yaw) * Math.sin(J.phase) * .018 * J.amp, J.p.y + J.oeilY - Math.abs(Math.cos(J.phase)) * .032 * J.amp + Math.sin(t * 1.1) * .004, J.cz - Math.sin(J.yaw) * Math.sin(J.phase) * .018 * J.amp);
    cam.rotation.set(J.pitch + (Math.sin(t * 31) + Math.sin(t * 47)) * .011 * tr, J.yaw + (Math.sin(t * 37) + Math.cos(t * 53)) * .011 * tr, Math.sin(J.phase) * .0022 * J.amp); J.tete.copy(cam.position);
    Son.oreille(cam.position, V(0, 0, -1).applyQuaternion(cam.quaternion));
  }

  // ------------------------------------------------------------ lanterne
  const LG = new THREE.Group(); let lanYaw = 0, lanV = 1, lanCible = 1;
  function lanterneSur(on, muet) { if (!J.lanterne || J.allumee === on) return; J.allumee = on; if (!muet) if (on) Son.jouer('allumette', { v: .35 }); if (!on && !muet) Son.jouer('loquet', { v: .18, t: 1.6 }); if (on) lanV = .1; }
  function lanterne(dt) {
    LG.visible = J.lanterne && !J.cache && mode !== 'film' && mode !== 'titre' && mode !== 'intro' && !J.sansMain; lanV += (lanCible - lanV) * (1 - Math.exp(-dt * 5));
    lanYaw += ecart(J.yaw, lanYaw) * (1 - Math.exp(-dt * 9)); const ret = borne(ecart(lanYaw, J.yaw), -.5, .5);
    const cote = REG.main === 'gauche' ? -1 : 1, vu = Math.tan(cam.fov * Math.PI / 360) / .6745, bas = enMain() ? .20 : 0;
    const q = V((.31 * cote + ret * .32) * vu, (-.44 - bas) * vu + Math.sin(J.phase * 2) * .010 * (J.amp || 0) + J.pitch * -.05, -.60).applyEuler(new THREE.Euler(J.pitch * .82, J.yaw, 0, 'YXZ'));
    LG.position.copy(cam.position).add(q); LG.rotation.set(Math.sin(J.phase) * .06 * (J.amp || 0), J.yaw + .5, Math.sin(J.phase * .5) * .08 * (J.amp || 0) + ret * .6);
    const v = .90 + .05 * Math.sin(t * 9.1) + .04 * Math.sin(t * 17.3 + 1) + .05 * Math.sin(t * 5.3) * Math.sin(t * 23), I = LG.visible && J.allumee ? 2.35 * lanV * v * REG.feu / 100 : 0;
    const gz = Monde.A.gaz, pn = JEU.penche || 0; N.flamme.visible = I > .06; N.flamme.scale.set(1 + gz * .7, (.85 + .25 * v * lanV) * (1 + gz * 1.5), 1 + gz * .7); N.flamme.rotation.set(pn * (.75 + .25 * Math.sin(t * 6)), 0, pn * .5); M.flamme.color.setRGB(7 - 6.2 * gz, 3.7 - 2 * gz, 1.2 + 6 * gz); M.verre.emissive.setRGB(1 - .8 * gz, .32, .06 + .8 * gz); M.verre.emissiveIntensity = I > .06 ? .35 * lanV * v : 0;
    lum.lan.color.setRGB(1 - .62 * gz, .47 - .03 * gz, .17 + .68 * gz);
    if (!JEU.lampeLibre) { lum.lan.intensity = I * (1 - .35 * gz); lum.lan.position.copy(LG.position).add(V(0, .10, 0).applyQuaternion(LG.quaternion)); lum.lan.position.y += Math.sin(t * 13) * .004; }
    Monde.U.lan.value.copy(lum.lan.position); Monde.U.lanI.value = lum.lan.intensity; fx.halo.visible = I > .06 && LG.visible; if (fx.halo.visible) { fx.halo.position.copy(lum.lan.position); fx.halo.material.opacity = .30 * lanV * v; fx.halo.material.color.copy(lum.lan.color); }
  }

  // ------------------------------------------------------------ portes
  function portes() {
    for (const n in PT) {
      const p = PT[n]; if (!/^porte_/.test(n) || !p.ded) continue; const [x, y, z] = p.c, e = .05, l = p.l / 2; N[n].rotation.y = 0;
      const d = PORTES[n] = { n, o: N[n], ouv: p.ouv, a: 0, but: 0, vit: 1.5, c: p.c, ded: p.ded, barrable: p.barre, barree: false, cassee: false, box: p.axe === 'x' ? [x - l, z - e, x + l, z + e, y - 1.2, y + 1.15] : [x - e, z - l, x + e, z + l, y - 1.2, y + 1.15] };
      if (p.barre) { const b = d.barreO = N.barre.clone(); b.position.set(x + p.ded[0] * .13, y + .06, z + p.ded[1] * .13); b.rotation.y = p.axe === 'x' ? 0 : Math.PI / 2; b.visible = false; W.scene.add(b); }
    }
  }
  function porte(n, ouverte, o = {}) {
    const d = PORTES[n], b = ouverte ? 1 : 0; if (o.barree !== undefined) d.barree = o.barree; if (d.but === b && !o.muet) return; d.but = b; d.vit = o.vit || (ouverte ? 1.25 : 2.0); d.claque = o.claque; if (b) d.barree = false;
    if (o.muet) { d.a = b; d.o.rotation.y = b * d.ouv; return; }
    if (o.claque) { d.vit = 9; if (b) Son.jouer('claque', { v: 1, p: d.c, r: .4, dist: 3 }); } else { Son.jouer('loquet', { v: .5, p: d.c, r: .3 }); Son.jouer('grince', { v: .42, p: d.c, r: .4, d: .08, t: .8 + Math.random() * .4 }); }
    if (!o.lui) Mort.entendre(d.c[0], d.c[2], o.doux ? 3 : 8);
  }
  const fermee = n => PORTES[n].a < .5;
  function animPortes(dt) {
    for (const n in PORTES) {
      const d = PORTES[n]; if (d.barreO) d.barreO.visible = d.barree; if (d.a === d.but) continue; const s = Math.sign(d.but - d.a); d.a = s > 0 ? Math.min(1, d.a + dt * d.vit) : Math.max(0, d.a - dt * d.vit); const e = d.a * d.a * (3 - 2 * d.a); d.o.rotation.y = e * d.ouv;
      if (d.a === 0) { Son.jouer(d.claque ? 'claque' : 'loquet', { v: d.claque ? 1 : .5, p: d.c, r: .4 }); if (d.barrera) { d.barree = true; d.barrera = false; Son.jouer('coup', { v: .4, t: 1.6, p: d.c }); } }
    }
  }
  // dedans par rapport à cette porte ?
  const cote = d => (J.p.x - d.c[0]) * d.ded[0] + (J.p.z - d.c[2]) * d.ded[1] > 0;
  function actionsPortes() {
    for (const n in PORTES) {
      const d = PORTES[n], m = interieurDe(n); agir(n, d.c, () => {
        if (HIST.porteDit) { const q = HIST.porteDit(n, d, m); if (q !== undefined) return q; }
        if (d.but) return cote(d) && d.barrable && !d.cassee && etat.barrer ? 'Fermer et barrer' : 'Fermer'; return d.barree && cote(d) ? 'Ôter la barre et ouvrir' : 'Ouvrir';
      }, () => {
        if (HIST.porteFait && HIST.porteFait(n, d, m)) return;
        if (d.but) { const b = cote(d) && d.barrable && !d.cassee && etat.barrer; porte(n, false, { doux: J.acc }); if (b) { d.barrera = true; } if (HIST.porteFermee) HIST.porteFermee(n, b); return; }
        if (!cote(d) && (d.barree || (HIST.verrou && HIST.verrou(n, m)))) { Son.jouer('coup', { v: .5, t: 1.3, p: d.c }); Mort.entendre(d.c[0], d.c[2], 7); return dire(TXT.dit.ferme_dedans, { vite: true }); }
        porte(n, true, { doux: J.acc });
      }, { r: 2.0, ang: .36 });
    }
    for (const k in PT.caches) { const c = PT.caches[k], nom = { niche: 'Se glisser dans la niche', berline: 'Se cacher derrière la berline', foin: 'Se cacher dans le foin', coffre: 'Se cacher derrière le coffre' }[c.t]; agir('cache_' + k, [c.p[0], c.p[1] + .15, c.p[2]], () => !J.cache && etat.cachettes && !J.porte ? nom : null, () => { seCacher(k); conseil('souffle', { d: 9 }); }, { r: 2.1, ang: .42 }); }
  }

  // ------------------------------------------------------------ documents
  function lireDoc(k, apres, corps) {
    const d = TXT.docs[k], a = $('doc').querySelector('article'), c = a.querySelector('div'); a.querySelector('h2').textContent = d.titre; c.className = d.main ? 'main' : ''; c.replaceChildren(...(corps || d.corps).map(x => { const p = document.createElement('p'); p.textContent = x; return p; }));
    $('doc').hidden = false; a.scrollTop = 0; mode = 'doc'; docApres = apres; docT = performance.now(); Son.jouer('papier', { v: .6 }); etat.f['doc_' + k] = 1;
  }
  let docApres = null, docT = 0;
  function fermerDoc() { if (performance.now() - docT < 350) return; $('doc').hidden = true; mode = 'jeu'; Son.jouer('papier', { v: .4, t: 1.2 }); const f = docApres; docApres = null; f && f(); }

  // ------------------------------------------------------------ dialogues : une réplique à la fois, puis un choix
  let parole = null, choixD = null, saute = null;
  const patienter = d => new Promise(ok => { const t0 = t; saute = () => { if (t - t0 > .3) { saute = null; ok(); } }; dans(d, () => { if (saute) saute = null; ok(); }); });
  // une réplique à voix haute ; rend sa durée, ou zéro s'il n'y a pas de voix. e : celui qui parle
  function dite(x, e, o = {}) {
    if (!REG.parle || !Son.pret) return 0; const n = x[0], ou = e && e.tete ? () => { const q = e.tete(V(0, 0, 0)); return [q.x, q.y, q.z]; } : null;
    return Son.parole(x, { p: ou, v: (n === 'V' ? .62 : n === '?' ? 1.25 : 1) * (o.v || 1), r: n === '?' ? .8 : n === 'X' ? .55 : n === 'V' ? .06 : .16, dist: o.dist || (n === '?' || n === 'X' ? 4 : 2.6), quand: a => { if (e && e.g) e.ampl = a; } });
  }
  async function parler(L, qui = {}, o = {}) {
    J.fige = true; effacer(); parole = { qui }; J.v.set(0, 0, 0); let dernier = '';
    const suite = async L => {
      for (const x of L) {
        if (typeof x !== 'string') { const k = await choisir(x.c.map(c => c[0])), c = x.c[k]; dernier = c[1]; if (c[1]) etat.f[c[1]] = 1; await suite(c[2]); continue; }
        const m = /^(\S): (.*)$/s.exec(x), e = qui[m[1]], s = m[2]; if (e) { parole.e = e; if (e.g) e.regard = cam.position; } if (e && !o.sansVue) parole.vise = e;
        if (e) e.parle = 1; const dv = dite(x, e, o); sousTitre(s, m[1] === 'V' ? '' : TXT.noms[m[1]], m[1] === '?'); $('soustitre').classList.toggle('moi', m[1] === 'V');
        await patienter(dv ? Math.max(dv + .15, .9) : (1.2 + s.length * .058) * REG.duree); Son.taire(); if (e) { e.parle = 0; e.ampl = undefined; } $('soustitre').className = ''; await patienter(o.serre ? .05 : .16);
      }
    };
    await suite(L); parole = null; if (!o.fige) J.fige = false; cineCible = null; return dernier;
  }
  function choisir(L) {
    return new Promise(ok => {
      const e = $('choixd'); choixD = { L, i: 0, t0: performance.now(), fin(i) { if (performance.now() - choixD.t0 < 350) return; choixD = null; e.hidden = true; e.replaceChildren(); Son.jouer('papier', { v: .25, t: 1.4 }); ok(i); } };
      e.replaceChildren(...L.map((x, i) => { const b = document.createElement('button'); b.type = 'button'; const k = document.createElement('kbd'); k.textContent = i + 1; b.append(k, x); b.addEventListener('click', ev => { ev.stopPropagation(); choixD && choixD.fin(i); }); return b; })); e.hidden = false; marquerChoix(0);
    });
  }
  function marquerChoix(i) { const n = choixD.L.length; choixD.i = (i + n) % n; [...$('choixd').children].forEach((b, k) => b.classList.toggle('choisi', k === choixD.i)); }

  // ------------------------------------------------------------ frayeurs
  const vueSur = p => { const d = V(...p).sub(cam.position).normalize(); return Math.acos(borne(d.dot(V(0, 0, -1).applyQuaternion(cam.quaternion)), -1, 1)); };
  let retour = null, retourF = null, noirCible = 1, vitNoir = 3, peurCible = 0, auxCible = 0;
  function trembler(k) { J.tremble = Math.max(J.tremble, k * { forts: 1, doux: .5, sans: .3 }[REG.sursauts]); }
  // le visage devant vous ; o.apres : ce qui suit
  async function visage(o = {}) {
    const e = Mort.etre, sans = REG.sursauts === 'sans', doux = REG.sursauts === 'doux', E = Mort.E; if (J.cache) { J.pitch = 0; } const d = avant(); J.fige = true; Mort.E.libre = true; E.scene = () => { };
    if (!sans) { const k = J.cache ? .72 : .66; e.visible = true; e.pose = 'mort_saute'; e.gueule = .55; e.regard = cam.position; e.poser([cam.position.x + d.x * k, cam.position.y - 1.90 + (J.cache ? .04 : 0), cam.position.z + d.z * k], Math.atan2(-d.x, -d.z)); e.animer(.2, true); lum.aux.position.set(cam.position.x + d.z * .22, cam.position.y + .10, cam.position.z - d.x * .22); lum.aux.color.setHex(0xcfe0d6); auxCible = lum.aux.intensity = 1.25; J.pitch = -.02; }
    Son.jouer('choc', { v: 1 }); J.tremble = sans ? 0 : doux ? .5 : 1.5; post.peur.value = sans ? .3 : doux ? .6 : 1; if (sans) noirCible = 1; Son.etouffer(true, .6);
    await attendre(o.d || .85); post.noir.value = noirCible = 1; e.visible = false; E.libre = false; auxCible = lum.aux.intensity = 0;
  }
  let enPrise = false;
  async function prise() {
    if (enPrise || J.fige) return; const E = Mort.E;
    enPrise = true; annuler(); parole = null; if (choixD) { choixD = null; $('choixd').hidden = true; } effacer(); J.fige = true; await visage(); Mort.partir(); await attendre(1.9); J.cache = null; J.porte = null; J.souffle = 1; J.essouffle = false; Son.etouffer(false, 1); J.fige = false; enPrise = false; etat.prises = (etat.prises || 0) + 1; noirCible = 0; (retour || (() => { }))(); post.eau.value = .8; dire(TXT.dit.prise);
  }

  // ------------------------------------------------------------ objets actifs
  const ACT = []; let vise = null;
  const agir = (id, p, si, f, o = {}) => ACT.push({ id, p: typeof p === 'function' ? p : Array.isArray(p) ? V(...p) : p, si, f, r: o.r || 2.0, ang: o.ang || .30, tenir: o.tenir });
  const tmpV = V(0, 0, 0);
  function viser() {
    vise = null; if (J.fige || mode !== 'jeu' || J.cache || choixD) return; const dir = V(0, 0, -1).applyQuaternion(cam.quaternion); let best = 9;
    for (const a of ACT) {
      const p = typeof a.p === 'function' ? a.p() : a.p; if (!p) continue; const d = tmpV.copy(p).sub(cam.position), l = d.length(); if (l > a.r + .35) continue;
      const g = Math.acos(borne(d.dot(dir) / l, -1, 1)), lim = a.ang + .12 / Math.max(.4, l); if (g > lim || g + l * .04 > best) continue; const x = a.si(); if (x) { best = g + l * .04; vise = { a, x }; }
    }
  }
  function action() {
    if (mode === 'doc') return fermerDoc(); if (mode !== 'jeu') return; if (choixD) return choixD.fin(choixD.i); if (saute) return saute(); if (J.cache) return; if (!vise) return void (J.porte && !J.fige && HIST.poser()); if (!vise.a.tenir) vise.a.f();
  }
  function accroupir() { if (mode !== 'jeu' || J.fige) return; if (J.cache) return sortir(); if (REG.acc === 'basculer') J.acc = !J.acc; }
  function basculerLanterne() { if (mode !== 'jeu' || J.cache || !J.lanterne || (J.fige && !etat.lanterneLibre)) return; lanterneSur(!J.allumee); HIST.lanterne && HIST.lanterne(); }
  let caillou = null, caillouT = 0;
  function jeterPierre() {
    if (mode !== 'jeu' || J.fige || J.cache || !etat.pierres || t < caillouT) return; caillouT = t + 1.6; const d = V(0, 0, -1).applyQuaternion(cam.quaternion), y0 = cam.position.y - .15; let x = cam.position.x, z = cam.position.z, n = 0; while (n < 11 && Chemins.mur(x + d.x * .4, z + d.z * .4) > .25) { x += d.x * .4; z += d.z * .4; n += .4; }
    if (!caillou) { caillou = N.morceau.clone(); caillou.visible = false; W.scene.add(caillou); } Son.jouer('drap', { v: .22, t: 1.8 }); const a = [cam.position.x, y0, cam.position.z], b = [x, Chemins.solDe(x, z) + .05, z], T0 = t, D = .25 + n * .055; caillou.visible = true;
    vol = () => { const k = Math.min(1, (t - T0) / D); caillou.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * .5, a[2] + (b[2] - a[2]) * k); caillou.rotation.set(t * 9, t * 7, 0); if (k < 1) return false; const e = dansEau(x, z); Son.jouer(e ? 'pas_eau0' : 'pierre', { v: 1, p: b, r: .6, dist: 4 }); if (Mort.pierre(x, z) === 'su') { dire(TXT.dit.apprend, { vite: true }); } return true; };
  }
  let vol = null;
  function hudObjets() { const L = [], f = etat.f; for (const [k, n] of [['gourde_pleine', 'Gourde pleine'], ['avoine_prise', 'Avoine'], ['bidon_pris', 'Bidon d’huile'], ['jeton', 'Jeton n° 609']]) if (f[k]) L.push(n); if (J.porte) L.push(J.porte); $('objets').textContent = L.join('\n'); }

  // ------------------------------------------------------------ état
  const etat = { etape: 0, f: {}, barrer: false, cachettes: false, pierres: false };
  const sauver = () => { ecrire('partie', { etape: etat.etape, f: etat.f }); };
  const fait = k => !!etat.f[k];
  let passages = []; const passage = (si, f) => passages.push({ si, f });
  function remise() {
    annuler(); effacer(); passages = []; parole = null; if (choixD) { choixD = null; $('choixd').hidden = true; } saute = null; enPrise = false; J.fige = false; J.assis = false; J.cache = null; J.acc = false; J.porte = null; J.lanterne = false; J.allumee = false; J.souffle = 1; J.essouffle = false; J.invisible = false; J.sansMain = false; J.tremble = 0; JEU.bord = null; JEU.lent = 1; JEU.lampeLibre = false; retour = null; lanCible = 1; cineCible = null; cine = null; etat.pierres = etat.barrer = etat.cachettes = false; JEU.penche = 0; JEU.lampeMorte = false; vol = null; if (caillou) caillou.visible = false; Mort.E.pierres = 0; etat.ronde = null; transition = null; for (const k in conseils) delete conseils[k]; $('conseil').classList.remove('la'); jauge(0);
    for (const n in PORTES) { const p = PORTES[n]; p.a = p.but = 0; p.o.rotation.y = 0; p.barree = p.cassee = p.barrera = false; p.solide = 0; } Mort.partir(); Mort.E.muet = Mort.E.libre = false; Mort.E.interdites.clear(); Mort.E.ronde = null; Mort.E.repos = 0; Mort.E.frein = 1; Mort.E.ecoute = false; Mort.effacerTraces();
    lum.aux.intensity = auxCible = 0; Monde.A.gaz = 0; Monde.A.noir = .05; Son.taire(); Son.etouffer(false, .2); Son.suivre('mort', 'souffle', null, 0, .1);
  }
  let transition = null;
  function jauge(k) { $('jauge').className = k > 0 && k < 1 ? 'la' : ''; $('jauge').firstElementChild.style.transform = `scaleX(${k})`; }

  // ------------------------------------------------------------ sons d'ambiance : quand il approche, la nuit se tait
  let coeurT = 0;
  function ambiances(dt) {
    const E = Mort.E, S = etat.muet ? 0 : 1, d = interieur(J.zone), pr = E.actif && E.etat !== 'absent' ? 1 - borne((E.d - 8) / 14, 0, 1) : 0, tq = E.actif && E.etat === 'traque';
    Son.boucle('vent', S * (J.zone === 'puits' ? .34 : d ? .05 : .12) * (1 + (JEU.courantAir || 0)), 1.5, { coupe: d ? 400 : 1500 }); Son.boucle('mine', S * (d ? .16 : .30), 1.5, { coupe: d ? 500 : 9000 });
    const ex = borne(1 - Math.hypot(J.p.x - 6, (J.p.z - 29) * .8) / 24, 0, 1); Son.boucle('eau', S * ex * .5, 1); Son.boucle('bourdon', S * (.05 + (etat.tension || 0) * .12 + post.peur.value * .3 + (tq ? .55 : pr * .25)), tq ? .8 : 2.5, { t: tq ? 1.3 : 1 });
    if (S && mode !== 'charge' && Math.random() < dt * (d ? .10 : .22)) { const a = Math.random() * 6.28, r = 3 + Math.random() * 9; Son.jouer('goutte', { v: .25 + Math.random() * .3, t: .7 + Math.random() * .7, r: .9, p: [J.p.x + Math.cos(a) * r, J.p.y + 1, J.p.z + Math.sin(a) * r] }); }
    if (S && mode === 'jeu' && Math.random() < dt * .018) { const a = Math.random() * 6.28; Son.jouer(Math.random() < .6 ? 'craque' : 'gronde', { v: .35, t: .5 + Math.random() * .3, r: .8, p: [J.p.x + Math.cos(a) * 12, J.p.y + 2, J.p.z + Math.sin(a) * 12] }); }
    // le cœur
    const p = !E.actif || E.etat === 'absent' ? 0 : E.etat === 'traque' ? 1 : J.cache ? borne(1.2 - E.d / 14, 0, 1) : borne(1 - E.d / 11, 0, 1); peurCible = Math.max(peurCible, p * (E.etat === 'traque' ? .55 : .3)); if (p > .15 && t > coeurT) { coeurT = t + 1.15 - .6 * p; Son.jouer('coeur', { v: .25 + .55 * p }); if (p > .5) Manette.vibrer(.12 * p, 0, 90); }
  }

  // ------------------------------------------------------------ chaque image
  let cineCible = null, cine = null, tAmb = 0;
  function tic(dt) {
    t += dt; Monde.U.t.value = t;
    for (let i = 0; i < taches.length; i++) if (taches[i].t <= t) { const q = taches.splice(i--, 1)[0]; if (q.j === jeton) q.f(); }
    if (transition && transition()) transition = null; if (vol && vol()) vol = null; Son.tic();
    if (parole && parole.vise && !JEU.regardLibre) { const h = parole.vise.tete ? parole.vise.tete(V(0, 0, 0)) : parole.vise, x = h.x - cam.position.x, z = h.z - cam.position.z; cineCible = { yaw: Math.atan2(-x, -z), pitch: Math.atan2(h.y - .10 - cam.position.y, Math.hypot(x, z)), v: 3 }; }
    if (cineCible) { const k = 1 - Math.exp(-dt * (cineCible.v || 1.6)); J.yaw += ecart(cineCible.yaw, J.yaw) * k; J.pitch += (cineCible.pitch - J.pitch) * k; if (!parole && cineCible.fin && t > cineCible.fin) cineCible = null; }
    if (mode === 'jeu') { bouger(dt); Mort.tic(dt); for (let i = 0; i < passages.length; i++) { const p = passages[i]; if (p.si()) { passages.splice(i--, 1); p.f(); } } if (HIST.tic) HIST.tic(dt); }
    if (mode === 'jeu' || mode === 'doc') { camera(dt); viser(); }
    if (cine) { const c = cine(t); cam.position.set(...c[0]); cam.lookAt(...c[1]); J.p.set(c[0][0], Chemins.solDe(c[0][0], c[0][2]), c[0][2]); }
    if (mode === 'titre' || mode === 'intro' || (mode === 'pause' && pauseTitre)) { const c = HIST.vueTitre(t); cam.position.set(...c[0]); cam.lookAt(...c[1]); J.p.set(c[0][0], 0, c[0][2]); }
    lanterne(dt); animPortes(dt); Gens.animer(dt, cam.position); if (HIST.toujours) HIST.toujours(dt);
    // valeurs lissées
    const ln = (o, c, v) => { o.value += (c - o.value) * (1 - Math.exp(-dt * v)); };
    ln(post.noir, noirCible, vitNoir); if (noirCible === 0 && post.noir.value < .004) post.noir.value = 0; if (noirCible === 1 && post.noir.value > .996) post.noir.value = 1;
    ln(post.peur, peurCible, 2.2); peurCible *= Math.exp(-dt * 1.4); ln(post.eau, 0, .9); if (!JEU.auxLibre) lum.aux.intensity += (auxCible - lum.aux.intensity) * (1 - Math.exp(-dt * 9));
    if (film) animFilm(dt);
    if ((tAmb -= dt) < 0) { ambiances(.2 - tAmb); tAmb = .2; } Monde.U.jo.value.set(J.p.x, 0, J.p.z);
    Monde.ambiance(dt, J.p); fx.poussiere.position.set(0, 0, 0);
    // interface
    if (sousFin && t > sousFin) { $('soustitre').className = ''; sousFin = 0; } if (!sousFin && !parole && sousFile.length && mode === 'jeu') { const s = sousFile.shift(); sousTitre(s.s, s.nom, s.voix || /^\?/.test(s.brut || '')); $('soustitre').classList.toggle('moi', !s.nom && !s.voix); const q = s.brut ? dite(s.brut, s.o.e || (HIST.qui && HIST.qui()[s.brut[0]]), s.o) : 0; sousFin = t + Math.max(q ? q + .3 : 0, q ? 1.2 : s.d); }
    if (conseilFin && t > conseilFin) { conseilFin = 0; $('conseil').classList.remove('la'); } if (Mort.E.ecoute && J.cache) conseil('souffle');
    let x = mode !== 'jeu' ? '' : J.cache ? 'Sortir' : vise ? vise.x : ''; if ($('action').dataset.x !== x) { $('action').dataset.x = x; if (x) { $('action').textContent = x; if (source !== 'doigt') { const k = document.createElement('kbd'); k.textContent = J.cache ? (source === 'manette' ? Manette.court(REG.b_accroupi) : Reglages.nomTouche(REG.accroupi)) : source === 'manette' ? Manette.court(REG.b_agir) : Reglages.nomTouche(REG.agir); $('action').prepend(k); } } $('action').classList.toggle('la', !!x); $('point').classList.toggle('vise', !!x && !J.cache); }
    if (objFin && t > objFin) { objFin = 0; $('objectif').classList.remove('la'); } $('hud').classList.toggle('bas', J.acc && mode === 'jeu');
  }

  // ------------------------------------------------------------ entrées, menus
  let doigt = false, tient = false, verrou = true, dejaPris = false, glisse = null;
  const tientAgir = () => T[REG.agir] || T.souris || T.doigt || pad.agir;
  function tourner(y, p) { J.yaw += y; J.pitch = borne(J.pitch + p, -1.45, 1.45); if (J.cache) { const d = PT.caches[J.cache].d, c = Math.atan2(-d[0], -d[1]); J.yaw = c + borne(ecart(J.yaw, c), -.95, .95); J.pitch = borne(J.pitch, -.35, .5); } }
  function regarder(dx, dy) { if (mode !== 'jeu' || cineCible) return; const k = .0021 * REG.souris / 100; tourner(-dx * k, -dy * k * (REG.sinv ? -1 : 1)); }
  async function capturer() { if (source !== 'clavier' || !verrou) return; try { const p = $('vue').requestPointerLock(); if (p && p.then) await p; } catch (e) { sansVerrou(); } }
  const sansVerrou = () => { if (!dejaPris) verrou = false; };   // après Échap, le navigateur refuse une seconde : un clic suffit ensuite
  let pauseTitre = false, pauseT = 0, redessiner = false;
  function pause(on) {
    if (on && (mode === 'jeu' || mode === 'doc')) {
      if (mode === 'doc') { $('doc').hidden = true; const q = docApres; docApres = null; mode = 'jeu'; q && q(); }
      mode = 'pause'; pauseT = performance.now(); $('rappel').textContent = $('objectif').dataset.x || ''; $('pause').hidden = false; $('hud').style.opacity = 0; Son.pause(true); for (const k in T) T[k] = false; document.exitPointerLock && document.exitPointerLock(); aides(); $('continuer').focus();
    } else if (!on && mode === 'pause' && !pauseTitre) { $('pause').hidden = true; $('hud').style.opacity = ''; mode = 'jeu'; Son.pause(false); capturer(); }
  }
  // ------------------------------------------------------------ menus : un écran à la fois, au clavier comme à la manette
  const ecran = () => !$('preuves').hidden ? 'preuves' : !$('reglages').hidden ? 'reglages' : !$('pause').hidden ? 'pause' : !$('fin').hidden ? 'fin' : mode === 'titre' && !$('choix').hidden ? 'titre' : null;
  function ouvrirReglages() { pauseTitre = mode === 'titre'; mode = 'pause'; $(pauseTitre ? 'titre' : 'pause').classList.add('derriere'); $('reglages').hidden = false; aides(); $('o-' + Reglages.onglet).focus(); }
  function fermerReglages() {
    Reglages.stop(); $('reglages').hidden = true; for (const n of ['titre', 'pause']) $(n).classList.remove('derriere');
    if (pauseTitre) { pauseTitre = false; mode = 'titre'; $('ouvrir-reglages').focus(); } else $('regler').focus();
  }
  let dePreuves = 'titre';
  function ouvrirPreuves() { dePreuves = ecran(); $(dePreuves).classList.add('derriere'); $('preuves').hidden = false; $('preuves').scrollTop = 0; $('fermer-preuves').focus({ preventScroll: true }); }
  function fermerPreuves() { $('preuves').hidden = true; $(dePreuves).classList.remove('derriere'); $(dePreuves === 'fin' ? 'fin-preuves' : 'voir-preuves').focus({ preventScroll: true }); }
  function retourMenu() { const e = ecran(); if (e === 'preuves') fermerPreuves(); else if (e === 'reglages') fermerReglages(); else if (e === 'pause' && performance.now() - pauseT > 300) pause(false); }
  function naviguer(s) {
    const e = ecran(); if (!e) return; if (e === 'fin' || e === 'preuves') { $(e).scrollTop += s * 90; return; }
    const L = [...$(e).querySelectorAll('button,input')].filter(q => q.offsetParent && q.getAttribute('aria-selected') !== 'false'), i = L.indexOf(document.activeElement), q = L[i < 0 ? 0 : (i + s + L.length) % L.length];
    q.focus({ preventScroll: true }); if ($('panneaux').contains(q)) q.closest('.ligne').scrollIntoView({ block: 'nearest' });
  }

  // ------------------------------------------------------------ manette
  const pad = { x: 0, y: 0, agir: false, court: false, acc: false }, FL = {}; let source = 'clavier', repT = 0, repS = '', avaitManette = false;
  function changerSource(s) { if (source === s) return; source = s; document.body.classList.toggle('manette', s === 'manette'); $('action').dataset.x = '#'; aides(); }
  function manette(dt) {
    const m = Manette.lire(REG.mzone / 100); pad.x = pad.y = 0; pad.agir = pad.court = pad.acc = false; Reglages.etatManette(m);
    if (!m) { if (avaitManette) { avaitManette = false; if (source === 'manette') { avis('Manette débranchée.'); if (mode === 'jeu') pause(true); changerSource('clavier'); } } return; }
    if (!avaitManette) { avaitManette = true; if (mode !== 'charge') avis('Manette connectée.'); }
    if (Reglages.ecoute) { if (Reglages.ecoute.o.t === 'touche' && m.neuf(1)) Reglages.stop(); return; }
    if (m.agit) { changerSource('manette'); if (m.bas.length) Son.reveiller(); }
    if (ecran()) return menuManette(m, dt);
    if (mode === 'intro' || mode === 'film') { if (m.neuf(0) || m.neuf(1) || m.neuf(9)) passer && passer(); return; }
    if (mode === 'doc') { $('doc').querySelector('article').scrollTop += (m.g[1] + m.d[1]) * dt * 700; if (m.neuf(REG.b_pause)) pause(true); else if (m.neuf(REG.b_agir) || m.neuf(REG.b_accroupi) || m.neuf(0) || m.neuf(1)) fermerDoc(); return; }
    if (mode !== 'jeu') return; if (m.neuf(REG.b_pause)) return pause(true);
    if (choixD) { const y = m.g[1], s = m.tenu(12) || y < -.55 ? -1 : m.tenu(13) || y > .55 ? 1 : 0; repT -= dt; if (!s) repS = ''; else if (repS !== 'c' + s || repT < 0) { repT = .32; repS = 'c' + s; marquerChoix(choixD.i + s); } if (m.neuf(REG.b_agir) || m.neuf(0)) action(); return; }
    const [pas, vue] = REG.msticks === 'droite' ? [m.d, m.g] : [m.g, m.d]; pad.x = pas[0]; pad.y = pas[1]; pad.court = m.tenu(REG.b_courir); pad.agir = m.tenu(REG.b_agir); pad.acc = m.tenu(REG.b_accroupi);
    const l = Math.hypot(...vue); if (l && !cineCible) { const k = Math.pow(l, .9) * 2.7 * dt * REG.mvit / 100 * (vise ? .62 : 1); tourner(-vue[0] * k, -vue[1] * k * REG.mvert / 100 * (REG.minv ? -1 : 1)); }   // douce au centre, vive au bord, un peu freinée sur un objet
    if (m.neuf(REG.b_agir)) action(); if (m.neuf(REG.b_accroupi)) accroupir(); if (m.neuf(REG.b_lanterne)) basculerLanterne(); if (m.neuf(REG.b_pierre)) jeterPierre();
  }
  let choisi = null;                          // cadre dessiné par le jeu : celui du navigateur disparaît quand la page n'a pas le focus
  function marquer() { const a = document.activeElement; if (a === choisi) return; choisi && choisi.classList.remove('choisi'); choisi = a; a && a.classList.add('choisi'); }
  function menuManette(m, dt) {
    marquer();
    if (m.neuf(9) && ecran() === 'pause' || m.neuf(1)) return retourMenu();
    if (ecran() === 'reglages') { if (m.neuf(4)) return Reglages.voisin(-1); if (m.neuf(5)) return Reglages.voisin(1); $('panneaux').scrollTop += m.d[1] * dt * 900; }
    if (ecran() === 'fin' || ecran() === 'preuves') { $(ecran()).scrollTop += (m.g[1] + m.d[1]) * dt * 900; if (Math.hypot(...m.g) && !m.tenu(12) && !m.tenu(13) && !m.neuf(0)) return; }
    if (m.neuf(0)) { const e = document.activeElement; return e && $(ecran()).contains(e) && e.click ? e.click() : naviguer(1); }
    const x = m.g[0], y = m.g[1], s = m.tenu(12) || y < -.55 ? 'h' : m.tenu(13) || y > .55 ? 'b' : m.tenu(14) || x < -.6 ? 'g' : m.tenu(15) || x > .6 ? 'd' : '';
    repT -= dt; if (!s) { repS = ''; return; } if (s === repS && repT > 0) return; repT = s === repS ? .11 : .38; repS = s;
    if (s === 'h') naviguer(-1); else if (s === 'b') naviguer(1); else Reglages.ajuster(s === 'g' ? -1 : 1);
  }
  let avisT = 0; function avis(x, d = 3200) { $('avis').textContent = x; $('avis').classList.add('la'); clearTimeout(avisT); avisT = setTimeout(() => $('avis').classList.remove('la'), d); }
  // textes d'aide selon ce que le joueur a en main
  function aides() {
    const N = Reglages.nomTouche, m = source === 'manette', dg = source === 'doigt', B = Manette.nom, marche = ['avancer', 'gauche', 'reculer', 'droite'].map(k => N(REG[k])).join(' ');
    aides.mots = m ? { regard: REG.msticks === 'droite' ? 'gauche' : 'droit', pas: REG.msticks === 'droite' ? 'droit' : 'gauche', courir: B(REG.b_courir), agir: B(REG.b_agir), accroupi: B(REG.b_accroupi), lanterne: B(REG.b_lanterne), pierre: B(REG.b_pierre) } : dg ? { agir: 'le bouton Souffle', accroupi: 'Bouton Se baisser', lanterne: 'Bouton Lampe', pierre: 'Bouton Pierre', courir: '', marche: '' } : { marche, courir: N(REG.courir), agir: N(REG.agir), accroupi: N(REG.accroupi), lanterne: N(REG.lanterne), pierre: N(REG.pierre) };
    const w = aides.mots, L = m ? [['Marcher', 'Stick ' + w.pas], ['Regarder', 'Stick ' + w.regard], ['Agir, retenir son souffle', w.agir], ['Courir', w.courir], ['S’accroupir, sortir d’une cachette', w.accroupi], ['Lampe', w.lanterne], ['Jeter une pierre', w.pierre], ['Pause', B(REG.b_pause)]]
      : dg ? [['Marcher', 'Rond de gauche'], ['Courir', 'Pousser le rond à fond'], ['Regarder', 'Glisser à droite'], ['Agir', 'Bouton du milieu'], ['Se baisser, lampe, pierre', 'Boutons de droite']] : [['Marcher', marche + ' ou flèches'], ['Courir', w.courir], ['Regarder', 'Souris'], ['Agir, retenir son souffle', w.agir + ' ou clic'], ['S’accroupir, sortir d’une cachette', w.accroupi], ['Lampe', w.lanterne], ['Jeter une pierre', w.pierre], ['Pause', 'Échap ou ' + N(REG.pause)]];
    $('commandes').replaceChildren(...L.map(([a, b]) => { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); return d; }));
    document.querySelectorAll('.passer').forEach(e => e.textContent = m ? B(0) + ' pour passer' : dg ? 'Touchez pour passer' : 'Clic ou Entrée pour passer');
    $('doc').querySelector('.aide').textContent = m ? B(REG.b_agir) + ' ou ' + B(REG.b_accroupi) + ' pour refermer' : dg ? 'Touchez pour refermer' : 'Clic ou ' + N(REG.agir) + ' pour refermer';
    $('aide-menu').textContent = m ? `${B(4)} et ${B(5)} changent d’onglet. ${B(0)} choisit, ${B(1)} revient.` : dg ? '' : 'Au clavier : flèches pour choisir et régler, Échap pour revenir.';
  }

  // ------------------------------------------------------------ réglages appliqués au jeu
  function appliquer(k) {
    const tout = !k, est = (...L) => tout || L.includes(k);
    if (est('lum')) post.lum.value = REG.lum / 100; if (est('sat')) post.sat.value = .9 * REG.sat / 100; if (est('halo')) post.halo.value = .55 * REG.halo / 100; if (est('grain')) post.grain.value = REG.grain / 100;
    if (est('fov') && !film) { cam.fov = REG.fov; cam.updateProjectionMatrix(); }
    if (est('ombres')) Monde.qualite({ ombres: { sans: 0, normales: 512, fines: 1024 }[REG.ombres] }); if (est('herbe')) Monde.qualite({ herbe: { rare: .25, moyenne: .6, dense: 1 }[REG.herbe] }); if (est('lisse')) Monde.qualite({ lisse: REG.lisse });
    if (est('net', 'ips')) { qualite = REG.net === 'auto' ? 1 : +REG.net; bloquee = REG.net !== 'auto'; avantQ = sansEffet = 0; durees = []; cadrer(); }
    if (est('son')) Son.volume(REG.son / 100); if (est('vamb', 'veff', 'vvoix', 'ecoute', 'sursauts')) Son.regler({ amb: REG.vamb / 100, eff: REG.veff / 100, voix: REG.vvoix / 100, choc: { forts: 1, doux: .35, sans: 0 }[REG.sursauts], casque: REG.ecoute === 'casque' });
    if (est('mvib', 'symb')) { Manette.regler({ force: REG.mvib / 100, symboles: REG.symb }); if (k === 'mvib') Manette.vibrer(.6, .5, 250); }
    if (est('taille', 'fond', 'police', 'point')) { const b = document.body; b.style.setProperty('--z', REG.taille); b.classList.toggle('fond', REG.fond); b.classList.toggle('lisible', REG.police === 'lisible'); b.classList.toggle('sans-point', !REG.point); }
    if (est('sang')) { Gens.sang.value = REG.sang ? 1 : 0; fx.sang.visible = REG.sang; } if (est('objectif') && !tout) montrerObjectif(); if (est('aides') && !REG.aides) $('conseil').classList.remove('la');
    const pris = Reglages.TOUT.filter(o => o.t === 'touche').map(o => REG[o.k]); for (const c of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) FL[c] = !pris.includes(c) || ['avancer', 'reculer', 'gauche', 'droite'].some(q => REG[q] === c);
    $('action').dataset.x = '#'; aides(); redessiner = true;
  }
  function entrees() {
    document.addEventListener('keydown', e => {
      Reglages.apprendre(e); if (e.key !== 'Unidentified') changerSource('clavier');
      if (mode === 'intro' || mode === 'film') { if (/^(Enter|Space|Escape)$/.test(e.code) && !e.repeat) passer && passer(); return; }
      const ec = ecran();
      if (ec) {
        if ((e.code === 'Escape' || (e.code === REG.pause && ec === 'pause')) && !e.repeat) return retourMenu();
        if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); return naviguer(e.code === 'ArrowUp' ? -1 : 1); }
        if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && ec === 'reglages' && Reglages.ajuster(e.code === 'ArrowLeft' ? -1 : 1)) e.preventDefault();
        return;
      }
      if (mode !== 'jeu' && mode !== 'doc') return;
      if (e.code === REG.pause || (e.code === 'Escape' && !document.pointerLockElement)) { if (!e.repeat) pause(true); return; }
      if (choixD) { const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (n && choixD.L[n[1] - 1]) choixD.fin(n[1] - 1); else if (e.code === 'ArrowUp' || e.code === REG.avancer) marquerChoix(choixD.i - 1); else if (e.code === 'ArrowDown' || e.code === REG.reculer) marquerChoix(choixD.i + 1); else if ((e.code === REG.agir || e.code === 'Enter') && !e.repeat) action(); e.preventDefault(); return; }
      if (e.code === REG.agir && !e.repeat) { T[e.code] = true; action(); } if (!e.repeat) { if (e.code === REG.accroupi) accroupir(); if (e.code === REG.lanterne) basculerLanterne(); if (e.code === REG.pierre) jeterPierre(); }
      T[e.code] = true; if (/Arrow|Space|Tab|Page|Home|End|Quote|Slash|Backspace/.test(e.code)) e.preventDefault();
    });
    addEventListener('wheel', e => { if (choixD && Math.abs(e.deltaY) > 2) marquerChoix(choixD.i + Math.sign(e.deltaY)); }, { passive: true });
    document.addEventListener('keyup', e => { T[e.code] = false; });
    addEventListener('blur', () => { for (const k in T) T[k] = false; });
    document.addEventListener('pointerlockerror', sansVerrou);
    document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === $('vue'); if (l) tient = dejaPris = true; else if (tient) { tient = false; if (mode === 'jeu' || mode === 'doc') pause(true); else if (mode === 'film' || mode === 'intro') passer && passer(); } });
    document.addEventListener('mousemove', e => { if (!doigt && Math.abs(e.movementX) + Math.abs(e.movementY) > 4) changerSource('clavier'); if (document.pointerLockElement) regarder(e.movementX, e.movementY); else if (glisse && glisse.souris) { regarder((e.clientX - glisse.x) * 2, (e.clientY - glisse.y) * 2); glisse.d += Math.abs(e.clientX - glisse.x) + Math.abs(e.clientY - glisse.y); glisse.x = e.clientX; glisse.y = e.clientY; } });
    let passeT = 0; addEventListener('pointerdown', e => { Son.reveiller(); if (e.pointerType === 'mouse' && !doigt) changerSource('clavier'); if ((mode === 'intro' || mode === 'film') && performance.now() - passeT > 500) { passeT = performance.now(); passer && passer(); } });
    addEventListener('click', () => { passeT = performance.now(); }, true); addEventListener('keydown', () => Son.reveiller());
    $('vue').addEventListener('mousedown', e => { if (e.button || doigt) return; if (document.pointerLockElement || !verrou) T.souris = true; if (!document.pointerLockElement) { glisse = { souris: 1, x: e.clientX, y: e.clientY, d: 0 }; if (mode === 'jeu' && verrou) { capturer(); return; } } else action(); });
    addEventListener('mouseup', () => { T.souris = false; if (glisse && glisse.souris) { if (!verrou && glisse.d < 6) action(); glisse = null; } });
    $('doc').addEventListener('click', fermerDoc); $('action').addEventListener('click', () => { if (doigt) action(); });
    $('action').addEventListener('touchstart', () => T.doigt = true, { passive: true }); $('action').addEventListener('touchend', () => T.doigt = false);
    for (const [id, f] of [['t-acc', accroupir], ['t-lan', basculerLanterne], ['t-pierre', jeterPierre]]) $(id).addEventListener('click', f); $('t-souffle').addEventListener('touchstart', () => T.doigt = true, { passive: true }); for (const q of ['touchend', 'touchcancel']) $('t-souffle').addEventListener(q, () => T.doigt = false);
    // tactile
    addEventListener('touchstart', () => { if (!doigt) { doigt = true; document.body.classList.add('doigt'); } changerSource('doigt'); }, { passive: true });
    const m = $('manche'); let im = null;
    const bouge = q => { const r = m.getBoundingClientRect(), x = (q.clientX - r.left - 60) / 52, y = (q.clientY - r.top - 60) / 52, l = Math.max(1, Math.hypot(x, y)); tact.x = x / l; tact.y = y / l; m.firstElementChild.style.transform = `translate(${tact.x * 40}px,${tact.y * 40}px)`; };
    m.addEventListener('touchstart', e => { im = e.changedTouches[0].identifier; bouge(e.changedTouches[0]); e.preventDefault(); }, { passive: false });
    m.addEventListener('touchmove', e => { for (const q of e.changedTouches) if (q.identifier === im) bouge(q); e.preventDefault(); }, { passive: false });
    const lache = () => { im = null; tact.x = tact.y = 0; m.firstElementChild.style.transform = ''; }; m.addEventListener('touchend', lache); m.addEventListener('touchcancel', lache);
    let ig = null, gx = 0, gy = 0; const v = $('vue');
    v.addEventListener('touchstart', e => { const q = e.changedTouches[0]; ig = q.identifier; gx = q.clientX; gy = q.clientY; }, { passive: true });
    v.addEventListener('touchmove', e => { for (const q of e.changedTouches) if (q.identifier === ig) { regarder((q.clientX - gx) * 2.6, (q.clientY - gy) * 2.6); gx = q.clientX; gy = q.clientY; } }, { passive: true });
    $('menu-t').addEventListener('click', () => pause(true));
    // menus
    $('commencer').addEventListener('click', () => commencer(null)); $('reprendre').addEventListener('click', () => commencer(lire('partie')));
    $('nuits').addEventListener('click', () => commencer(lire('compte')));
    $('revoir').addEventListener('click', revoir); $('voir-preuves').addEventListener('click', ouvrirPreuves); $('fin-preuves').addEventListener('click', ouvrirPreuves); $('fermer-preuves').addEventListener('click', fermerPreuves); $('ouvrir-reglages').addEventListener('click', ouvrirReglages); $('regler').addEventListener('click', ouvrirReglages); $('fermer-reglages').addEventListener('click', fermerReglages);
    $('continuer').addEventListener('click', () => pause(false));
    const accueil = () => { $('pause').hidden = true; pauseTitre = false; $('hud').style.opacity = ''; $('fin').hidden = true; $('hud').hidden = true; Son.pause(false); Son.silence(.5); remise(); titre(); }; $('quitter').addEventListener('click', accueil); $('rejouer').addEventListener('click', accueil);
    Reglages.construire(); Reglages.quand(appliquer);
    $('r-plein').addEventListener('click', async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch (e) { avis('Le navigateur refuse le plein écran ici. Essayez la touche F11.'); } });
    document.addEventListener('fullscreenchange', () => { $('r-plein').textContent = document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran'; });
    let essaiSon = false; $('r-test').addEventListener('click', async () => {        // un bruit, une voix, un pas : chaque famille s'entend
      if (essaiSon) return; essaiSon = true; const b = $('r-test'), x = b.textContent; try { if (!Son.pret) { b.textContent = 'Préparation du son'; await Son.charger(); appliquer('son'); appliquer('vamb'); } } catch (e) { }
      b.textContent = 'Écoutez'; const c = cam.position, d = V(1, 0, 0).applyQuaternion(cam.quaternion), p = k => [c.x + d.x * k, c.y, c.z + d.z * k]; Son.pause(false); Son.oreille(c, V(0, 0, -1).applyQuaternion(cam.quaternion));
      const L = {}; if (pauseTitre) { L.on = 1; Son.boucle('mine', .4, .6); } Son.jouer('pas_nu0', { v: 1, p: p(-3), d: .5 }); Son.jouer('pas_nu1', { v: 1, p: p(3), d: 1.1 }); setTimeout(() => dite('E: Il y a quelqu’un ?', { tete: () => { const q = p(-2); return V(...q); } }), 1800);
      setTimeout(() => { if (L.on) Son.silence(.6); setTimeout(() => { if (mode === 'pause' && !pauseTitre) Son.pause(true); b.textContent = x; essaiSon = false; }, 700); }, 3400);
    });
    addEventListener('gamepadconnected', () => { }); addEventListener('gamepaddisconnected', () => { });   // certains navigateurs n'exposent la manette qu'à ce prix
    addEventListener('resize', () => { cadrer(); redessiner = true; }); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'jeu' && !JEU.essai) pause(true); });
  }
  function cadrer() { const l = innerWidth, h = innerHeight; Monde.taille(l, h, Math.min(qualite * Math.min(devicePixelRatio || 1, 1.5), 1920 / l)); }
  function titre() { mode = 'titre'; HIST.titre(); post.noir.value = 1; noirCible = 0; vitNoir = 1.2; $('titre').classList.remove('part'); const s = lire('partie'), f = lire('fins') || []; $('reprendre').hidden = !(s && s.etape); $('nuits').hidden = !(lire('compte') && f.length); $('fins-vues').hidden = !f.length; $('fins-vues').textContent = f.length + (f.length > 1 ? ' fins vues sur 5 : ' : ' fin vue sur 5 : ') + f.map(k => TXT.fins[k].n).join(', ') + '.'; $(s && s.etape ? 'reprendre' : 'commencer').focus({ preventScroll: true }); }

  let passer = null;
  const carton = (x, petit) => { const c = $('carton'); c.querySelector('p').textContent = x; c.querySelector('em').textContent = petit || ''; c.classList.add('la'); };
  const auNoir = async (ms = 700) => { $('carton').classList.remove('la'); await new Promise(r => setTimeout(r, ms)); };
  // le son se prépare derrière le premier carton ; il faut environ cinq secondes
  async function preparerSon(suivi, mini) {
    const t0 = performance.now(); if (!Son.pret) await new Promise(r => setTimeout(r, 600));      // le temps du fondu au noir : le calcul des sons fige l'image
    if (!Son.pret) try { await Son.charger(suivi); } catch (e) { console.warn('son', e); }
    appliquer('son'); appliquer('vamb'); if (Son.bloque) { Son.reveiller(); setTimeout(() => { if (Son.bloque) avis('Le navigateur coupe le son. Cliquez une fois dans la page pour l’entendre.', 9000); }, 600); }
    await new Promise(r => setTimeout(r, Math.max(0, mini - (performance.now() - t0))));
  }
  function partir() { mode = 'intro'; $('titre').classList.add('part'); document.activeElement && document.activeElement.blur(); capturer(); noirCible = 1; vitNoir = 9; const c = $('carton'); c.style.pointerEvents = ''; c.querySelector('small').hidden = true; }
  // l'ouverture : le petit film des faits réels, puis l'avertissement
  async function ouverture() {
    carton(...TXT.faits.avant); const im = chargerImages(); await preparerSon(null, 4600); await im; await auNoir(600);
    await jouerFilm(); mode = 'intro'; $('carton').querySelector('small').hidden = false; carton(...TXT.avertissement); await dormir(7800); await auNoir();
  }
  async function commencer(s) {
    if (mode !== 'titre') return; partir();
    if (s) { carton(''); await preparerSon(k => { $('carton').querySelector('p').textContent = 'La mine revient… ' + Math.round(k * 100) + ' %'; }, 0); }
    else { await ouverture(); carton(TXT.debut); await dormir(7200); }
    $('carton').classList.remove('la'); post.noir.value = 1; vitNoir = .8; jouerPartie(s); dans(3, () => vitNoir = 3);
  }
  // depuis l'écran titre : revoir les faits, puis revenir. La partie enregistrée n'est pas touchée.
  async function revoir() { if (mode !== 'titre') return; partir(); await ouverture(); document.exitPointerLock && document.exitPointerLock(); Son.silence(1.5); $('carton').querySelector('small').hidden = true; remise(); titre(); $('revoir').focus({ preventScroll: true }); }

  // ------------------------------------------------------------ le film des faits réels, tourné en direct dans le décor
  let film = null;
  const entreP = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const PLANS = [];                          // rempli par histoire.js
  // les documents arrivent pendant le premier carton ; s'il en manque un, son texte reste lisible
  const IMAGES = {}, calme = matchMedia('(prefers-reduced-motion:reduce)');
  function chargerImages() { return Promise.race([Promise.all(PLANS.filter(p => p.doc).map(p => { const i = IMAGES[p.doc] = IMAGES[p.doc] || Object.assign(new Image(), { src: 'preuves/' + p.doc, alt: '' }); return i.decode().catch(() => { }); })), new Promise(r => setTimeout(r, 6000))]); }
  function montrerPlan(p) {
    const e = $('film'), x = TXT.faits[p.x], f = e.querySelector('.feuille'); e.className = p.doc ? 'document' : x.o ? 'citation' : ''; e.querySelector('.etiquette').textContent = x.e; $('piece').style.opacity = 0;
    if (p.doc) { f.className = 'feuille ' + p.x; f.replaceChildren(IMAGES[p.doc], ...(p.marques || []).map(m => { const i = document.createElement('i'); i.style.cssText = `left:${m[0]}%;top:${m[1]}%;width:${m[2]}%;height:${m[3]}%`; return i; })); }
    ['p', 'q', 'cite'].forEach((n, i) => { const o = e.querySelector(n); o.className = ''; o.textContent = [x.t, x.o || '', x.s][i]; });
  }
  function jouerFilm() {
    return new Promise(ok => {
      mode = 'film'; noirCible = 0; $('film').hidden = false; film = { i: -1, s: 9, d: 0, ok }; passer = () => { if (film) film.fin = true; };
    });
  }
  function animFilm(dt) {
    const f = film, p0 = PLANS[f.i], T3 = $('film').querySelectorAll('p,q,cite'); f.s += dt;
    if (f.fin || !p0 || f.s >= p0.d) {
      if (f.fin || ++f.i >= PLANS.length) { film = passer = null; $('film').hidden = true; cam.fov = REG.fov; cam.updateProjectionMatrix(); post.noir.value = noirCible = 1; Son.silence(1.2); etat.muet = true; HIST.vide(); f.ok(); return; }
      f.s = 0; mode = 'film'; PLANS[f.i].pose(); montrerPlan(PLANS[f.i]); f.dit = false;
    }
    const p = PLANS[f.i], voile = Math.max(1 - f.s / .45, (f.s - p.d + .35) / .35, 0), dit = f.s > .35 && f.s < p.d - .4; post.peur.value = post.eau.value = 0;
    if (dit !== f.dit) { f.dit = dit; T3.forEach(o => o.className = dit ? 'la' : ''); }
    if (p.doc) {                                                                  // un document posé sur la table : la caméra s'en approche doucement
      const k = f.s / p.d, z = borne((k - .12) / .74, 0, 1), e = z * z * (3 - 2 * z), o = $('piece'), h = o.querySelector('.feuille'); post.noir.value = 1; o.style.opacity = 1 - voile;
      h.style.transform = `rotate(${p.r}deg) scale(${calme.matches ? 1 : 1 + .05 * k})`; if (p.zoom) { const i = IMAGES[p.doc]; i.style.transformOrigin = p.zoom[0] + '% ' + p.zoom[1] + '%'; i.style.transform = `scale(${1 + (p.zoom[2] - 1) * e})`; }
      h.querySelectorAll('i').forEach((m, i) => { const w = borne((f.s - p.marques[i][4]) / .5, 0, 1); m.style.transform = `scaleX(${1 - (1 - w) * (1 - w)})`; }); return;
    }
    const [a, b, c, d, fov, k] = p.im(f.s / p.d), q = k * k * (3 - 2 * k) * .5 + k * .5, pos = entreP(a, b, q), but = entreP(c, d, q);
    cam.position.set(pos[0], pos[1] + Math.sin(t * .9) * .01, pos[2]); cam.lookAt(...but); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } Son.oreille(cam.position, V(0, 0, -1).applyQuaternion(cam.quaternion));
    post.noir.value = voile;
  }
  const dormir = ms => new Promise(r => { const k = setTimeout(fin, ms); function fin() { clearTimeout(k); passer = null; r(); } passer = fin; });
  function jouerPartie(s) {
    mode = 'jeu'; cine = null; $('hud').hidden = false; $('objectif').dataset.x = ''; $('objectif').classList.remove('la'); etat.muet = false; remise(); etat.f = s ? JSON.parse(JSON.stringify(s.f)) : {}; HIST.aller(s ? s.etape : 0); noirCible = 0; $('carton').querySelector('small').hidden = true;
    if (!JEU.essai) dans(1, () => { const a = !(s && s.etape); if (a || !(verrou || source !== 'clavier')) dire((source === 'doigt' ? TXT.aide.doigt : source === 'manette' ? TXT.aide.manette : verrou ? TXT.aide.souris : TXT.aide.glisser).replace(/\{(\w+)\}/g, (_, k) => aides.mots[k] || ''), { d: 5 }); });
  }
  // entre deux nuits : fondu, titre, puis la suite
  async function chapitre(k, f, d = 3.4) { J.fige = true; objectif(''); noirCible = 1; vitNoir = 1.6; await attendre(1.8); effacer(); const x = TXT.cartes[k]; if (x) { const c = $('carton'); c.querySelector('p').textContent = x[0]; c.querySelector('em').textContent = x[1]; c.querySelector('small').hidden = true; c.classList.add('la'); c.style.pointerEvents = 'none'; await attendre(d); c.classList.remove('la'); await attendre(.7); } f(); noirCible = 0; vitNoir = 1.1; J.fige = false; dans(2, () => vitNoir = 3); }
  function terminer(html) { mode = 'fin'; document.exitPointerLock && document.exitPointerLock(); $('hud').hidden = true; $('fin').hidden = false; $('fin').scrollTop = 0; ecrire('partie', null); $('rejouer').focus({ preventScroll: true }); }

  // ------------------------------------------------------------ démarrage
  let der = 0, durees = [], avantQ = 0, sansEffet = 0, bloquee = false;
  // netteté réglée sur la machine : durée médiane d'une image, mesurée en jeu seulement
  function adapter(m) {
    if (bloquee || m > 200) return; const vise = REG.ips ? 1250 / REG.ips : 0;          // ne pas confondre une limite choisie avec une machine lente
    if (m > Math.max(21, vise) && qualite > .5) {
      sansEffet = avantQ && m > avantQ * .93 ? sansEffet + 1 : 0; avantQ = m;
      if (sansEffet >= 3) { qualite = 1; bloquee = true; } else qualite = Math.max(.5, qualite - .13);   // baisser ne sert à rien : l'écran est bridé, on rend la netteté
      cadrer();
    } else if (m < Math.max(13.5, vise * .7) && qualite < 1) { qualite = Math.min(1, qualite + .08); avantQ = 0; cadrer(); }
  }
  function image(ms) {
    requestAnimationFrame(image); if (JEU.essai) return; if (REG.ips && ms - der < 1000 / REG.ips - 3) return;
    const dt = Math.min(.05, (ms - der) / 1000 || .016); if (mode === 'jeu') durees.push(ms - der); der = ms;
    if (durees.length === 90) { adapter(durees.sort((a, b) => a - b)[45]); durees = []; }
    manette(dt);
    if (mode === 'pause' && !pauseTitre) { if (redessiner) { redessiner = false; lanterne(0); Monde.rendre(); } return; }   // image figée, refaite quand un réglage change
    tic(dt); Monde.rendre();
  }
  async function demarrer(hot) {
    const barre = $('charge');
    try {
      if (!window.THREE || !THREE.GLTFLoader) throw new Error('bibliothèque 3D absente');
      R = new THREE.WebGLRenderer({ canvas: $('vue'), antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.outputEncoding = THREE.LinearEncoding; R.toneMapping = THREE.NoToneMapping;
      W = await Monde.charger(R, cam, k => { barre.firstElementChild.style.transform = `scaleX(${k})`; }); ({ N, M, PT, D } = W); ({ fx, lum, post } = Monde); Gens.charger(Monde.gens, W.scene);
      W.scene.add(LG); const l2 = N.lanterne.clone(); l2.visible = true; l2.position.set(0, 0, 0); l2.traverse(o => o.castShadow = false); LG.add(l2); LG.scale.setScalar(.92); LG.add(N.flamme); N.flamme.position.set(0, .08, 0); N.flamme.traverse(o => { if (o.isMesh && !o.userData.bas) { o.geometry.translate(0, -.08, 0); o.userData.bas = 1; } });
      portes(); Chemins.preparer(D, PORTES); HIST = HISTOIRE; Mort.creer({ J, REG, PT, PORTES, dansEau, porte: (n, b, o) => porte(n, b, { ...o, lui: 1 }), prise, trembler, zoneDe, interieurDe, rondes: () => HIST.rondes(), vu: () => { peurCible = 1; trembler(.4); }, perdu: () => { } });
      HIST.preparer(); actionsPortes(); entrees(); remise(); appliquer(); barre.hidden = true; $('choix').hidden = false; titre();
      if (hot && hot.partie && !lire('partie')) ecrire('partie', hot.partie), $('reprendre').hidden = false;
      R.compile(W.scene, cam); requestAnimationFrame(image);
      window.claude?.hot?.snapshot?.(() => ({ partie: lire('partie') }));
    } catch (e) { console.error(e); barre.className = 'erreur'; barre.querySelector('span').textContent = 'Le jeu n’a pas pu se charger (' + e.message + '). Rechargez la page, ou essayez un navigateur récent avec l’accélération graphique activée.'; }
  }

  return {
    essai: false, lent: 1, bord: null, etat, J, T, REG, PORTES, PLANS, FIL: null, pad, ACT, V, borne, ecart, capVers, avant, zoneDe, interieur, interieurDe, lire, ecrire, capVersDe: (a, b, x, z) => Math.atan2(a - x, b - z),
    dans, attendre, annuler, dire, effacer, objectif, conseil, parler, choisir, lireDoc, agir, passage, fait, sauver, porte, fermee, lanterneSur, hudObjets, jauge, seCacher, sortir, dite, dansEau, visage, prise, trembler, vueSur, placer, remise, chapitre, terminer, carton: (...a) => carton(...a), tientAgir,
    noir(v, vit = 3) { noirCible = v; vitNoir = vit; }, peur(v) { peurCible = Math.max(peurCible, v); }, aux(v) { auxCible = v; }, voir(yaw, pitch, v = 2, d) { cineCible = yaw === null ? null : { yaw, pitch, v, fin: d ? t + d : 0 }; }, retour(f) { retour = f; }, passages: () => passages,
    demarrer, tic, manette, pause, ecran, appliquer, passer: () => passer && passer(), commencer, jouerPartie, action, accroupir, basculerLanterne, jeterPierre, fermerDoc: () => { docT = 0; fermerDoc(); }, rendre: () => Monde.rendre(),
    set cine(f) { cine = f; }, get cine() { return cine; }, get film() { return film; }, get source() { return source; }, get vise() { return vise; }, get mode() { return mode; }, set mode(m) { mode = m; }, get t() { return t; }, get cam() { return cam; }, get choix() { return choixD; }, get parole() { return parole; }, get saute() { return saute; }, get monde() { return { N, M, PT, D, fx, lum, post, scene: W.scene, R }; }, get qualite() { return qualite; }, get lan() { return LG; },
  };
})();
