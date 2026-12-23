// Joueur, interactions, déroulé de l'histoire. Attention : dévoile l'histoire.
'use strict';
const JEU = (() => {
  const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x)), mod = (a, b) => ((a % b) + b) % b, ecart = (a, b) => mod(a - b + Math.PI, TAU) - Math.PI;
  const CLE = 'sept-chasseurs-1';
  const REG = Reglages.v;                    // tous les réglages du joueur, voir reglages.js
  function lire(k) { try { return JSON.parse(localStorage.getItem(CLE + k)); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(CLE + k, JSON.stringify(v)); } catch (e) { } }

  const cam = new THREE.PerspectiveCamera(68, 1, .06, 1300); cam.rotation.order = 'YXZ';
  let R, N, M, PT, D, fx, lum, post, F, ZL, RI, TH0, RISE, ZP, PAL, OUV;
  let mode = 'charge';                       // charge, titre, intro, film, jeu, doc, pause, cine, fin
  let t = 0, qualite = 1;

  // ------------------------------------------------------------ temps, textes
  let taches = [], jeton = 0;
  const dans = (s, f) => taches.push({ t: t + s, f, j: jeton });
  const attendre = s => new Promise(r => dans(s, r));
  const annuler = () => { jeton++; taches = []; };
  let sousFile = [], sousFin = 0;
  function dire(x, o = {}) {
    if (!x) return;
    if (o.vite) { sousFile = []; sousFin = 0; }
    for (const s of [].concat(x)) sousFile.push({ s, d: (o.d || 1.5 + s.length * .052) * REG.duree, voix: o.voix });
  }
  const effacer = () => { sousFile = []; sousFin = 0; $('soustitre').className = ''; };
  let objFin = 0;
  function objectif(x) { const e = $('objectif'); if (e.dataset.x === x) return; e.dataset.x = x; e.classList.remove('la'); objFin = 0; setTimeout(() => { if (e.dataset.x !== x) return; e.textContent = x; montrerObjectif(); }, 700); }
  function montrerObjectif() { const e = $('objectif'), o = REG.objectif; objFin = o === 'bref' ? t + 8 : 0; e.classList.toggle('la', !!e.dataset.x && o !== 'jamais'); }

  // ------------------------------------------------------------ joueur
  const J = { p: V(0, 0, 0), y: 0, yaw: 0, pitch: 0, v: V(0, 0, 0), pas: 0, phase: 0, zone: 'dehors', sol: 'terre', lanterne: false, court: false, fige: false, tremble: 0, oeil: 1.66 };
  const T = {}, tact = { x: 0, y: 0 };
  const PORTES = {};
  let colliders = [];
  const avant = () => V(-Math.sin(J.yaw), 0, -Math.cos(J.yaw));

  function surfaces(x, z, y) {
    const r = Math.hypot(x, z);
    if (y > ZL - 1.2 && r < 3.8) return [ZL];
    if (r < RI || (r < 3.3 && z > 0 && Math.abs(x) < .5)) {
      const L = [F];
      if (r < RI) {
        const rel = mod(Math.atan2(-z, x) - TH0, TAU);
        for (let n = 0; n < 4; n++) L.push(F + RISE * (rel / TAU + n) + .1);
        if (rel <= PAL) L.push(ZP);
      }
      return L;
    }
    if (Math.abs(x) < 7.05 && z > 2.7 && z < 11.05) return [F];
    if (Math.abs(x) < .85 && z >= 11.05 && z < 11.72) return [D.sol + .16];
    return [Monde.sol(x, z)];
  }
  const dansMaison = (x, z) => Math.abs(x) < 7.05 && z > 2.7 && z < 11.04;
  function zoneDe(x, z, y) {
    const r = Math.hypot(x, z);
    if (y > ZL - 1.2 && r < 3.9) return r < 2.45 ? 'lampe' : 'galerie';
    if (r < RI + .02 || (Math.abs(x) < .5 && z > 0 && z < 3.1 && r < 3.15 && y < F + .8)) return 'tour';
    if (dansMaison(x, z)) return Math.abs(x) < 1.06 ? 'couloir' : x < 0 ? (z > 6.9 ? 'cuisine' : 'chambre') : (z > 6.9 ? 'bureau' : 'reserve');
    if (z < 17 && z > -7 && Math.abs(x) < 13) return 'enclos';
    const c = PT.chapelle.p; if (Math.abs(x - c[0]) < 1.5 && Math.abs(z - c[2]) < 1.2) return 'chapelle';
    return 'dehors';
  }
  const interieur = z => z !== 'dehors' && z !== 'enclos' && z !== 'galerie';

  function deplacer(dx, dz) {
    const RA = .27, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .09));
    for (let k = 0; k < n; k++) for (const [ax, az] of [[dx / n, 0], [0, dz / n]]) {
      let x = J.p.x + ax, z = J.p.z + az;
      const r0 = Math.hypot(J.p.x, J.p.z), haut = J.p.y > ZL - 1.2;
      let r = Math.hypot(x, z);
      const serre = q => { x *= q / r; z *= q / r; r = q; };
      if (haut) {
        const c = Math.cos(OUV.a), s = -Math.sin(OUV.a), lat = Math.abs(-x * s + z * c), face = x * c + z * s > 0;
        if (r < (Math.abs(z) < .5 && x > 0 ? 1.34 : 1.22)) serre(Math.abs(z) < .5 && x > 0 ? 1.34 : 1.22);
        if (!(face && lat < .24)) { if (r0 < 2.45 && r > 2.2) serre(2.2); if (r0 >= 2.45 && r < 2.72) serre(2.72); }
        if (r > 3.4) serre(3.4);
      } else if (J.zone === 'tour') {
        if (Math.abs(x) < .5 && z > 1.5 && J.p.y < F + .8 && !fermee('porte_tour_', x, z)) { if (r > RI - .3) x = borne(x, -.24, .24); }
        else if (r > RI - .28) serre(RI - .28);
        if (r < .48) serre(.48);
      } else if (r < 3.34 && !dansMaison(x, z) && !(z > 2.7 && Math.abs(x) < 7)) serre(3.34);
      // boîtes
      const y0 = J.p.y + .32, y1 = J.p.y + 1.6;
      const pousse = b => {
        if (b[4] > y1 || b[5] < y0) return;
        const qx = borne(x, b[0], b[2]), qz = borne(z, b[1], b[3]), ex = x - qx, ez = z - qz, d = ex * ex + ez * ez;
        if (d >= RA * RA) return;
        if (d > 1e-9) { const l = Math.sqrt(d); x = qx + ex / l * RA; z = qz + ez / l * RA; }
        else { const m = [x - b[0], b[2] - x, z - b[1], b[3] - z], i = m.indexOf(Math.min(...m)); if (i === 0) x = b[0] - RA; else if (i === 1) x = b[2] + RA; else if (i === 2) z = b[1] - RA; else z = b[3] + RA; }
      };
      if (!haut) { for (const b of colliders) if (b[0] - 1 < x && b[2] + 1 > x && b[1] - 1 < z && b[3] + 1 > z) pousse(b); for (const k2 in PORTES) if (PORTES[k2].box && PORTES[k2].a < .5) pousse(PORTES[k2].box); }
      // sol
      const S = surfaces(x, z, J.p.y); let h = -99, sup = 99;
      for (const s of S) if (s <= J.p.y + .6 && s > h) h = s;
      for (const s of S) if (s > h + .3 && s < sup) sup = s;
      if (h < -50 || sup - .3 < h + 1.72) continue;
      const zn = zoneDe(x, z, J.p.y), bati = interieur(zn) || zn === 'galerie';
      if (bati && zn !== 'chapelle' && h < J.p.y - .75) continue;
      if (!bati) {
        const m = Math.hypot(ax, az) || 1, hv = Monde.sol(x + ax / m * .5, z + az / m * .5);
        if (h < 2.4 || Math.abs(hv - h) > .60) { if (Monde.sol(x, z, Monde.G0.dur) < 100 || hv < h - .9) continue; }
        if (etat.bord && !etat.bord(x, z)) continue;
      }
      J.p.x = x; J.p.z = z; J.solY = h;
    }
  }
  function fermee() { const p = PORTES.porte_tour; return p && p.a < .5; }
  function placer(x, y, z, yaw, pitch = 0) { J.p.set(x, y, z); J.solY = y; J.y = y; J.yaw = yaw; J.pitch = pitch; J.v.set(0, 0, 0); J.zone = zoneDe(x, z, y); }

  let echo = null;                           // pas qui répondent aux vôtres
  function bruitPas(force) {
    const z = J.zone; let s = 'terre';
    if (z === 'couloir' || z === 'tour' || z === 'chapelle') s = 'pierre'; else if (z === 'lampe' || z === 'galerie') s = 'metal'; else if (interieur(z)) s = 'bois';
    else { const x = J.p.x, q = J.p.z; s = Monde.sol(x, q, Monde.G0.dur) > 90 ? 'pierre' : Monde.sol(x, q, Monde.G0.terre) > 90 || z === 'enclos' ? 'terre' : 'herbe'; }
    J.sol = s;
    Son.jouer('pas_' + s + (Math.random() * 3 | 0), { v: (s === 'metal' ? .34 : .42) * force, t: .92 + Math.random() * .16, r: interieur(z) ? .35 : 0 });
    if (echo) { const e = echo; for (let k = 0; k < (e.n || 1); k++) dans(e.retard + k * .17, () => { if (echo === e) Son.jouer('pas_' + (e.s || s) + (Math.random() * 3 | 0), { v: e.v, t: .8, p: e.ou(k), r: .5 }); }); e.dernier = t; }
  }

  function bouger(dt) {
    const fl = k => T[k] && FL[k] ? 1 : 0;   // les flèches marchent toujours, sauf si elles servent à autre chose
    let ix = (T[REG.droite] || fl('ArrowRight') ? 1 : 0) - (T[REG.gauche] || fl('ArrowLeft') ? 1 : 0) + tact.x + pad.x, iz = (T[REG.avancer] || fl('ArrowUp') ? 1 : 0) - (T[REG.reculer] || fl('ArrowDown') ? 1 : 0) - tact.y - pad.y;
    const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
    if (J.fige) ix = iz = 0;
    const cc = !!(T[REG.courir] || (REG.courir === 'ShiftLeft' && T.ShiftRight) || pad.court);
    if (REG.course === 'basculer') { if (cc && !J.cc) J.bascule = !J.bascule; if (l < .1) { if (t - J.arret > .5) J.bascule = false; } else J.arret = t; } else J.bascule = false;
    J.cc = cc; J.court = (REG.course === 'basculer' ? J.bascule : cc) || Math.hypot(tact.x, tact.y) > .96;
    const zi = interieur(J.zone), vit = J.zone === 'tour' ? (J.court ? 2.5 : 1.75) : zi ? (J.court ? 3 : 1.95) : (J.court ? 4.5 : 2.55);
    const s = Math.sin(J.yaw), c = Math.cos(J.yaw), k = 1 - Math.exp(-dt * 9);
    J.v.x += ((ix * c - iz * s) * vit - J.v.x) * k; J.v.z += ((-ix * s - iz * c) * vit - J.v.z) * k;
    const x0 = J.p.x, z0 = J.p.z;
    if (Math.hypot(J.v.x, J.v.z) > .02) deplacer(J.v.x * dt, J.v.z * dt);
    J.p.y += (J.solY - J.p.y) * (1 - Math.exp(-dt * 13)); if (Math.abs(J.solY - J.p.y) > 1.5) J.p.y = J.solY;
    const d = Math.hypot(J.p.x - x0, J.p.z - z0), long = J.court ? 1.02 : .74;
    J.bouge = d / Math.max(dt, 1e-4) > .4;
    J.pas += d; J.phase += d / long * Math.PI;
    if (J.pas > long) { J.pas = 0; bruitPas(J.court ? 1.25 : .85); }
    J.zone = zoneDe(J.p.x, J.p.z, J.p.y);
    J.oeil = (J.zone === 'chapelle' || Math.abs(J.p.x - PT.chapelle.p[0]) < .5 && Math.abs(J.p.z - PT.chapelle.p[2] + 1.45) < .5) ? 1.5 : 1.66;
  }
  let oeilY = 1.66, tremAv = 0;
  function camera(dt) {
    oeilY += (J.oeil - oeilY) * (1 - Math.exp(-dt * 8));
    const a = J.bouge ? REG.tete / 100 : 0; J.amp = (J.amp || 0) + (a - (J.amp || 0)) * (1 - Math.exp(-dt * 6));
    const tr = J.tremble * REG.secousses / 100; if (J.tremble > tremAv + .25) Manette.vibrer(Math.min(1, J.tremble / 1.4), Math.min(1, J.tremble / 2), 180 + J.tremble * 260); J.tremble *= Math.exp(-dt * 2.2); tremAv = J.tremble;
    cam.position.set(J.p.x + Math.cos(J.yaw) * Math.sin(J.phase) * .018 * J.amp, J.p.y + oeilY - Math.abs(Math.cos(J.phase)) * .032 * J.amp + Math.sin(t * 1.1) * .004, J.p.z - Math.sin(J.yaw) * Math.sin(J.phase) * .018 * J.amp);
    cam.rotation.set(J.pitch + (Math.sin(t * 31) + Math.sin(t * 47)) * .011 * tr, J.yaw + (Math.sin(t * 37) + Math.cos(t * 53)) * .011 * tr, Math.sin(J.phase) * .0022 * J.amp);
    Son.oreille(cam.position, V(0, 0, -1).applyQuaternion(cam.quaternion));
  }

  // ------------------------------------------------------------ lanterne
  const LG = new THREE.Group(); let lanBal = V(0, 0, 0), lanYaw = 0, lanV = 1, lanCible = 1;
  function lanterne(dt) {
    LG.visible = J.lanterne; lanV += (lanCible - lanV) * (1 - Math.exp(-dt * 5));
    lanYaw += ecart(J.yaw, lanYaw) * (1 - Math.exp(-dt * 9)); const ret = borne(ecart(lanYaw, J.yaw), -.5, .5);
    const cote = REG.main === 'gauche' ? -1 : 1, vu = Math.tan(cam.fov * Math.PI / 360) / .6745;   // même place à l'écran quel que soit le champ de vision
    const q = V((.31 * cote + ret * .32) * vu, -.50 * vu + Math.sin(J.phase * 2) * .010 * (J.amp || 0) + J.pitch * -.05, -.60).applyEuler(new THREE.Euler(J.pitch * .82, J.yaw, 0, 'YXZ'));
    LG.position.copy(cam.position).add(q); LG.rotation.set(Math.sin(J.phase) * .05 * (J.amp || 0), J.yaw + .5, Math.sin(J.phase * .5) * .06 * (J.amp || 0) + ret * .5);
    const v = .90 + .05 * Math.sin(t * 9.1) + .04 * Math.sin(t * 17.3 + 1) + .05 * Math.sin(t * 5.3) * Math.sin(t * 23);
    const I = J.lanterne && etat.allumee ? 1.10 * lanV * v * REG.feu / 100 : 0;
    N.flamme.visible = I > .06; N.flamme.scale.set(1, .85 + .25 * v * lanV, 1);
    lum.lan.intensity = I; lum.lan.position.copy(LG.position).add(V(0, .20, 0).applyQuaternion(LG.quaternion)); lum.lan.position.y += Math.sin(t * 13) * .004;
    fx.mer.material.uniforms.lan.value.copy(lum.lan.position); fx.mer.material.uniforms.lanI.value = I;
  }

  // ------------------------------------------------------------ portes
  function portes() {
    const S = { porte_entree: 1.75, porte_cuisine: 1.65, porte_chambre: 1.65, porte_bureau: -1.65, porte_reserve: -1.65, porte_tour: -1.6, portail_g: 1.7, portail_d: -1.7 };
    for (const n in S) {
      const o = N[n], p = PT[n], g = n.startsWith('portail');
      const d = PORTES[n] = { o, ouv: S[n], a: 0, but: 0, vit: 1.5, c: g ? PT.portail.p : p.c, r: 1.9 };
      if (!g) { const [x, , z] = p.c, e = .05, l = p.l / 2; d.box = p.axe === 'x' ? [x - l, z - e, x + l, z + e, F - 1, F + 2.1] : [x - e, z - l, x + e, z + l, F - 1, F + 2.1]; }
      else if (n === 'portail_g') d.box = [-.76, 16.94, .76, 17.06, 20, 29.2];
    }
  }
  function porte(n, ouverte, o = {}) {
    const d = PORTES[n], b = ouverte ? 1 : 0; if (d.but === b) return;
    d.but = b; d.vit = o.vit || (ouverte ? 1.15 : 1.9); d.claque = o.claque;
    if (o.muet) { d.a = b * 1.0; d.o.rotation.y = d.a * d.ouv; return; }
    const p = [d.c[0], d.c[1], d.c[2]];
    if (o.claque) d.vit = 9; else { Son.jouer('loquet', { v: .5, p, r: .3 }); Son.jouer('grince', { v: .42, p, r: .4, d: .08, t: .8 + Math.random() * .4 }); }
  }
  function animPortes(dt) {
    for (const n in PORTES) {
      const d = PORTES[n]; if (d.a === d.but) continue;
      const s = Math.sign(d.but - d.a); d.a = s > 0 ? Math.min(1, d.a + dt * d.vit) : Math.max(0, d.a - dt * d.vit);
      const e = d.a * d.a * (3 - 2 * d.a); d.o.rotation.y = e * d.ouv;
      if (d.a === 0) { Son.jouer(d.claque ? 'claque' : 'loquet', { v: d.claque ? 1 : .5, p: d.c, r: .6 }); if (d.claque) Manette.vibrer(.6, .3, 140); }
    }
  }
  const portail = o => { porte('portail_g', o); porte('portail_d', o); };

  // ------------------------------------------------------------ documents
  function lireDoc(k, apres) {
    const d = TXT.docs[k], a = $('doc').querySelector('article'), c = a.querySelector('div');
    a.className = k === 'ardoise' ? 'noir' : ''; a.querySelector('h2').textContent = d.titre; c.className = d.main ? 'main' : ''; c.replaceChildren(...d.corps.map(x => { const p = document.createElement('p'); p.textContent = x; return p; }));
    $('doc').hidden = false; a.scrollTop = 0; mode = 'doc'; docApres = apres; docT = performance.now(); Son.jouer('papier', { v: .6 }); etat.f['doc_' + k] = 1;
  }
  let docApres = null, docT = 0;
  function fermerDoc() { if (performance.now() - docT < 350) return; $('doc').hidden = true; mode = 'jeu'; Son.jouer('papier', { v: .4, t: 1.2 }); const f = docApres; docApres = null; f && f(); }

  // ------------------------------------------------------------ apparitions
  const FIG = {};
  function figure(n, x, y, z, regard, o = {}) {      // regard : [x,z] à fixer, ou null
    const f = N[n]; f.visible = true; f.position.set(x, y, z); if (regard) f.rotation.y = Math.atan2(regard[0] - x, regard[1] - z); f.rotation.x = 0;
    FIG[n] = { o: f, ...o }; return f;
  }
  function cacher(...L) { for (const n of L.length ? L : ['noye_1', 'noye_2', 'noye_3']) { N[n].visible = false; delete FIG[n]; } }
  function eclair(force = 1, son = 1.2) {
    const k = REG.flash ? .28 : 1; let a = Monde.A;
    [[0, .9], [.07, .15], [.13, 1], [.22, .35], [.34, 0]].forEach(([d, v]) => dans(REG.flash ? d * 2.5 : d, () => a.cible = v * force * k));
    if (son) dans(son, () => { Son.jouer('tonnerre', { v: .9 * force, r: .2, t: .85 + Math.random() * .3 }); Manette.vibrer(.22 * force, .06, 600); });
  }
  const vueSur = (x, y, z) => { const d = V(x, y, z).sub(cam.position); d.normalize(); return Math.acos(borne(d.dot(V(0, 0, -1).applyQuaternion(cam.quaternion)), -1, 1)); };

  // l'appel : si l'on se retourne, on est pris
  let app = null;
  function appel(o = {}) {
    if (app || mode !== 'jeu') return;
    const dos = avant().multiplyScalar(-1), p = () => [J.p.x + dos.x * app.d, J.p.y + 1.5, J.p.z + dos.z * app.d];
    app = { yaw: J.yaw, dos, d: o.d || 4.5, fin: t + (o.duree || 6.5), pas: t + 1.6, apres: o.apres, pousse: o.pousse };
    Son.jouer('appel', { v: 1, p: p(), r: .5, dist: 3 }); dire('« Joseph… »', { voix: true, vite: true, d: 2.4 });
    app.p = p;
  }
  function suivreAppel(dt) {
    if (!app) return;
    app.d = Math.max(1.0, app.d - dt * .62);
    if (t > app.pas) { app.pas = t + .74; Son.jouer('pas_mouille' + (Math.random() * 3 | 0), { v: .9, t: .82, p: app.p(), r: .35 }); Manette.vibrer(borne(.55 - app.d * .11, .06, .5), 0, 100); }
    lanCible = .35 + .1 * Math.sin(t * 11); peurCible = Math.max(peurCible, .5);
    if (app.suit) app.yaw += borne(ecart(J.yaw, app.yaw), -dt * .9, dt * .9);
    if (Math.abs(ecart(J.yaw, app.yaw)) > [2.6, 1.85, 1.55][REG.difficulte]) { const a = app; app = null; prise(a); return; }
    if (t > app.fin) { const f = app.apres; app = null; lanCible = 1; Son.jouer('goutte', { v: .6, r: .6 }); f && f(); }
  }
  let retour = null;                          // point de reprise après une prise
  async function prise(o = {}) {
    if (J.fige) return;
    J.fige = true; echo = null; effacer();
    const d = avant(), sans = REG.sursauts === 'sans', doux = REG.sursauts === 'doux'; if (!sans) figure('noye_2', J.p.x + d.x * .82, J.p.y - .02, J.p.z + d.z * .82, [J.p.x, J.p.z]);
    lum.aux.position.set(cam.position.x, cam.position.y + .12, cam.position.z).addScaledVector(d, .12); lum.aux.color.setHex(0xbfd8d6); auxCible = lum.aux.intensity = sans ? 0 : 1.5; J.pitch = -.03;
    Son.jouer('choc', { v: 1 }); J.tremble = sans ? 0 : doux ? .5 : 1.6; post.peur.value = sans ? .3 : doux ? .6 : 1; Son.etouffer(true, .5); if (sans) noirCible = 1;
    await attendre(.85); post.noir.value = noirCible = 1; cacher('noye_2'); auxCible = lum.aux.intensity = 0; Son.jouer('vague', { v: .7, t: .7 });
    await attendre(2.3); app = null; lanCible = 1; const r = o.retour || retour || (() => { });
    r(); Son.etouffer(false, 1); post.eau.value = 1; noirCible = 0; J.fige = false; dire(TXT.dit.prise);
  }
  let noirCible = 1, peurCible = 0, eauCible = 0, auxCible = 0;

  // ------------------------------------------------------------ objets actifs
  const ACT = [];
  const agir = (id, p, si, f, o = {}) => ACT.push({ id, p: Array.isArray(p) ? V(...p) : p, si, f, r: o.r || 2.0, ang: o.ang || .30, tenir: o.tenir });
  let vise = null;
  function viser() {
    vise = null; if (J.fige || mode !== 'jeu') return;
    const dir = V(0, 0, -1).applyQuaternion(cam.quaternion); let best = 9;
    for (const a of ACT) {
      const d = a.p.clone().sub(cam.position), l = d.length(); if (l > a.r + .35) continue;
      const g = Math.acos(borne(d.dot(dir) / l, -1, 1)), lim = a.ang + .12 / Math.max(.4, l); if (g > lim || g + l * .04 > best) continue;
      const x = a.si(); if (x) { best = g + l * .04; vise = { a, x }; }
    }
  }
  function action() {
    if (mode === 'doc') return fermerDoc();
    if (mode !== 'jeu' || !vise || vise.a.tenir) return;
    vise.a.f();
  }

  // ------------------------------------------------------------ état
  const etat = { etape: 0, f: {}, allumee: false, bord: null };
  const sauver = () => { ecrire('partie', { etape: etat.etape, f: etat.f }); };
  const fait = k => !!etat.f[k];
  const nEtape = n => etat.etape === n;
  let passages = [];
  const passage = (si, f) => passages.push({ si, f });
  let lampe = { a: 0, w: 0, v: 0, charge: 1, on: false };

  function objets() {
    const e = etat.etape, nuit = e >= 2 && e < 10;
    const man = N.manteau; man.position.set(...PT.patere_2.p); man.rotation.y = -Math.PI / 2; man.visible = e < 6;
    fx.cires.forEach(c => c.visible = false);
    N.lanterne.visible = !J.lanterne && e < 10; N.carnet.visible = nuit; N.couverts.visible = fait('couverts') && nuit;
    N.manivelle.visible = (e >= 8 || fait('posee')) && e < 10; N.allumettes.visible = e < 4; N.manivelle_sol.visible = !fait('manivelle') && e < 10; N.clef.visible = fait('rite') && !fait('clef'); fx.bougies.visible = fait('rite') && !fait('sorti') && e < 7;
    N.hesperus.visible = N.barque.visible = e < 2 || e === 10; if (e === 10) { N.barque.visible = false; N.hesperus.position.set(120, 0, 60); }
    for (const k of [1, 2, 3]) N['forme_' + k].visible = fait('couverts') && !fait('forme' + k) && nuit;
    N.chaise_1.rotation.set(0, 0, 0); N.chaise_1.position.set(...PT.chaise_1.p);
    if (fait('couverts')) { N.chaise_1.rotation.set(0, .5, Math.PI / 2 * .98); N.chaise_1.position.set(-4.35, F + .20, 9.95); }
    fx.traces.visible = e >= 6 && e < 10; fx.huit.visible = false; M.manchon.color.setHex(0x3a362e);
  }
  const ETAPES = {
    0() { Monde.heure(0); placer(PT.depart.p[0], PT.depart.p[1], PT.depart.p[2], Math.PI / 2, .08); objectif(TXT.obj.monter); dans(2.5, () => dire(TXT.dit.quai)); retour = null; },
    1() { Monde.heure(0); objectif(TXT.obj.fouiller); },
    2() { objectif(TXT.obj.lanterne); },
    3() { objectif(TXT.obj.allumettes); },
    4() { objectif(TXT.obj.tour); },
    5() { objDeux(); prochainAppel = t + 60; },
    6() { objectif(TXT.obj.retour); },
    7() { objectif(fait('prete') ? TXT.obj.allumer : fait('posee') ? TXT.obj.tourner : TXT.obj.poser); },
    8() { objectif(TXT.obj.compter); },
    9() { objectif(TXT.obj.vite); },
    10() { objectif(TXT.obj.aube); },
  };
  function etape(n) { etat.etape = n; objets(); passages = passages.filter(p => !p.etape); ETAPES[n](); sauver(); }
  function objDeux() {
    const L = [];
    if (!fait('clef')) L.push(fait('doc_lettre') ? TXT.obj.chapelle : TXT.obj.cire);
    if (!fait('manivelle')) L.push(TXT.obj.manivelle);
    if (L.length) objectif(L.join('\n')); else etape(6);
  }
  let prochainAppel = 1e9;

  // reprise d'une partie : place le joueur et le décor selon l'étape
  function reprise(s) {
    remise(); etat.etape = s.etape; etat.f = { ...s.f };
    const e = s.etape; J.lanterne = e >= 3 && e < 10; etat.allumee = e >= 4 && e < 10;
    Monde.heure(e < 2 ? 0 : e === 10 ? 2 : 1); Monde.fx.pluie.material.uniforms.a.value = e >= 2 && e < 10 ? 1 : 0; Monde.U.mouille.value = e >= 2 && e < 10 ? 1 : 0;
    objets();
    const S = { 0: [], 1: [0, F, 9.9, 0], 2: [0, F, 7.2, 0], 3: [0, F, 7.0, Math.PI], 4: [0, F, 6.4, 0], 5: [0, F, 5.2, Math.PI], 6: [0, D.sol, 15.6, 0], 7: [PT.lampe.p[0] + 1.75, ZL, .5, Math.PI / 2], 8: [1.75, ZL, .5, Math.PI / 2], 9: [1.75, ZL, 0, Math.PI / 2], 10: [7.2, D.sol, 15.4, .9] }[e];
    if (S.length) placer(...S);
    if (e >= 1) { porte('porte_entree', e < 6, { muet: true }); porte('portail_g', true, { muet: true }); porte('portail_d', true, { muet: true }); }
    if (e >= 4) porte('porte_tour', true, { muet: true });
    if (e >= 8 && e < 10) lampeAllumee(true); if (fait('casquette') && !fait('rite')) tour = { a: null, s: 0 };
    ETAPES[e](); if (e === 6) { app = null; }
    if (e === 1 && FOUILLE.every(fait)) dans(2, nuitTombe);
    if (e === 9) final();
    if (e === 8) galerie();
    if (e === 10) aube();
    ambiances();
  }
  function remise() {
    annuler(); effacer(); passages = []; app = null; echo = null; J.fige = false; J.lanterne = false; etat.allumee = false; etat.bord = null; etat.f = {}; etat.etape = 0; lampe = { a: .6, w: 0, v: 0, charge: 1, on: false };
    for (const n in PORTES) { PORTES[n].a = PORTES[n].but = 0; PORTES[n].o.rotation.y = 0; }
    cacher(); fx.geant.visible = fx.tete.visible = false; fx.mains.forEach(m => m.visible = false); fx.faisceau.visible = false; lum.spot.intensity = 0; lum.aux.intensity = auxCible = 0; prochainAppel = 1e9; retour = null; lanCible = 1;
    fx.mer.material.uniforms.crete.value.set(-200, 0, 16); fx.embruns.visible = false; fx.ilots.forEach(o => o.material = M.silhouette); N.hesperus.position.set(150, 0, 52);
    N.barque.position.set(PT.depart.p[0] + 6.5, .3, PT.depart.p[2] + 1); Monde.A.cible = 0; Monde.A.ecl = 0; $('jauge').className = ''; finale = null; cine = null; cineCible = null; tour = null; transition = null; compte = null; embruns = 9; etat.muet = false; eauCible = 0;
    poserPassages();
  }

  // ------------------------------------------------------------ sons d'ambiance
  function ambiances() {
    const z = J.zone, d = interieur(z), e = etat.etape, nuit = e >= 2 && e < 10, c = d ? (z === 'lampe' ? 900 : 480) : 18000, mer = borne(1 - (J.p.y - 4) / 30, .16, 1);
    const S = etat.muet ? 0 : 1;
    Son.boucle('vent', S * (nuit ? .55 : .30) * (d ? .5 : 1), 1.2, { coupe: c }); Son.boucle('mer', S * (.75 * mer + .05) * (d ? .35 : 1), 1.4, { coupe: c });
    Son.boucle('pluie', S * (nuit ? (d ? .22 : .42) : 0), 1.2, { coupe: d ? 1100 : 18000 });
    Son.boucle('bourdon', (nuit ? .30 : e >= 1 && d ? .13 : .04) + post.peur.value * .4, 2.5);
    Son.boucle('rouage', lampe.on && (z === 'lampe' || z === 'galerie' || z === 'tour') ? .3 : 0, .6, { t: borne(lampe.charge, .3, 1) });
    if (finale) Son.boucle('abime', finale.souffle || 0, 2); else Son.boucle('abime', e === 5 && fait('manivelle') && J.p.y < 24 ? .35 : 0, 3);
  }

  // ------------------------------------------------------------ histoire
  const FOUILLE = ['horloge', 'cendres', 'lits', 'cire', 'registre', 'ardoise'];
  function vu(k) {
    if (fait(k)) return; etat.f[k] = 1; sauver();
    if (nEtape(1) && FOUILLE.every(fait)) dans(2.6, nuitTombe);
  }
  async function nuitTombe() {
    if (!nEtape(1)) return; etat.f.sirene = 1; objectif('');
    for (let k = 0; k < 3; k++) { Son.jouer('corne', { v: .75, p: [150, 6, 52], dist: 70, roll: .6, r: .5 }); await attendre(4.4); }
    dire(TXT.dit.sirene); const h0 = t, D0 = 13;
    transition = () => { const k = Math.min(1, (t - h0) / D0), s = k * k * (3 - 2 * k); Monde.heure(s); fx.pluie.material.uniforms.a.value = s; Monde.U.mouille.value = s; return k >= 1; };
    await attendre(9); eclair(1, 1.6); porte('porte_entree', false, { claque: true }); await attendre(3.2); dire(TXT.dit.noir); etape(2);
  }
  let transition = null;

  function poserPassages() {
    const e = (n, si, f) => passages.push({ si: () => nEtape(n) && si(), f }), dist = (q, r) => Math.hypot(J.p.x - q[0], J.p.z - q[2]) < r;
    e(0, () => J.p.x < 71.5, () => dire(TXT.dit.quai2)); e(0, () => J.p.x < 35, () => dire(TXT.dit.plateau));
    e(0, () => J.zone === 'enclos', () => { dire(TXT.dit.mat); objectif(TXT.obj.entrer); });
    e(0, () => J.zone === 'couloir' && J.p.z < 10.2, async () => { etape(1); retour = null; J.fige = false; await attendre(.8); dire(TXT.dit.appel, { d: 1.9 }); });
    // réserve : la chaise tombe à la cuisine
    e(4, () => J.zone === 'tour' && J.p.y > F + 9, () => { eclair(.8, .9); });
    // descente : des pas au-dessus
    e(5, () => J.zone === 'tour' && J.p.y < F + 11.5, () => { echo = { retard: .40, v: .85, s: 'pierre', ou: () => { const a = Math.atan2(J.p.z, J.p.x) - 2; return [Math.cos(a) * 1.4, J.p.y + 3.2, Math.sin(a) * 1.4]; } }; });
    e(5, () => echo && J.zone === 'tour' && J.p.y < F + 4, () => { echo = null; dans(.45, () => Son.jouer('pas_pierre1', { v: 1, t: .8, p: [J.p.x, J.p.y + 2.8, J.p.z], r: .6 })); dans(1.15, () => Son.jouer('pas_pierre2', { v: 1, t: .75, p: [J.p.x, J.p.y + 2.5, J.p.z], r: .6 })); peurCible = .6; });
    // silhouettes au loin
    e(5, () => J.zone === 'enclos' && J.p.z > 12, () => { figure('noye_1', 24.6, Monde.sol(24.6, 37.2), 37.2, [22, 42], { fuit: 11 }); figure('noye_3', -21, Monde.sol(-21, 27), 27, [-60, 34], { fuit: 12 }); dans(1.5, () => eclair(1, 1.5)); });
    e(5, () => dist(PT.bloc.p, 3.6), () => dire(TXT.dit.bloc)); e(5, () => dist([-47, 0, 34], 2.5), () => dire(TXT.dit.rails));
    e(5, () => dist(PT.quai_ouest.p, 7) && !fait('manivelle'), () => { eclair(1, 1.1); Son.jouer('chant', { v: .5, p: [-110, 3, 30], dist: 25, r: .8 }); });
    // retour : l'enclos, le couloir, la tour
    e(6, () => J.zone === 'enclos', () => { figure('noye_1', -3.3, D.sol, 12.1, [0, 19], { fuit: 3.9 }); figure('noye_2', 3.1, D.sol, 12.0, [0, 19], { fuit: 3.7 }); figure('noye_3', 4.6, D.sol, 12.7, [0, 19], { fuit: 4.7 }); eclair(1, .8); dans(.5, () => eclair(.9, 0)); peurCible = .7; });
    e(6, () => J.zone === 'couloir', () => { cacher(); fx.cires.forEach(c => c.visible = true); if (PORTES.porte_entree.but) dans(1.2, () => porte('porte_entree', false, { claque: true })); dans(2.6, () => dire(TXT.dit.manteaux)); });
    e(6, () => J.zone === 'tour', () => { fx.cires.forEach(c => c.visible = false); echo = { retard: .34, n: 3, v: .7, s: 'mouille', ou: k => [J.p.x * .4, J.p.y - 2.2 - k * .7, J.p.z * .4] }; });
    e(6, () => { const w = PT.fenetre_tour_3; return J.zone === 'tour' && J.p.y > w.p[1] - 2.1 && Math.abs(ecart(Math.atan2(-J.p.z, J.p.x), w.a)) < .75; }, async () => {
      const w = PT.fenetre_tour_3, c = Math.cos(w.a), s = Math.sin(w.a), doux = REG.sursauts === 'doux'; if (REG.sursauts === 'sans') return eclair(1, .5); figure('noye_3', w.p[0], w.p[1] - 1.49, w.p[2], [w.p[0] - c, w.p[2] + s]);
      lum.aux.position.set(w.p[0] - c * .75, w.p[1] + .1, w.p[2] + s * .75); lum.aux.color.setHex(0xbcd4d8); auxCible = lum.aux.intensity = .9; eclair(1, .5); Son.jouer('choc', { v: .75, t: 1.12 }); J.tremble = doux ? .3 : .7; post.peur.value = doux ? .5 : .9;
      await attendre(.95); cacher('noye_3'); auxCible = lum.aux.intensity = 0;
    });
  }

  function actions() {
    const c = PT.chapelle.p, aut = PT.autel.p;
    for (const n of ['porte_entree', 'porte_cuisine', 'porte_chambre', 'porte_bureau', 'porte_reserve', 'porte_tour']) agir(n, PORTES[n].c, () => {
      const o = PORTES[n].but; if (n === 'porte_tour' && etat.etape < 4) return etat.etape >= 1 ? 'Porte de la tour' : null;
      return o ? 'Fermer' : 'Ouvrir';
    }, () => { if (n === 'porte_tour' && etat.etape < 4) { Son.jouer('loquet', { v: .5 }); return dire(etat.etape < 2 ? 'D’abord la maison.' : TXT.dit.noir); } porte(n, !PORTES[n].but); }, { r: 1.75, ang: .34 });
    agir('portail', PT.portail.p, () => PORTES.portail_g.but ? null : 'Pousser le portail', () => portail(true), { r: 2.1, ang: .5 });
    agir('mat', PT.mat.p, () => etat.etape < 10 ? 'Regarder les îles' : 'Compter les îles', () => { if (nEtape(10)) return conclure(); dire(etat.etape < 2 ? TXT.dit.iles_jour : TXT.dit.iles_nuit, { d: 2.4, vite: true }); }, { r: 1.7, ang: .55 });
    agir('panneau', PT.panneau.p, () => 'Lire le panneau', () => dire(TXT.dit.panneau, { vite: true }), { r: 2.2 });
    agir('horloge', PT.horloge.p, () => etat.etape >= 1 && !fait('horloge') ? 'Regarder l’horloge' : null, () => { dire(TXT.dit.horloge); vu('horloge'); }, { r: 2.4 });
    agir('cendres', PT.cendres.p, () => etat.etape >= 1 && !fait('cendres') ? 'Toucher les cendres' : null, () => { Son.jouer('loquet', { v: .3 }); dire(TXT.dit.cendres); vu('cendres'); });
    agir('casseroles', [-2.55, F + 1.7, 7.1], () => etat.etape >= 1 && !fait('casseroles') ? 'Regarder la vaisselle' : null, () => { etat.f.casseroles = 1; dire(TXT.dit.casseroles); });
    for (const k of [1, 2, 3]) {
      agir('lit' + k, PT['lit_' + k].p, () => nEtape(1) && !fait('lits') ? 'Regarder les lits' : N['forme_' + k].visible ? 'Soulever le drap' : null, () => {
        if (nEtape(1)) { dire(TXT.dit.lits); return vu('lits'); }
        etat.f['forme' + k] = 1; N['forme_' + k].visible = false; Son.jouer('papier', { v: .6, t: .7 }); Son.jouer('goutte', { v: .8, r: .6, d: .3 }); dire(TXT.dit.forme2, { vite: true }); peurCible = .5;
      }, { r: 2.1 });
    }
    agir('manteau', [.86, F + 1.25, PT.patere_2.p[2]], () => nEtape(1) && !fait('cire') ? 'Regarder le ciré' : nEtape(5) && !fait('doc_lettre') ? 'Fouiller la poche du ciré' : null, () => {
      if (nEtape(1)) { dire([TXT.dit.cire, TXT.dit.cire2]); return vu('cire'); }
      lireDoc('lettre', () => { objDeux(); sauver(); });
    });
    agir('registre', PT.registre.p, () => etat.etape >= 1 ? 'Lire le registre' : null, () => lireDoc('registre', () => vu('registre')));
    agir('ardoise', PT.ardoise.p, () => etat.etape >= 1 ? 'Lire l’ardoise' : null, () => lireDoc('ardoise', () => vu('ardoise')), { r: 2.3 });
    agir('carte', PT.carte.p, () => etat.etape >= 1 ? 'Regarder la carte' : null, () => dire('Quelqu’un a ajouté une île au crayon rouge. Avec un point d’interrogation.', { vite: true }), { r: 2.2 });
    agir('carnet', PT.carnet.p, () => N.carnet.visible && etat.etape >= 3 ? 'Lire le carnet' : null, () => lireDoc('carnet'));
    agir('lanterne', [5.72, F + 1.0, 5.2], () => nEtape(2) ? 'Prendre la lanterne' : null, () => {
      Son.jouer('objet', { v: .7 }); J.lanterne = true; etape(3);
      dans(1.6, () => { Son.jouer('claque', { v: .8, p: [-4.3, F + .5, 9.7], r: .7, t: 1.5 }); etat.f.couverts = 1; objets(); dans(1.0, () => dire(TXT.dit.chaise)); });
    });
    agir('allumettes', [-3.55, F + .8, 9.15], () => nEtape(3) ? 'Prendre les allumettes' : null, async () => {
      Son.jouer('objet', { v: .3, t: 1.6 }); N.allumettes.visible = false; await attendre(.5); Son.jouer('allumette', { v: .8 }); await attendre(.35);
      figure('noye_1', -7.62, D.sol - .02, 8.62, [-3.5, 9]); etat.allumee = true; lanV = 0; lanCible = 1; etape(4);
      dire([TXT.dit.couverts, TXT.dit.lueur]); peurCible = .5; await attendre(1.7); eclair(.9, 1.4); await attendre(.5); cacher('noye_1');
    });
    agir('trappe', PT.trappe.p, () => J.p.y < ZL - 1.2 && etat.etape >= 4 && J.p.y > ZP - .5 ? (nEtape(4) ? 'Ouvrir la trappe' : nEtape(5) ? 'Relire le billet' : 'Ouvrir la trappe avec la clef') : null, () => {
      if (nEtape(4)) { Son.jouer('loquet', { v: .8 }); dire(TXT.dit.verrou, { d: 1.2 }); return dans(1.1, () => lireDoc('trappe', () => { dire(TXT.dit.sans); etape(5); })); }
      if (nEtape(5)) return lireDoc('trappe');
      fondu(() => { placer(1.55 * Math.cos(.66), ZL, -1.75, Math.PI / 2 + .9); if (nEtape(6)) etape(7); echo = null; }, 'loquet'); if (nEtape(6)) dire(TXT.dit.ouvre, { vite: true });
    }, { r: 2.6, ang: .5 });
    agir('descendre', [1.55 * Math.cos(.66), ZL, -1.55 * Math.sin(.66)], () => J.p.y > ZL - 1.2 && etat.etape === 7 ? 'Redescendre' : null, () => fondu(() => placer(...[PT.palier.p[0], ZP, PT.palier.p[2]], 0), 'loquet'), { r: 1.9, ang: .25 });
    // chapelle
    agir('casquette', [c[0], c[1] + 1.35, c[2] - 1.75], () => nEtape(5) && fait('doc_lettre') && !fait('casquette') ? 'Ôter sa casquette' : null, () => { etat.f.casquette = 1; tour = { a: null, s: 0 }; Son.jouer('papier', { v: .4, t: .6 }); dire([TXT.dit.casquette, 'Maintenant, le tour. Dans le sens du soleil.']); }, { r: 2.2, ang: .6 });
    agir('autel', aut, () => J.zone === 'chapelle' && !fait('rite') ? 'Regarder l’autel' : null, () => dire(TXT.dit.autel_vide, { vite: true }), { ang: .4 });
    agir('clef', aut, () => N.clef.visible ? 'Prendre la clef' : null, () => {
      etat.f.clef = 1; N.clef.visible = false; Son.jouer('objet', { v: .8, r: .6 }); dire(TXT.dit.clef, { d: 1.6 }); sauver(); retour = () => { placer(c[0], c[1], c[2] - 3.4, Math.PI); fx.bougies.visible = false; etat.f.sorti = 1; };
      etat.muet = true; dans(2.6, () => { fx.bougies.visible = false; auxCible = 0; etat.f.sorti = 1; appel({ d: 3.4, duree: 7.5, apres: () => { etat.muet = false; dire(TXT.dit.sauf); objDeux(); prochainAppel = t + 45; } }); dans(1.2, () => objectif('Ne pas se retourner')); });
    }, { ang: .4 });
    // débarcadère ouest
    agir('caisse', PT.caisse.p, () => nEtape(5) && fait('doc_trappe') && !fait('manivelle') ? 'Fouiller la caisse' : null, () => lireDoc('ducat', () => {
      etat.f.manivelle = 1; N.manivelle_sol.visible = false; Son.jouer('objet', { v: .9, t: .6 }); dire(TXT.dit.manivelle, { d: 1.9 }); sauver(); laVague();
    }), { r: 2.3, ang: .45 });
    // salle de la lampe
    agir('mecanisme', PT.mecanisme.p, () => nEtape(7) && !fait('posee') ? 'Poser la manivelle' : null, () => { etat.f.posee = 1; N.manivelle.visible = true; Son.jouer('loquet', { v: .9 }); dire(TXT.dit.posee); objectif(TXT.obj.tourner); lampe.charge = 0; }, { r: 2, ang: .5 });
    agir('tourner', [PT.mecanisme.p[0], PT.mecanisme.p[1] + .5, 0], () => (nEtape(7) && fait('posee') && !fait('prete')) || (nEtape(9) && finale && finale.charge < 1) ? 'Maintenir pour remonter le mécanisme' : null, () => { }, { r: 1.9, ang: 1.35, tenir: true });
    agir('allumer', PT.lampe.p, () => nEtape(7) && fait('prete') ? 'Allumer la lampe' : null, async () => {
      etat.f.prete = 0; Son.jouer('allumette', { v: .8 }); objectif(''); await attendre(.7); lampeAllumee(); await attendre(2.2); dire(TXT.dit.allumee); await attendre(3.4); Son.jouer('corne', { v: .5, p: [170, 5, -40], dist: 70, roll: .6, r: .6 }); await attendre(3); etape(8); galerie();
    }, { r: 2.6, ang: .6 });
  }
  function fondu(f, son) { J.fige = true; noirCible = 1; if (son) Son.jouer(son, { v: .8, r: .4 }); dans(.75, () => { post.noir.value = 1; f(); noirCible = 0; J.fige = false; }); }

  // le tour de la chapelle
  let tour = null;
  function rite() {
    if (!tour || fait('rite') || !nEtape(5)) return;
    const c = PT.chapelle.p, x = J.p.x - c[0], z = J.p.z - c[2], r = Math.hypot(x, z); if (r > 11) { tour.a = null; tour.s = 0; return; }
    const a = Math.atan2(z, x); if (tour.a !== null) tour.s += ecart(a, tour.a); tour.a = a;   // z vers le sud : sens horaire = angle croissant
    if (tour.s < -2.6 && !tour.puni) { tour.puni = 1; dire(TXT.dit.mauvais, { vite: true }); Son.jouer('appel', { v: .8, r: .9, t: .7 }); eclair(.7, .7); figure('noye_1', c[0], c[1], c[2] - 2.6, [J.p.x, J.p.z], { fuit: 3 }); peurCible = .8; dans(3, () => { tour.s = 0; tour.puni = 0; cacher('noye_1'); }); }
    if (tour.s > 3.2 && !tour.mi) { tour.mi = 1; Son.jouer('chant', { v: .55, p: [c[0], c[1] + 1, c[2]], dist: 5, r: .8 }); }
    if (tour.s > 5.9) { etat.f.rite = 1; objets(); sauver(); Son.jouer('allumette', { v: .4, p: [...PT.autel.p] }); dire(TXT.dit.rite); objectif('Prendre la clef sur l’autel'); }
  }

  // la vague
  async function laVague() {
    objectif(''); etat.muet = true; const bas = () => J.p.y < 8.6; retour = () => { placer(-55, 11, 32.6, -1.95); etat.muet = false; monteeOuest(); };
    await attendre(1.6); dire(TXT.dit.mer, { d: 1.8 }); await attendre(2.2);
    Son.jouer('chant', { v: .7, p: [-100, 2, 34], dist: 25, r: .8 }); await attendre(1.6); dire(TXT.dit.vague, { vite: true, d: 2.4 }); objectif(TXT.obj.remonter); etat.muet = false; J.tremble = .5;
    Son.jouer('vague', { v: 1, t: .55 }); const c = fx.mer.material.uniforms.crete.value, t0 = t, DU = 8.5;
    transition = () => { const k = (t - t0) / DU; c.set(-170 + 104 * Math.min(1, k), 8.5 * Math.min(1, k * 1.6) * (k > 1 ? Math.max(0, 1 - (k - 1) * 3.2) : 1), 13); return k > 1.4; };
    dans(DU - 2.2, () => Son.jouer('vague', { v: 1 }));
    await attendre(DU - .1); embruns = 0; fx.embruns.visible = true; J.tremble = 1.6;
    if (bas()) { J.fige = true; post.noir.value = noirCible = 1; Son.etouffer(true, .1); await attendre(2.6); Son.etouffer(false, 1); placer(-55, 11, 32.6, -1.95); post.eau.value = 1; noirCible = 0; J.fige = false; dire(TXT.dit.recrache); }
    monteeOuest();
  }
  let embruns = 9;
  function monteeOuest() {
    app = null; prochainAppel = 1e9; let n = 0;
    const boucler = () => { if (!nEtape(5) || J.p.y > 25.2) return finMontee(); if (!app && n < 3) { n++; appel({ d: 5, duree: 6, apres: () => dans(1.8, boucler) }); app && (app.suit = true); } };
    dans(1.6, boucler);
    passages.push({ si: () => J.p.y > 25.2 && J.p.x > -38, f: finMontee });
  }
  let fini = false;
  function finMontee() { if (fait('ouest')) return; etat.f.ouest = 1; if (app) { app = null; lanCible = 1; } dire(TXT.dit.sauf); sauver(); objDeux(); prochainAppel = t + 40; retour = null; }

  // lampe
  function lampeAllumee(direct) { lampe.on = true; lampe.charge = 1; M.manchon.color.setRGB(14, 11, 7); fx.faisceau.visible = true; if (!direct) { lampe.v = 0; Son.jouer('objet', { v: .5, t: .5, r: .8 }); } else lampe.v = 1; N.manivelle.visible = true; etat.f.posee = 1; }
  function tournerLampe(dt) {
    if (!lampe.on) { M.lentille.emissiveIntensity = 0; return; }
    lampe.v += (borne(lampe.charge * 1.15, .12, 1) - lampe.v) * (1 - Math.exp(-dt * .9));
    lampe.w = (nEtape(8) ? .36 : .52) * borne(lampe.charge, .12, 1); lampe.a += lampe.w * dt; N.optique.rotation.y = lampe.a;
    fx.faisceau.rotation.y = lampe.a; fx.faisceauMat.uniforms.a.value = lampe.v * (cine ? 1.3 : 1); M.lentille.emissiveIntensity = .16 * lampe.v;
    const c = Math.cos(lampe.a), s = -Math.sin(lampe.a); lampe.c = c; lampe.s = s; const cote = (lampe.cote = Math.sign(c * -1) || 1); // le projecteur éclaire le côté ouest
    lum.spot.intensity = 5 * lampe.v; lum.spot.target.position.set(lum.spot.position.x + c * cote * 50, lum.spot.position.y - 5, s * cote * 50);
    fx.mer.material.uniforms.fais.value.set(c, s, 0, lampe.v);
    { const q = fx.faisceau.position, x = cam.position.x - q.x, y = cam.position.y - q.y, z = cam.position.z - q.z, l = x * c + z * s, k = borne((Math.hypot(x - l * c, y, z - l * s) / (.75 + Math.abs(l) * .055) - .65) / .8, 0, 1); fx.faisceauMat.uniforms.ici.value = 1 - k * k * (3 - 2 * k); }   // dans le faisceau, on n'est pas aveuglé
    if (J.p.y > ZL - 1.2 && !J.fige) { lum.aux.position.set(0, ZL + 1.75, 0); lum.aux.color.setHex(0xffdca6); auxCible = 1.5 * lampe.v; }
    // clarté du faisceau sur les îlots
    for (const o of [...fx.ilots, fx.huit]) {
      if (o.material === M.silhouette) { o.material = M.silhouette.clone(); o.userData.az = 0; }
      const l = Math.hypot(o.position.x, o.position.z), k = Math.pow(Math.max(0, Math.abs((o.position.x * c + o.position.z * s) / l)), 260) * lampe.v, u = o.material.uniforms, f = M.silhouette.uniforms;
      u.f.value.copy(f.f.value); u.c.value.copy(f.c.value).add(new THREE.Color(.20, .19, .15).multiplyScalar(k)); u.f.value.add(new THREE.Color(.05, .05, .042).multiplyScalar(k)); o.userData.k = k;
    }
  }

  // la galerie : compter
  let compte = null;
  function galerie() {
    fx.huit.visible = false; compte = { n: 0, tour: 0, vus: new Set(), pret: false, der: 0 };
  }
  function compter() {
    if (!compte || !nEtape(8)) return;
    if (!compte.pret) { if (J.zone === 'galerie' && J.p.x < -1 && Math.abs(ecart(J.yaw, Math.PI / 2)) < 1.1) { compte.pret = true; compte.der = t; } return; }
    const L = fx.ilots.concat(compte.tour ? [fx.huit] : []); const mots = ['Un.', 'Deux.', 'Trois.', 'Quatre.', 'Cinq.', 'Six.', 'Sept.'];
    for (const o of L) if (o.userData.k > .55 && !compte.vus.has(o)) { compte.vus.add(o); compte.der = t; Son.jouer('tic', { v: .5, r: .7, t: .6 }); dire(mots[compte.vus.size - 1], { vite: true, d: 1.2 }); }
    if (compte.vus.size === L.length && t - compte.der > 1.7 && !compte.dit) {
      compte.dit = true;
      if (!compte.tour) { dire(TXT.dit.sept); dans(2.8, () => { compte.tour = 1; compte.vus.clear(); compte.dit = false; compte.der = t; fx.huit.visible = true; fx.huit.position.set(-255, 0, 34); }); }
      else { dire(TXT.dit.huit, { d: 1.9 }); Son.jouer('montee', { v: .25, t: .5 }); peurCible = .5; dans(4.2, rapproche); }
    }
  }
  async function rapproche() {
    compte = null; const h = fx.huit;
    for (const [x, y] of [[-185, 4], [-120, 8]]) {      // elle n'avance que dans le noir
      while (h.userData.k > .02) await attendre(.1); while (h.userData.k < .5) { h.position.x = x; h.position.y = y; await attendre(.05); }
      Son.jouer('abime', { v: .25 }); if (x === -185) dire(TXT.dit.proche, { d: 1.6 }); await attendre(.8);
    }
    while (h.userData.k > .02) await attendre(.1); h.visible = false; etat.muet = true; await attendre(2.4);
    dire([TXT.dit.ralentit, TXT.dit.dehors]); etape(9); final();
  }

  // le face-à-face
  let finale = null, cine = null;
  const DIR = V(-.44, 0, -.90).normalize();
  function final() {
    lampe.charge = .45; finale = { charge: 0, ph: 0, souffle: .15, h: -14, d: 15, vu: false }; etat.muet = true;
    retour = null; fx.tete.rotation.y = Math.atan2(DIR.z, -DIR.x); fx.tete.scale.setScalar(1); fx.geant.scale.set(.62, 1, .62);
  }
  function suiteFinale(dt) {
    const f = finale; if (!f || !nEtape(9)) return;
    const tient = tientAgir() && vise && vise.a.id === 'tourner';
    if (f.charge < 1) {
      if (tient) { f.charge = Math.min(1, f.charge + dt / 17); lampe.charge = Math.max(lampe.charge, .3 + f.charge * .7); N.manivelle.rotation.x -= dt * 5; if (t > (f.clic || 0)) { f.clic = t + .5; Son.jouer('manivelle', { v: .6 }); Manette.vibrer(.1, .4, 70); } }
      else { lampe.charge = Math.max(.16, lampe.charge - dt * .035); }
      jauge(f.charge);
    }
    const c = f.charge, ph = (n, k, g) => { if (f.ph < n && c >= k) { f.ph = n; g(); } };
    ph(1, .10, () => { Son.jouer('tonnerre', { v: .7, t: .5 }); J.tremble = .6; f.souffle = .4; });
    ph(2, .30, () => main(0, .62)); ph(3, .46, () => main(1, -.66));
    ph(4, .60, () => { f.monte = t; f.souffle = .95; Son.jouer('abime', { v: .9, t: .7 }); });
    ph(5, 1, () => apaise());
    if (f.monte) { const k = borne((t - f.monte) / 6.5, 0, 1), e = 1 - Math.pow(1 - k, 3); f.h = -13 + 15 * e; f.d = 12 - 5.4 * e; if (k < 1) J.tremble = Math.max(J.tremble, .35); peurCible = .55; }
    if (f.monte) {
      const g = fx.tete, s = Math.sin(t * .55) * .10; g.visible = fx.geant.visible = true;
      g.position.set(DIR.x * f.d, ZL + f.h + s, DIR.z * f.d); g.rotation.z = Math.sin(t * .31) * .045; fx.geant.position.set(DIR.x * (f.d + 2.1), ZL + f.h - 1.3 + s, DIR.z * (f.d + 2.1));
      M.oeil.emissiveIntensity = .05 + .22 * Math.pow(Math.max(0, Math.abs(DIR.x * lampe.c + DIR.z * lampe.s)), 30) * lampe.v;
      if (!f.vu && f.h > .4 && vueSur(g.position.x, g.position.y, g.position.z) < .55) { f.vu = true; Son.jouer('choc', { v: .8, t: .62 }); const k = { forts: 1, doux: .5, sans: 0 }[REG.sursauts]; J.tremble = 1.2 * k; post.peur.value = .3 + .7 * k; }
    }
  }
  function main(i, da) {
    const a = Math.atan2(DIR.z, DIR.x) + da, m = fx.mains[i], c = Math.cos(a), s = Math.sin(a); m.visible = true; m.scale.setScalar(1.15); m.rotation.set(0, Math.atan2(-c, -s), 0);
    const y1 = ZL + 1.38, r = 5.35, t0 = t; m.position.set(c * r, y1 - 9, s * r);
    const anim = () => { const k = Math.min(1, (t - t0) / .42); m.position.y = y1 - 9 * (1 - k * k); if (k < 1) dans(.012, anim); else { Son.jouer('claque', { v: 1, p: [c * 3.6, y1, s * 3.6], r: .5, t: .7 }); Son.jouer('objet', { v: .8, t: .35, p: [c * 3.6, y1, s * 3.6], r: .8 }); J.tremble = 1.5; peurCible = .7; } };
    anim();
  }
  async function apaise() {
    jauge(0); lampe.charge = 1; N.manivelle.rotation.x = 0; objectif(''); Son.jouer('loquet', { v: 1 }); dans(1.2, () => { if (finale) finale.souffle = .28; });
    [-.36, .06, .42].forEach((q, i) => { const a = Math.atan2(DIR.z, DIR.x) + q; figure('noye_' + (i + 1), 3.12 * Math.cos(a), ZL, 3.12 * Math.sin(a), [DIR.x * 12, DIR.z * 12]); });
    await attendre(2); if (!finale.vu) objectif('Lever les yeux');
    for (let k = 0; k < 90 && !finale.vu; k++) await attendre(.2);
    objectif(''); await attendre(2.6); dire(TXT.dit.fini[0]); await attendre(3.4); dire(TXT.dit.fini.slice(1, 3)); await attendre(6.2); dire(TXT.dit.fini[3]);
    for (const n of ['noye_3', 'noye_2', 'noye_1']) { await attendre(2.1); while (Math.abs(lampe.c) < .8) await attendre(.05); cacher(n); Son.jouer('goutte', { v: .8, r: .8 }); }
    await attendre(2.4); noirCible = 1; vitNoir = .5; Son.silence(3); await attendre(4.5); vitNoir = 3; etat.muet = false; finale = null; reprise({ etape: 10, f: etat.f }); sauver();
  }
  let vitNoir = 3;
  function jauge(k) { $('jauge').className = k > 0 && k < 1 ? 'la' : ''; $('jauge').firstElementChild.style.transform = `scaleX(${k})`; }

  function aube() { lampe.on = false; fx.faisceau.visible = false; lum.spot.intensity = 0; auxCible = lum.aux.intensity = 0; fx.mer.material.uniforms.fais.value.w = 0; fx.huit.visible = false; fx.ilots.forEach(o => o.material = M.silhouette); post.noir.value = 1; noirCible = 0; vitNoir = .5; J.lanterne = false; dans(1, () => vitNoir = 3); dans(3, () => dire(TXT.dit.aube, { d: 2.4 })); dans(6, () => Son.jouer('corne', { v: .6, p: [120, 6, 60], dist: 70, roll: .6, r: .5 })); }
  async function conclure() {
    if (cine) return; J.fige = true; objectif(''); cine = { cam: null }; cineCible = { yaw: Math.PI / 2 + .12, pitch: .0 };
    await attendre(1.2); dire(TXT.dit.compte, { d: 2 }); await attendre(10); noirCible = 1; vitNoir = .7; Son.silence(4); await attendre(4);
    // dernier plan : la nuit, le faisceau, les îles
    $('hud').hidden = true; Monde.heure(1); fx.pluie.material.uniforms.a.value = 0; lampeAllumee(true); N.manivelle.visible = false; N.hesperus.visible = false; cineCible = null; cacher();
    cine = { cam: [-20, ZL + 3.4, 12, -300, 6, 40] }; mode = 'cine'; lampe.a = 2.4; fx.huit.visible = true; fx.huit.position.set(-255, 0, 34); Son.boucle('mer', .4, 3); Son.boucle('vent', .3, 3);
    noirCible = 0; await attendre(2.5);
    for (let k = 0; k < TXT.fin.length; k++) { await cartonJeu(TXT.fin[k], k === 3 ? 4.6 : 6.4); if (k === 1) fx.huit.position.set(-150, 6, 34); if (k === 2) { fx.huit.position.set(-92, 9, 32); } await attendre(1.2); }
    fx.huit.visible = false; await attendre(2.2); post.noir.value = noirCible = 1; Son.silence(.1); Son.jouer('appel', { v: 1, r: .5 }); await attendre(4);
    mode = 'fin'; document.exitPointerLock && document.exitPointerLock(); $('fin').hidden = false; $('fin').scrollTop = 0; ecrire('partie', null); $('rejouer').focus({ preventScroll: true });
  }
  let cineCible = null;
  async function cartonJeu(x, d) { const c = $('carton'); c.querySelector('p').textContent = x; c.querySelector('em').textContent = ''; c.querySelector('small').hidden = true; c.classList.add('la'); c.style.pointerEvents = 'none'; await attendre(d); c.classList.remove('la'); }

  // ------------------------------------------------------------ chaque image
  let prochainEclair = 12, tAmb = 0;
  function tic(dt) {
    t += dt; Monde.U.t.value = t;
    for (let i = 0; i < taches.length; i++) if (taches[i].t <= t) { const q = taches.splice(i--, 1)[0]; if (q.j === jeton) q.f(); }
    if (transition && transition()) transition = null;
    if (mode === 'jeu') { bouger(dt); suivreAppel(dt); rite(); for (let i = 0; i < passages.length; i++) if (passages[i].si()) { const p = passages.splice(i--, 1)[0]; p.f(); } }
    if (cineCible) { J.yaw += ecart(cineCible.yaw, J.yaw) * (1 - Math.exp(-dt * 1.4)); J.pitch += (cineCible.pitch - J.pitch) * (1 - Math.exp(-dt * 1.4)); }
    if (mode === 'jeu' || mode === 'doc') { camera(dt); viser(); }
    if (cine && cine.cam) { const c = cine.cam; cam.position.set(c[0], c[1] + Math.sin(t * .3) * .2, c[2]); cam.lookAt(c[3], c[4], c[5]); }
    if (mode === 'titre' || mode === 'intro' || (mode === 'pause' && pauseTitre)) { const a = Math.sin(t * .05) * .05; cam.position.set(27 + Math.sin(t * .07), 30.4, 31); cam.lookAt(-4 + a * 40, 39 + Math.sin(t * .11) * .3, -4); }
    if (mode === 'jeu') { compter(); suiteFinale(dt); if (nEtape(7) && fait('posee') && !fait('prete')) remonter(dt); }
    tournerLampe(dt); lanterne(dt); animPortes(dt);
    // figures qui s'effacent quand on approche
    for (const n in FIG) { const f = FIG[n], d = Math.hypot(f.o.position.x - J.p.x, f.o.position.z - J.p.z); if (f.fuit && d < f.fuit) { Son.jouer('goutte', { v: .7, p: [f.o.position.x, f.o.position.y + 1, f.o.position.z], r: .5 }); cacher(n); peurCible = Math.max(peurCible, .5); } }
    // orage
    const e = etat.etape; if (mode === 'jeu' && e >= 2 && e < 8 && t > prochainEclair) { prochainEclair = t + 14 + Math.random() * 22; eclair(.5 + Math.random() * .5, .8 + Math.random() * 2.2); }
    if (mode === 'jeu' && t > prochainAppel && !app && nEtape(5) && !interieur(J.zone) && J.bouge && !(tour && Math.hypot(J.p.x - PT.chapelle.p[0], J.p.z - PT.chapelle.p[2]) < 12)) { prochainAppel = t + (55 + Math.random() * 35) * [1.8, 1, .65][REG.difficulte]; const q = J.p.clone(), y = J.yaw; retour = () => { placer(q.x, q.y, q.z, y); }; appel({ duree: 5.5 }); app.suit = true; }
    const A = Monde.A; A.ecl += ((A.cible || 0) - A.ecl) * (1 - Math.exp(-dt * (REG.flash ? 7 : 34)));
    // valeurs lissées
    const ln = (o, c, v) => { o.value += (c - o.value) * (1 - Math.exp(-dt * v)); };
    ln(post.noir, noirCible, vitNoir); if (noirCible === 0 && post.noir.value < .004) post.noir.value = 0; if (noirCible === 1 && post.noir.value > .996) post.noir.value = 1;
    ln(post.peur, peurCible, 2.2); peurCible *= Math.exp(-dt * .55); ln(post.eau, eauCible, .55); lum.aux.intensity += (auxCible - lum.aux.intensity) * (1 - Math.exp(-dt * 9));
    if (film) animFilm(dt);
    if (fx.bougies.visible && !(lampe.on)) { const q = PT.autel.p; lum.aux.position.set(q[0], q[1] + .35, q[2] - .28); lum.aux.color.setHex(0xffa850); auxCible = 1.0 + .14 * Math.sin(t * 11) + .1 * Math.sin(t * 7.3); fx.bougies.children.forEach((o, i) => o.scale.y = .9 + .16 * Math.sin(t * 9 + i * 2)); }
    if (embruns < 2) { embruns += dt * .55; fx.embruns.material.uniforms.k.value = embruns; if (embruns >= 2) fx.embruns.visible = false; }
    if (e < 2 && N.barque.visible) { N.barque.position.x = Math.min(140, N.barque.position.x + dt * (mode === 'jeu' ? .9 : 0)); N.barque.position.y = .25 + Math.sin(t * .9) * .3; N.barque.rotation.z = Math.sin(t * 1.1) * .06; }
    N.hesperus.position.y = -.6 + Math.sin(t * .6) * .4; N.hesperus.rotation.z = Math.sin(t * .5) * .03;
    // horloge arrêtée à 9 h 04, sauf la nuit quand on ne la regarde pas
    if ((tAmb -= dt) < 0) { tAmb = .25; ambiances(); if (e >= 3 && e < 7 && J.zone !== 'cuisine' && interieur(J.zone) && J.zone !== 'tour') Son.jouer('tic', { v: .5, p: PT.horloge.p, r: .4 }); }
    Monde.ambiance(dt, J.p, mode === 'jeu' || mode === 'doc' || mode === 'film' ? interieur(J.zone) && J.zone !== 'lampe' : false);
    // interface
    if (sousFin && t > sousFin) { $('soustitre').className = ''; sousFin = 0; } if (!sousFin && sousFile.length && (mode === 'jeu')) { const s = sousFile.shift(); $('soustitre').textContent = s.s; $('soustitre').className = 'la' + (s.voix ? ' voix' : ''); sousFin = t + s.d; }
    const x = vise && mode === 'jeu' ? vise.x : ''; if ($('action').dataset.x !== x) { $('action').dataset.x = x; if (x) { $('action').textContent = x; if (source !== 'doigt') { const k = document.createElement('kbd'); k.textContent = source === 'manette' ? Manette.court(REG.b_agir) : Reglages.nomTouche(REG.agir); $('action').prepend(k); } } $('action').classList.toggle('la', !!x); $('point').classList.toggle('vise', !!x); }
    if (objFin && t > objFin) { objFin = 0; $('objectif').classList.remove('la'); }
  }
  function remonter(dt) {
    const tient = tientAgir() && vise && vise.a.id === 'tourner'; lampe.rem = lampe.rem || 0;
    if (tient) { lampe.rem = Math.min(1, lampe.rem + dt / 5); N.manivelle.rotation.x -= dt * 5; if (t > (lampe.clic || 0)) { lampe.clic = t + .5; Son.jouer('manivelle', { v: .6 }); Manette.vibrer(.1, .4, 70); } }
    jauge(lampe.rem); if (lampe.rem >= 1) { etat.f.prete = 1; jauge(0); dire(TXT.dit.prete); objectif(TXT.obj.allumer); Son.jouer('loquet', { v: 1 }); }
  }

  // ------------------------------------------------------------ entrées, menus
  let doigt = false, tient = false, verrou = true, dejaPris = false, glisse = null;
  const tientAgir = () => T[REG.agir] || T.souris || T.doigt || pad.agir;
  function regarder(dx, dy) { if (mode !== 'jeu' || cineCible) return; const k = .0021 * REG.souris / 100; J.yaw -= dx * k; J.pitch = borne(J.pitch - dy * k * (REG.sinv ? -1 : 1), -1.45, 1.45); }
  async function capturer() { if (source !== 'clavier' || !verrou) return; try { const p = $('vue').requestPointerLock(); if (p && p.then) await p; } catch (e) { sansVerrou(); } }
  const sansVerrou = () => { if (!dejaPris) verrou = false; };   // après Échap, le navigateur refuse une seconde : un clic suffit ensuite
  let pauseTitre = false, pauseT = 0, redessiner = false;
  function pause(on) {
    if (on && (mode === 'jeu' || mode === 'doc')) {
      if (mode === 'doc') { $('doc').hidden = true; docApres && docApres(); docApres = null; }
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
  const pad = { x: 0, y: 0, agir: false, court: false }, FL = {}; let source = 'clavier', repT = 0, repS = '', avaitManette = false;
  function changerSource(s) { if (source === s) return; source = s; document.body.classList.toggle('manette', s === 'manette'); $('action').dataset.x = '#'; aides(); }
  function manette(dt) {
    const m = Manette.lire(REG.mzone / 100); pad.x = pad.y = 0; pad.agir = pad.court = false; Reglages.etatManette(m);
    if (!m) { if (avaitManette) { avaitManette = false; if (source === 'manette') { avis('Manette débranchée.'); if (mode === 'jeu') pause(true); changerSource('clavier'); } } return; }
    if (!avaitManette) { avaitManette = true; if (mode !== 'charge') avis('Manette connectée.'); }
    if (Reglages.ecoute) { if (Reglages.ecoute.o.t === 'touche' && m.neuf(1)) Reglages.stop(); return; }
    if (m.agit) { changerSource('manette'); if (m.bas.length) Son.reveiller(); }
    if (ecran()) return menuManette(m, dt);
    if (mode === 'intro' || mode === 'film') { if (m.neuf(0) || m.neuf(1) || m.neuf(9)) passer && passer(); return; }
    if (mode === 'doc') { $('doc').querySelector('article').scrollTop += (m.g[1] + m.d[1]) * dt * 700; if (m.neuf(REG.b_pause)) pause(true); else if (m.neuf(REG.b_agir) || m.neuf(REG.b_retour) || m.neuf(0) || m.neuf(1)) fermerDoc(); return; }
    if (mode !== 'jeu') return;
    if (m.neuf(REG.b_pause)) return pause(true);
    const [pas, vue] = REG.msticks === 'droite' ? [m.d, m.g] : [m.g, m.d]; pad.x = pas[0]; pad.y = pas[1]; pad.court = m.tenu(REG.b_courir); pad.agir = m.tenu(REG.b_agir);
    const l = Math.hypot(...vue);
    if (l && !cineCible) {                                                      // douce au centre, vive au bord, un peu freinée sur un objet
      const k = Math.pow(l, .9) * 2.7 * dt * REG.mvit / 100 * (vise ? .62 : 1); J.yaw -= vue[0] * k; J.pitch = borne(J.pitch - vue[1] * k * REG.mvert / 100 * (REG.minv ? -1 : 1), -1.45, 1.45);
    }
    if (m.neuf(REG.b_agir)) action();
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
    aides.mots = m ? { regard: REG.msticks === 'droite' ? 'gauche' : 'droit', pas: REG.msticks === 'droite' ? 'droit' : 'gauche', courir: B(REG.b_courir), agir: B(REG.b_agir) } : { marche, courir: N(REG.courir), agir: N(REG.agir) };
    const L = m ? [['Marcher', 'Stick ' + aides.mots.pas], ['Regarder', 'Stick ' + aides.mots.regard], ['Agir', B(REG.b_agir)], ['Courir', B(REG.b_courir)], ['Refermer', B(REG.b_retour)], ['Pause', B(REG.b_pause)]]
      : dg ? [['Marcher', 'Rond de gauche'], ['Courir', 'Pousser le rond à fond'], ['Regarder', 'Glisser à droite'], ['Agir', 'Bouton de droite']] : [['Marcher', marche + ' ou flèches'], ['Courir', N(REG.courir)], ['Regarder', 'Souris'], ['Agir', N(REG.agir) + ' ou clic'], ['Pause', 'Échap ou ' + N(REG.pause)]];
    $('commandes').replaceChildren(...L.map(([a, b]) => { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); return d; }));
    document.querySelectorAll('.passer').forEach(e => e.textContent = m ? B(0) + ' pour passer' : dg ? 'Touchez pour passer' : 'Clic ou Entrée pour passer');
    $('doc').querySelector('.aide').textContent = m ? B(REG.b_agir) + ' ou ' + B(REG.b_retour) + ' pour refermer' : dg ? 'Touchez pour refermer' : 'Clic ou ' + N(REG.agir) + ' pour refermer';
    $('aide-menu').textContent = m ? `${B(4)} et ${B(5)} changent d’onglet. ${B(0)} choisit, ${B(1)} revient.` : dg ? '' : 'Au clavier : flèches pour choisir et régler, Échap pour revenir.';
  }

  // ------------------------------------------------------------ réglages appliqués au jeu
  function appliquer(k) {
    const tout = !k, est = (...L) => tout || L.includes(k);
    if (est('lum')) post.lum.value = REG.lum / 100; if (est('sat')) post.sat.value = .82 * REG.sat / 100; if (est('halo')) post.halo.value = .55 * REG.halo / 100; if (est('grain')) post.grain.value = REG.grain / 100;
    if (est('fov') && !film) { cam.fov = REG.fov; cam.updateProjectionMatrix(); }
    if (est('ombres')) Monde.qualite({ ombres: { sans: 0, normales: 512, fines: 1024 }[REG.ombres] }); if (est('herbe')) Monde.qualite({ herbe: { rare: .25, moyenne: .6, dense: 1 }[REG.herbe] }); if (est('lisse')) Monde.qualite({ lisse: REG.lisse });
    if (est('net', 'ips')) { qualite = REG.net === 'auto' ? 1 : +REG.net; bloquee = REG.net !== 'auto'; avantQ = sansEffet = 0; durees = []; cadrer(); }
    if (est('son')) Son.volume(REG.son / 100); if (est('vamb', 'veff', 'vvoix', 'ecoute', 'sursauts')) Son.regler({ amb: REG.vamb / 100, eff: REG.veff / 100, voix: REG.vvoix / 100, choc: { forts: 1, doux: .35, sans: 0 }[REG.sursauts], casque: REG.ecoute === 'casque' });
    if (est('mvib', 'symb')) { Manette.regler({ force: REG.mvib / 100, symboles: REG.symb }); if (k === 'mvib') Manette.vibrer(.6, .5, 250); }
    if (est('taille', 'fond', 'police', 'point')) { const b = document.body; b.style.setProperty('--z', REG.taille); b.classList.toggle('fond', REG.fond); b.classList.toggle('lisible', REG.police === 'lisible'); b.classList.toggle('sans-point', !REG.point); }
    if (est('objectif') && !tout) montrerObjectif();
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
      if (e.code === REG.agir && !e.repeat) { T[e.code] = true; action(); }
      T[e.code] = true; if (/Arrow|Space|Tab|Page|Home|End|Quote|Slash|Backspace/.test(e.code)) e.preventDefault();
    });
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
    $('revoir').addEventListener('click', revoir); $('voir-preuves').addEventListener('click', ouvrirPreuves); $('fin-preuves').addEventListener('click', ouvrirPreuves); $('fermer-preuves').addEventListener('click', fermerPreuves); $('ouvrir-reglages').addEventListener('click', ouvrirReglages); $('regler').addEventListener('click', ouvrirReglages); $('fermer-reglages').addEventListener('click', fermerReglages);
    $('continuer').addEventListener('click', () => pause(false));
    const accueil = () => { $('pause').hidden = true; pauseTitre = false; $('hud').style.opacity = ''; $('fin').hidden = true; $('hud').hidden = true; Son.pause(false); Son.silence(.5); remise(); titre(); }; $('quitter').addEventListener('click', accueil); $('rejouer').addEventListener('click', accueil);
    Reglages.construire(); Reglages.quand(appliquer);
    $('r-plein').addEventListener('click', async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch (e) { avis('Le navigateur refuse le plein écran ici. Essayez la touche F11.'); } });
    document.addEventListener('fullscreenchange', () => { $('r-plein').textContent = document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran'; });
    let essaiSon = false; $('r-test').addEventListener('click', async () => {        // un bruit, une voix, un pas : chaque famille s'entend
      if (essaiSon) return; essaiSon = true; const b = $('r-test'), x = b.textContent; try { if (!Son.pret) { b.textContent = 'Préparation du son'; await Son.charger(); appliquer('son'); appliquer('vamb'); } } catch (e) { }
      b.textContent = 'Écoutez'; const c = cam.position, d = V(1, 0, 0).applyQuaternion(cam.quaternion), p = k => [c.x + d.x * k, c.y, c.z + d.z * k]; Son.pause(false); Son.oreille(c, V(0, 0, -1).applyQuaternion(cam.quaternion));
      const L = {}; if (pauseTitre) { L.on = 1; Son.boucle('mer', .5, .6); } Son.jouer('pas_bois0', { v: .7, p: p(-3), d: .5 }); Son.jouer('pas_bois1', { v: .7, p: p(3), d: 1.1 }); Son.jouer('appel', { v: .8, p: p(-2), d: 1.9, r: .4 });
      setTimeout(() => { if (L.on) Son.silence(.6); setTimeout(() => { if (mode === 'pause' && !pauseTitre) Son.pause(true); b.textContent = x; essaiSon = false; }, 700); }, 3400);
    });
    addEventListener('gamepadconnected', () => { }); addEventListener('gamepaddisconnected', () => { });   // certains navigateurs n'exposent la manette qu'à ce prix
    addEventListener('resize', () => { cadrer(); redessiner = true; }); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'jeu' && !JEU.essai) pause(true); });
  }
  function cadrer() { const l = innerWidth, h = innerHeight; Monde.taille(l, h, Math.min(qualite * Math.min(devicePixelRatio || 1, 1.5), 1920 / l)); }
  function titre() { mode = 'titre'; etat.etape = 0; objets(); Monde.heure(.62); fx.pluie.material.uniforms.a.value = 0; post.noir.value = 1; noirCible = 0; vitNoir = 1.2; $('titre').classList.remove('part'); const s = lire('partie'); $('reprendre').hidden = !(s && s.etape); J.lanterne = false; $(s && s.etape ? 'reprendre' : 'commencer').focus({ preventScroll: true }); }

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
    if (s) { carton(''); await preparerSon(k => { $('carton').querySelector('p').textContent = 'La mer se lève… ' + Math.round(k * 100) + ' %'; }, 0); }
    else { await ouverture(); carton(TXT.debut); await dormir(6400); }
    $('carton').classList.remove('la'); post.noir.value = 1; vitNoir = .8; jouerPartie(s); dans(3, () => vitNoir = 3);
  }
  // depuis l'écran titre : revoir les faits, puis revenir. La partie enregistrée n'est pas touchée.
  async function revoir() { if (mode !== 'titre') return; partir(); await ouverture(); document.exitPointerLock && document.exitPointerLock(); Son.silence(1.5); $('carton').querySelector('small').hidden = true; remise(); titre(); $('revoir').focus({ preventScroll: true }); }

  // ------------------------------------------------------------ le film des faits réels, tourné en direct dans le décor
  let film = null;
  const entreP = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  function decor(e, heure, pluie, x, z, y) {
    remise(); passages = []; etat.etape = e; objets(); N.hesperus.visible = N.barque.visible = false; Monde.heure(heure); fx.pluie.material.uniforms.a.value = pluie; Monde.U.mouille.value = pluie;
    placer(x, y === undefined ? Monde.sol(x, z) : y, z, 0); Monde.A.dedans = interieur(J.zone) ? 1 : 0; tAmb = 0;
  }
  const ouvrirA = (n, a) => { const d = PORTES[n]; d.a = d.but = a; d.o.rotation.y = a * a * (3 - 2 * a) * d.ouv; };
  const PLANS = [
    { d: 6.6, x: 'photo', doc: 'phare-2012.jpg', r: -1.2, pose() { decor(1, 0, 0, 30, 34); Son.note(293.7, .2); Son.note(146.8, .2); dans(2.4, () => Son.note(349.2, .14)); } },
    { d: 5.6, x: 'carte', doc: 'carte-1903.jpg', r: .8, zoom: [69, 42, 2.6], pose() { Son.note(196, .2); dans(2.6, () => Son.note(261.6, .13)); } },
    { d: 5, x: 'nuit', pose() { decor(2, 1, 1, -10, 26); Son.note(220, .2); dans(2.7, () => eclair(.35, 1.1)); dans(3, () => Son.note(233.1, .14)); }, im: k => [[-19, 27.4, 33], [-17, 28, 30.3], [1, 35.5, 2], [.2, 37, 2], 47, k] },
    { d: 4.4, x: 'couloir', pose() { decor(1, 0, 0, 0, 9.9, F); ouvrirA('porte_entree', 1); ouvrirA('porte_cuisine', .55); ouvrirA('porte_reserve', .3); Son.note(174.6, .2); Son.jouer('grince', { v: .16, r: .7, t: .7, d: 1.4 }); }, im: k => [[.02, 29.72, 10.25], [0, 29.62, 8.7], [0, 29.3, 3], [0, 29.3, 3], 54, k] },
    { d: 8.2, x: 'telegramme', pose() { decor(1, 0, 0, 30, 34); Son.note(146.8, .22); for (let i = 0; i < 9; i++) dans(.7 + i * .17 + (i % 3 === 2 ? .08 : 0), () => Son.jouer('tic', { v: .4, t: 1.5, r: .3 })); dans(3.6, () => Son.note(174.6, .15)); }, im: k => [[37, 27.2, 39], [33.4, 28.3, 36.1], [4, 34.5, 6], [1.4, 36.8, 2.6], 44, k] },
    { d: 7.8, x: 'journal', doc: 'journal-1900.png', r: -1.6, marques: [[18.5, 28.5, 65, 6.2, 1.5], [35, 35.2, 30.5, 6.2, 2.1], [5, 82.5, 90, 7.2, 3.6], [5, 89.9, 86, 7.2, 4.3]], pose() { Son.note(207.7, .2); Son.jouer('papier', { v: .5 }); dans(3.6, () => Son.note(164.8, .16)); } },
    { d: 4.4, x: 'horloge', pose() { decor(1, 0, 0, -2.2, 8.6, F); Son.note(329.6, .16); }, im: k => [[-2.35, 29.72, 8.55], [-2.02, 29.84, 8.0], [-1.76, 29.9, 7.05], [-1.76, 29.9, 7.05], 40, k] },
    { d: 5.4, x: 'manteau', pose() { decor(1, 0, 0, 0, 8.2, F); ouvrirA('porte_entree', 1); Son.note(311.1, .16); }, im: k => [[-.55, 29.85, 8.3], [-.45, 29.75, 7.75], [.95, 29.45, 6.8], [.95, 29.45, 6.8], 46, k] },
    { d: 8.8, x: 'vague', pose() { decor(1, .28, .8, -60, 34.6); Son.note(146.8, .22); Son.note(155.6, .12); Son.jouer('vague', { v: .9, t: .5, d: .6 }); }, im(k) { fx.mer.material.uniforms.crete.value.set(-136 + 50 * k, 12.5 * borne(.35 + k * 1.1, 0, 1), 11); return [[-61.2, 8.6, 35.1], [-59.9, 9.1, 34.7], [-74, 6.8, 36.4], [-75, 9.4, 36.6], 56, k]; } },
    { d: 6.4, x: 'disparus', doc: 'ile-2012.jpg', r: 1, pose() { decor(1, 0, 0, 30, 34); Son.note(146.8, .22); Son.note(220, .14); dans(2.6, () => Son.note(174.6, .14)); } },
  ];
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
      if (f.fin || ++f.i >= PLANS.length) { film = passer = null; $('film').hidden = true; decor(0, 0, 0, 30, 34); cam.fov = REG.fov; cam.updateProjectionMatrix(); post.noir.value = noirCible = 1; Son.silence(1.2); etat.muet = true; f.ok(); return; }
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
  function jouerPartie(s) { mode = 'jeu'; cine = null; $('hud').hidden = false; $('objectif').dataset.x = ''; if (s && s.etape) reprise(s); else { remise(); objets(); fx.pluie.material.uniforms.a.value = 0; Monde.U.mouille.value = 0; etape(0); } noirCible = 0; if (!JEU.essai) dans(1, () => { const a = !(s && s.etape); if (a || !(verrou || source !== 'clavier')) dire((source === 'doigt' ? TXT.aide.doigt : source === 'manette' ? TXT.aide.manette : verrou ? TXT.aide.souris : TXT.aide.glisser).replace(/\{(\w+)\}/g, (_, k) => aides.mots[k] || ''), { d: 5 }); }); $('carton').querySelector('small').hidden = true; }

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
      const W = await Monde.charger(R, cam, k => { barre.firstElementChild.style.transform = `scaleX(${k})`; });
      ({ N, M, PT, D } = W); ({ fx, lum, post } = Monde); F = D.plancher; const T0 = PT.tour; ZL = T0.zl; RI = T0.ri; TH0 = T0.th0; RISE = T0.monte; ZP = T0.zp; PAL = T0.palier; OUV = PT.ouverture;
      colliders = D.colliders; W.scene.add(LG); N.lanterne.updateMatrixWorld();
      const l2 = N.lanterne.clone(); l2.position.set(0, 0, 0); l2.traverse(o => o.castShadow = false); LG.add(l2); LG.scale.setScalar(.92); LG.add(N.flamme); N.flamme.position.set(0, 0, 0);
      fx.cires = [1, 2, 3].map(k => { const o = N.manteau.clone(); o.traverse(m => { if (m.isMesh && m.material.name === 'toile') m.material = M.toile2 || Monde.matiere('toile2'); }); o.position.set(...PT['patere_' + k].p); o.rotation.y = -Math.PI / 2; o.visible = false; W.scene.add(o); return o; });
      const h = 9 + 4 / 60; N.aiguille_h.rotation.z = -(h / 12) * TAU; N.aiguille_m.rotation.z = -(4 / 60) * TAU;
      portes(); actions(); entrees(); remise(); objets(); appliquer(); barre.hidden = true; $('choix').hidden = false; titre();
      if (hot && hot.partie && !lire('partie')) ecrire('partie', hot.partie), $('reprendre').hidden = false;
      R.compile(W.scene, cam); requestAnimationFrame(image);
      window.claude?.hot?.snapshot?.(() => ({ partie: lire('partie') }));
    } catch (e) { console.error(e); barre.className = 'erreur'; barre.querySelector('span').textContent = 'Le jeu n’a pas pu se charger (' + e.message + '). Rechargez la page, ou essayez un navigateur récent avec l’accélération graphique activée.'; }
  }
  const h = window.claude?.hot; h?.ready ? h.ready(demarrer) : demarrer(h?.data);

  // outils d'essai
  return { essai: false, etat, J, T, tic, manette, pause, ecran, REG, pad, PLANS, appliquer, get film() { return film; }, get source() { return source; }, passer: () => passer && passer(), placer, reprise, commencer, jouerPartie, action, dire, get vise() { return vise; }, get mode() { return mode; }, set mode(m) { mode = m; }, get t() { return t; }, get app() { return app; }, get finale() { return finale; }, get lampe() { return lampe; }, get compte() { return compte; }, fermerDoc: () => { docT = 0; fermerDoc(); }, PORTES, zoneDe, surfaces, get cam() { return cam; }, get qualite() { return qualite; }, FIG, passages: () => passages };
})();
