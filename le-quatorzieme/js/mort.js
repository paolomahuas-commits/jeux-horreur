// Chemins : où l'on peut marcher, ce que l'on peut voir. Mort : comment il cherche, écoute, poursuit.
'use strict';
const Chemins = (() => {
  let D, PT, P, g, H = new Map(), bloc, haut, prix, OBS = {}, porteDe = new Map(), exact = new Map();
  const C = 2, cle = (i, j) => i * 4096 + j;
  function preparer(d, portes) {
    D = d; PT = d.points; P = portes; g = Monde.G0; H.clear(); porteDe.clear(); exact.clear();
    for (const b of D.colliders) poserBoite(b);
    const n = g.nx * g.nz; bloc = new Uint8Array(n); haut = new Float32Array(n); prix = new Float32Array(n);
    { const b = PT.barrage, o = [-b.t[1], b.t[0]]; for (const s of [-1, 1]) for (const q of [.95, 1.35]) { const x = b.p[0] + o[0] * s * q, z = b.p[2] + o[1] * s * q; poserBoite([x - .2, z - .2, x + .2, z + .2, b.box[4], b.box[5]]); } }
    for (let j = 0, k = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++, k++) {
      const x = g.x0 + i * g.pas, z = g.z0 + j * g.pas, h = haut[k] = solDe(x, z), m = mur(x, z); prix[k] = m < .8 ? 1.5 : 1;
      if (m < .42 || i < 2 || j < 2 || i > g.nx - 3 || j > g.nz - 3) { bloc[k] = 1; continue; }
      for (const b of proches(x, z)) { if (b[4] > h + 1.6 || b[5] < h + .28) continue; const ex = x - Math.max(b[0], Math.min(b[2], x)), ez = z - Math.max(b[1], Math.min(b[3], z)); if (ex * ex + ez * ez < .078) { bloc[k] = 1; break; } }
    }
    for (const n2 in P) { const d2 = P[n2]; for (let s = -1.25; s <= 1.26; s += .25) { const x = d2.c[0] + d2.ded[0] * s, z = d2.c[2] + d2.ded[1] * s, k = cell(x, z); bloc[k] = 0; if (!exact.has(k) || Math.abs(s) < .3) exact.set(k, [x, z]); if (Math.abs(s) < .3) porteDe.set(k, n2); } }
    for (const n2 in P) seuil(P[n2]);
  }
  function poserBoite(b) { for (let i = Math.floor((b[0] - .6) / C); i <= Math.floor((b[2] + .6) / C); i++) for (let j = Math.floor((b[1] - .6) / C); j <= Math.floor((b[3] + .6) / C); j++) { const k = cle(i + 500, j + 500); if (!H.has(k)) H.set(k, []); H.get(k).push(b); } }
  // distance à la paroi : positive dans la galerie
  const mur = (x, z) => Monde.sol(x, z, g.terre) / 51 - 1;
  // un éboulis, un barrage : fermé ou ouvert selon l'histoire
  function obstacle(id, box, on) { OBS[id] = { box, on }; }
  const barreici = (x, z) => { for (const k in OBS) { const o = OBS[k]; if (o.on && x > o.box[0] - .2 && x < o.box[2] + .2 && z > o.box[1] - .2 && z < o.box[3] + .2) return true; } return false; };
  // on passe au milieu d'une porte, jamais entre deux battants
  const seuil = d => { const [x0, z0, x1, z1] = d.box, c = cell(d.c[0], d.c[2]); for (let u = 0; u <= 1.001; u += .2) { const k = cell(x1 - x0 > z1 - z0 ? x0 + (x1 - x0) * u : d.c[0], x1 - x0 > z1 - z0 ? d.c[2] : z0 + (z1 - z0) * u); if (k !== c && !porteDe.has(k)) bloc[k] = 1; } };
  const proches = (x, z) => H.get(cle(Math.floor(x / C) + 500, Math.floor(z / C) + 500)) || [];
  const solDe = (x, z) => Monde.sol(x, z);
  const cell = (x, z) => Math.round((z - g.z0) / g.pas) * g.nx + Math.round((x - g.x0) / g.pas);
  const pos = k => exact.get(k) || [g.x0 + (k % g.nx) * g.pas, g.z0 + Math.floor(k / g.nx) * g.pas];
  function libreA(x, z) { let k = cell(x, z); if (!bloc[k]) return k; for (let r = 1; r < 9; r++) { let m = -1, md = 1e9; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const q = k + b * g.nx + a; if (q < 0 || q >= bloc.length || bloc[q]) continue; const d = a * a + b * b; if (d < md && Math.abs(haut[q] - solDe(x, z)) < 1.2) { md = d; m = q; } } if (m >= 0) return m; } return -1; }
  // A* sur la grille du sol
  let gs, de, marque, tour = 0, tas;
  function route(ax, az, bx, bz, o = {}) {
    const a = libreA(ax, az), b = libreA(bx, bz); if (a < 0 || b < 0) return null; const n = bloc.length, nx = g.nx;
    if (!gs) { gs = new Float32Array(n); de = new Int32Array(n); marque = new Int32Array(n); }
    let ob = false; for (const k in OBS) ob = ob || OBS[k].on; tour++; tas = []; const X = b % nx, Z = Math.floor(b / nx), h = k => { const u = Math.abs(k % nx - X), v = Math.abs(Math.floor(k / nx) - Z); return Math.max(u, v) + .414 * Math.min(u, v); };
    const fermeA = new Set(); gs[a] = 0; marque[a] = tour; de[a] = -1; pousser(h(a), a); let vu = 0;
    while (tas.length) {
      const k = tirer(); if (fermeA.has(k)) continue; fermeA.add(k); if (k === b) break; if (++vu > 60000) return null; const kx = k % nx;
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
        if (!i && !j) continue; const q = k + j * nx + i; if (q < 0 || q >= n || Math.abs(q % nx - kx) > 1 || bloc[q] || fermeA.has(q)) continue; if (ob && barreici(g.x0 + (q % nx) * g.pas, g.z0 + Math.floor(q / nx) * g.pas)) continue; if (i && j && (bloc[k + i] || bloc[k + j * nx])) continue; if (Math.abs(haut[q] - haut[k]) > .42) continue;
        const pd = porteDe.get(q); if (pd && o.interdit && o.interdit(pd)) continue;
        const c = gs[k] + (i && j ? 1.414 : 1) * prix[q] + (pd && P[pd].a < .5 ? 5 : 0); if (marque[q] !== tour || c < gs[q]) { gs[q] = c; marque[q] = tour; de[q] = k; pousser(c + h(q), q); }
      }
    }
    if (marque[b] !== tour) return null; const L = []; for (let k = b; k >= 0; k = de[k]) { L.push(k); if (k === a) break; } L.reverse();
    // on coupe les virages inutiles
    const R = [pos(L[0])]; let i = 0; while (i < L.length - 1) { let j = Math.min(L.length - 1, i + 14); while (j > i + 1 && !droit(L[i], L[j])) j--; for (let q = i + 1; q < j; q++) if (porteDe.has(L[q])) { j = q; break; } R.push(pos(L[j])); i = j; }
    R.cout = gs[b]; return R;
  }
  function droit(a, b) { const [ax, az] = pos(a), [bx, bz] = pos(b), n = Math.ceil(Math.hypot(bx - ax, bz - az) / .25); let y = haut[a]; for (let i = 1; i <= n; i++) { const k = cell(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (bloc[k] || Math.abs(haut[k] - y) > .3) return false; y = haut[k]; } return true; }
  function pousser(f, k) { let i = tas.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= f) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } }
  function tirer() { const r = tas[0][1], d = tas.pop(); if (tas.length) { tas[0] = d; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < tas.length && tas[a][0] < tas[m][0]) m = a; if (b < tas.length && tas[b][0] < tas[m][0]) m = b; if (m === i) break; [tas[m], tas[i]] = [tas[i], tas[m]]; i = m; } } return r; }
  // rien entre les deux points ? murs, portes closes, relief
  const coupe = (a, b, q) => { let t0 = 0, t1 = 1; for (const [o, d, mi, ma] of [[a[0], b[0] - a[0], q[0], q[2]], [a[1], b[1] - a[1], q[4], q[5]], [a[2], b[2] - a[2], q[1], q[3]]]) { if (Math.abs(d) < 1e-6) { if (o < mi || o > ma) return false; continue; } let u = (mi - o) / d, v = (ma - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } return true; };
  function voit(a, b) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(L / .5)); let av = -1; for (const k in OBS) if (OBS[k].on && coupe(a, b, OBS[k].box)) return false;
    for (let i = 0; i <= n; i++) { const u = i / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u; if (mur(x, z) < .02 && i && i < n) return false; const k = cle(Math.floor(x / C) + 500, Math.floor(z / C) + 500); if (k === av) continue; av = k; for (const q of H.get(k) || []) if (q[5] - q[4] > .5 && coupe(a, b, q)) return false; }
    for (const n2 in P) { const p = P[n2]; if (p.a < .5 && Math.abs(p.c[0] - a[0]) + Math.abs(p.c[2] - a[2]) < L + 3 && coupe(a, b, p.box)) return false; }
    return true;
  }
  return { preparer, mur, obstacle, get OBS() { return OBS; }, proches, solDe, route, voit, cell, libreA, pos, porteDe, bloque: (x, z) => bloc[cell(x, z)], get g() { return g; } };
})();

const Mort = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), ec = (a, b) => ((a - b + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI, borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const E = { actif: false, etat: 'absent', p: V(0, 0, 0), cap: 0, doute: 0, T: 0, route: null, ri: 0, dernier: V(0, 0, 0), perdu: 0, d: 99, voit: false, interdites: new Set(), ronde: null, forces: {}, hit: 0 };
  let e, J, api, pasD = 0, piste = 0, traces = [], ti = 0;
  const DIF = () => api.REG.difficulte, par = (a, b, c) => [a, b, c][DIF()];
  function creer(a) { api = a; J = a.J; e = E.etre = Gens.creer('peter'); e.virage = 6; Gens.lueur.value = .42; for (let i = 0; i < 60; i++) { const o = Monde.N.trace.clone(); o.visible = false; Monde.fx.traces.add(o); traces.push(o); } }
  function apparaitre(x, z, etat = 'patrouille', cap) { E.actif = true; E.etat = etat; E.p.set(x, Chemins.solDe(x, z), z); if (cap !== undefined) E.cap = cap; E.T = 0; E.route = null; E.doute = 0; E.perdu = 0; E.porte = null; E.points = null; e.poser([x, E.p.y, z], E.cap); e.visible = true; e.gueule = 0; e.g.rotation.x = 0; e.animer(.1, true); }
  function partir() { E.actif = false; E.etat = 'absent'; e.visible = false; E.d = 99; E.voit = false; E.scene = null; E.doute = 0; Monde.U.lui.value.set(0, -99, 0); }
  function etat(n) { if (E.etat === n) return; E.etat = n; E.T = 0; E.route = null; E.sous = 0; }
  // un bruit : force = portée en mètres
  function entendre(x, z, force, o = {}) {
    if (!E.actif || E.scene || /traque|porte|compte|retrait|absent/.test(E.etat)) return; const d = Math.hypot(x - E.p.x, z - E.p.z) / par(.75, 1, 1.2); if (d > force) return;
    if (E.etat === 'fouille' && !o.fort && d > force * .6) return; E.but = [x, z]; if (E.etat !== 'enquete') { etat('enquete'); E.sous = 0; } else E.route = null;
    E.doute = Math.min(.9, E.doute + .15);
  }
  // une pierre qui tombe : il va voir. Au bout de quelques fois, il comprend d'où elle vient
  function pierre(x, z) { if (!E.actif || E.scene || /traque|porte|retrait|absent/.test(E.etat)) return false; const d = Math.hypot(x - E.p.x, z - E.p.z); if (d > 26) return false; E.pierres = (E.pierres || 0) + 1; const su = E.pierres > par(6, 4, 3); E.but = su ? [J.p.x, J.p.z] : [x, z]; etat('enquete'); E.route = null; E.sous = 0; return su ? 'su' : true; }
  function mil(x, z) { if (!E.actif || E.scene || E.etat === 'absent') return false; const d = Math.hypot(x - E.p.x, z - E.p.z); if (d > 9) return false; E.grain = [x, z]; etat('compte'); return true; }
  function repousser(vers, duree = 40) { if (!E.actif) return; E.scene = null; etat('retrait'); E.but = vers || [api.PT.fond.p[0], api.PT.fond.p[2]]; E.repos = duree; }
  function vueEntrer() { E.vuCache = E.actif && (E.etat === 'traque' && (E.voit || E.perdu < 1.3)); }

  function avancer(dt, v, tol = .25) {
    const R = E.route; if (!R || E.ri >= R.length) return true; let rest = v * dt; e.vit = v;
    while (rest > 0 && E.ri < R.length) {
      const [x, z] = R[E.ri], dx = x - E.p.x, dz = z - E.p.z, l = Math.hypot(dx, dz);
      const pn = Chemins.porteDe.get(Chemins.cell(x, z)); if (pn && l < .95 && api.PORTES[pn].a < .5) { if (api.PORTES[pn].but) { e.vit = 0; return false; } E.porte = pn; return 'porte'; }
      if (l < (E.ri === R.length - 1 ? tol : .12)) { E.ri++; continue; }
      const p = Math.min(l, rest); E.p.x += dx / l * p; E.p.z += dz / l * p; rest -= p; E.cap = Math.atan2(dx, dz); pasD += p;
    }
    return E.ri >= R.length;
  }
  const viserRoute = (x, z) => { E.route = Chemins.route(E.p.x, E.p.z, x, z, { interdit: n => E.interdites.has(n) }); E.ri = 1; return !!E.route; };
  const mainPose = p => { e.pose = p; };

  function percevoir(dt) {
    const dx = J.p.x - E.p.x, dz = J.p.z - E.p.z, d = E.d = Math.hypot(dx, dz), y = J.oeilY || 1.6; E.voit = false; if (E.etat === 'absent' || J.invisible) return;
    const lampe = J.lanterne && J.allumee; let por = lampe ? par(13, 17, 21) : par(2.2, 3.0, 3.8); if (J.acc) por *= lampe ? .7 : .5; if (J.court && J.bouge) por *= 1.25; if (!J.bouge) por *= .75; if (E.etat === 'traque') por = Math.max(por, lampe ? 24 : J.bouge ? (J.acc ? 3.5 : 9) : 2.6);
    if (d < por && !(J.cache && !E.vuCache)) { const a = Math.abs(ec(Math.atan2(dx, dz), E.cap)); if (a < 1.15 || d < 1.8 || E.etat === 'traque') E.voit = Chemins.voit([E.p.x, E.p.y + 1.62, E.p.z], [J.p.x, J.p.y + y, J.p.z]); }
    if (E.voit) E.doute = Math.min(1, E.doute + dt * (.35 + 1.9 * (1 - d / por)) * par(.65, 1, 1.35)); else E.doute = Math.max(0, E.doute - dt * .16);
  }

  // choisit une ronde : assez près pour qu'on le sente, assez loin pour respirer
  function ronde() {
    const L = E.ronde || api.rondes(); if (L.length < 4) return L[Math.random() * L.length | 0]; let m = null, s = -1e9; for (const q of L) { const dj = Math.hypot(q[0] - J.p.x, q[1] - J.p.z), dm = Math.hypot(q[0] - E.p.x, q[1] - E.p.z); if (dm < 6) continue; const n = -Math.abs(dj - (E.loin || par(24, 17, 13))) - dm * .18 + Math.random() * 14; if (n > s) { s = n; m = q; } } return m;
  }
  const ETATS = {
    absent() { e.visible = false; if (E.repos > 0 && (E.repos -= ti) <= 0) { const L = (E.ronde || api.rondes()).filter(q => Math.hypot(q[0] - J.p.x, q[1] - J.p.z) > 30 && !Chemins.voit([q[0], Chemins.solDe(...q) + 1.7, q[1]], [J.p.x, J.p.y + 1.6, J.p.z])); if (L.length) { const q = L[Math.random() * L.length | 0]; apparaitre(q[0], q[1]); } else E.repos = 2; } },
    patrouille(dt) {
      if (E.doute >= 1) return traquer(); if (E.voit && E.doute > .22) { mainPose('mort_debout'); E.cap = Math.atan2(J.p.x - E.p.x, J.p.z - E.p.z); e.regard = J.tete; return; } e.regard = null;
      if (E.pauseT > 0) { E.pauseT -= dt; mainPose('mort_debout'); E.cap += Math.sin(E.T * .9) * dt * .5; return; }
      if (!E.route) { const q = ronde(); if (!q || !viserRoute(...q)) { E.pauseT = 1; return; } }
      mainPose('mort_marche'); const r = avancer(dt, par(1.05, 1.25, 1.4)); if (r === 'porte') { const n = E.porte; if (E.deja === n) { E.route = null; return; } E.deja = n; E.sur = false; etat('porte'); } else if (r) { E.route = null; E.deja = null; E.pauseT = 1.5 + Math.random() * 3; }
    },
    enquete(dt) {
      if (E.doute >= 1) return traquer(); e.regard = E.voit ? J.tete : null;
      if (!E.route && !E.sous) { if (!viserRoute(...E.but)) return etat('patrouille'); }
      if (!E.sous) { mainPose('mort_marche'); const r = avancer(dt, par(1.6, 2.0, 2.3), .8); if (r === 'porte') { E.sur = false; etat('porte'); } else if (r) { E.sous = 1; E.T = 0; } }
      else { mainPose('mort_debout'); E.cap += dt * 1.1 * Math.sin(E.T * 1.3); if (E.T > par(2.5, 3.5, 4.5)) { E.fait = null; etat('fouille'); } }
    },
    traque(dt) {
      e.regard = J.tete; e.gueule = .25 + .12 * Math.sin(E.T * 9); if (E.voit) { E.perdu = 0; E.dernier.copy(J.p); } else { E.perdu += dt; if (E.perdu < .9) E.dernier.copy(J.p); }
      if (E.d < .95 && Math.abs(J.p.y - E.p.y) < 1.3 && (!J.cache || E.vuCache) && !J.invisible && Chemins.voit([E.p.x, E.p.y + 1.2, E.p.z], [J.p.x, J.p.y + 1.0, J.p.z])) return api.prise();
      if (E.vuCache && J.cache && E.d < 1.7) return api.prise();
      if ((E.rt = (E.rt || 0) - dt) < 0 || !E.route) { E.rt = E.d < 6 ? .22 : .45; if (!viserRoute(E.dernier.x, E.dernier.z)) { E.fait = null; return etat('fouille'); } }
      mainPose('mort_traque'); const r = avancer(dt, (E.d > 14 ? par(4, 4.6, 5) : par(3.5, 4.05, 4.4)) * (E.frein || 1), .3);
      if (r === 'porte') { E.sur = E.perdu < 3; return etat('porte'); }
      if (r && !E.voit) { E.fait = null; e.gueule = 0; api.perdu && api.perdu(); return etat('fouille'); }
      if (E.perdu > par(5, 7, 9)) { E.fait = null; e.gueule = 0; return etat('fouille'); }
    },
    porte(dt) {
      const n = E.porte, p = api.PORTES[n]; if (!p || p.a > .5 || p.but) { const s = E.sur; E.route = null; if (s) { etat('traque'); E.perdu = 0; E.dernier.copy(J.p); } else etat(E.but ? 'enquete' : 'patrouille'); return; }
      E.cap = Math.atan2(p.c[0] - E.p.x, p.c[2] - E.p.z); e.regard = null; const c = [p.c[0], p.c[1] + .3, p.c[2]];
      if (!p.barree) { mainPose('mort_debout'); if (E.T > .55) { api.porte(n, true, { vit: E.sur ? 3 : .55 }); } return; }
      const T = E.T; if (E.sous < 3) { mainPose('mort_frappe'); const k = T / .8 - .5; e.coup = Math.max(0, Math.sin(k * 6.28)); if (T > .6 + E.sous * .8) { E.sous++; Son.jouer('coup', { v: 1, p: c, r: .35, dist: 4 }); if (E.d < 9) api.trembler(.12); } if (E.sous === 3) { E.T = 0; E.sous = 4; } return; }
      if (E.sous === 4) { mainPose('mort_debout'); if (E.interdites.has(n)) { if (T > 2) { E.route = null; E.but = null; etat('patrouille'); } return; } if (!E.sur && api.interieurDe(n) === J.zone && !J.cache && (J.bouge && !J.acc)) E.sur = true; if (T > (E.sur ? .9 : 4.2)) { if (E.sur) { E.sous = 5; E.T = 0; E.hit = 0; } else { E.but = null; etat('patrouille'); } } return; }
      mainPose('mort_force'); const per = 1.15, k = (T % per) / per; e.coup = k < .25 ? k * 4 : Math.max(0, 1 - (k - .25) * 2.4); if (T > E.hit * per + per * .2) { E.hit++; Son.jouer('coup', { v: 1, t: .72, p: c, r: .4, dist: 5 }); Son.jouer('craque', { v: .8, p: c, d: .08 }); api.trembler(E.d < 9 ? .4 : .1); if (E.hit >= (p.solide || par(9, 7, 5))) { p.barree = false; p.cassee = true; Son.jouer('bris', { v: 1, p: c, r: .5, dist: 4 }); api.porte(n, true, { claque: true }); } }
    },
    fouille(dt) {
      if (E.doute >= 1 || (E.voit && E.doute > .4 && E.d < 4)) return traquer(); e.regard = null;
      if (!E.fait) { const L = []; for (const k in api.PT.caches) { const c = api.PT.caches[k], d = Math.hypot(c.s[0] - E.p.x, c.s[2] - E.p.z); if (d < 9 && api.zoneDe(c.s[0], c.s[2]) === api.zoneDe(E.p.x, E.p.z)) L.push([c.s[0], c.s[2], k]); } for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = 3 + Math.random() * 4; if (api.zoneDe(E.p.x, E.p.z) === 'galerie') L.push([E.p.x + Math.sin(a) * r, E.p.z + Math.cos(a) * r]); } L.sort((a, b) => (a[2] === J.cache ? -1 : 0) - (b[2] === J.cache ? -1 : 0) + Math.random() - .5); E.points = L; E.fait = true; E.sous = 0; }
      if (E.sous === 1) {                                  // il écoute devant une cachette
        mainPose('mort_debout'); const q = E.points[0], ici = q && q[2] && q[2] === J.cache; if (q && q[2]) { const c = api.PT.caches[q[2]]; E.cap = Math.atan2(c.p[0] - E.p.x, c.p[2] - E.p.z); }
        if (ici) { E.ecoute = true; if (!J.apnee && E.T > 1.1) { E.entendu = (E.entendu || 0) + dt; if (E.entendu > par(1.5, .8, .5)) { E.ecoute = false; E.entendu = 0; return api.prise(); } } }
        if (E.T > (ici ? par(3.6, 4.6, 5.6) : 1.8)) { E.points.shift(); E.sous = 0; E.route = null; E.ecoute = false; E.entendu = 0; E.T = 0; } return;
      }
      E.ecoute = false; if (!E.points.length || E.T > 45) { E.fait = null; E.but = null; E.vuCache = false; E.route = null; etat('patrouille'); E.pauseT = 0; return; }
      if (!E.route) { const q = E.points[0]; if (!viserRoute(q[0], q[1])) { E.points.shift(); return; } }
      mainPose('mort_marche'); const r = avancer(dt, par(1.3, 1.6, 1.9), .35); if (r === 'porte') { E.sur = false; E.points.shift(); etat('porte'); } else if (r) { E.sous = 1; E.T = 0; }
    },
    compte(dt) {
      e.regard = null; e.gueule = 0; if (!E.sous) { if (!E.route && !viserRoute(...E.grain)) { E.sous = 1; E.T = 0; } mainPose('mort_marche'); if (avancer(dt, 2.6, .5)) { E.sous = 1; E.T = 0; } if (E.T > 4) { E.sous = 1; E.T = 0; } return; }
      mainPose('mort_compte'); if (E.T > (E.mot || 0)) { E.mot = E.T + 3.1; Son.jouer('compte', { v: .8, p: [E.p.x, E.p.y + .8, E.p.z], r: .3, dist: 1.6 }); } if (E.T > par(13, 10, 8)) { E.mot = 0; E.doute = 0; E.fait = null; etat('fouille'); }
    },
    retrait(dt) { e.regard = null; e.gueule = 0; if (!E.route && !viserRoute(...E.but)) return cacherLoin(); mainPose('mort_traque'); const r = avancer(dt, 3.6); if (r === 'porte') { api.porte(E.porte, true, { vit: 4 }); return; } if (r || (E.T > 3 && E.d > 26) || E.T > 25) cacherLoin(); },
  };
  function cacherLoin() { E.etat = 'absent'; E.route = null; e.visible = false; }
  function traquer() { if (E.etat === 'traque') return; etat('traque'); E.doute = 1; E.dernier.copy(J.p); E.perdu = 0; Son.jouer('choc', { v: .55, t: 1.3, r: .4 }); api.vu && api.vu(); }

  function tic(dt) {
    ti = dt; if (!E.actif) { E.d = 99; return; } E.T += dt; percevoir(dt);
    if (E.scene) { E.scene(dt); } else ETATS[E.etat](dt);
    if (!E.actif) return; E.p.y += (Chemins.solDe(E.p.x, E.p.z) - E.p.y) * Math.min(1, dt * 12); if (!E.libre) { e.p.copy(E.p); e.cap = E.cap; }
    Monde.U.lui.value.set(E.p.x, 0, E.p.z);
    // ce que l'on entend de lui
    E.dernierMot = (E.dernierMot || 0) + dt; const pr = E.etat !== 'absent' && e.visible, mur = pr && E.d < 25 && !Chemins.voit([E.p.x, E.p.y + 1.6, E.p.z], [J.p.x, J.p.y + 1.6, J.p.z]);
    Son.suivre('mort', 'souffle', [E.p.x, E.p.y + 1.6, E.p.z], pr && E.d < 16 && !E.muet ? (E.etat === 'traque' ? 1.2 : .85) : 0, .5, { t: E.etat === 'traque' ? 1.45 : 1, coupe: mur ? 900 : 9000, dist: 1.5, roll: 1.25 });
    if (pasD > (E.etat === 'traque' ? 1.25 : .72)) { pasD = 0; const eau = api.dansEau(E.p.x, E.p.z); if (!E.muet) Son.jouer((eau ? 'pas_eau' : 'pas_nu') + (Math.random() * 3 | 0), { v: mur ? .5 : .85, t: .85 + Math.random() * .2, p: [E.p.x, E.p.y + .1, E.p.z], r: .15, dist: 2.2 }); if (!E.libre) empreinte(E.p.x, E.p.z, E.cap); }
  }
  let gd = 1; function empreinte(x, z, cap) { const o = traces[piste = (piste + 1) % traces.length]; gd = -gd; const X = x + Math.cos(cap) * .11 * gd, Z = z - Math.sin(cap) * .11 * gd; o.position.set(X, Chemins.solDe(X, Z) + .012, Z); o.rotation.set(0, cap, 0); o.scale.set(gd, 1, 1); o.visible = !api.dansEau(x, z); return o; }
  const effacerTraces = () => traces.forEach(o => o.visible = false);
  // pour les scènes écrites : marcher le long d'une suite de points
  function mener(L, v, o = {}) { return new Promise(ok => { E.route = null; let i = 0; E.scene = dt => { if (!E.route) { if (i >= L.length) { mainPose(o.fin || 'mort_debout'); E.scene = () => { }; return ok(); } if (!viserRoute(...L[i++])) return; } mainPose(o.pose || 'mort_marche'); const r = avancer(dt, v); if (r === 'porte') api.porte(E.porte, true, { vit: 1 }); else if (r) E.route = null; }; }); }
  const tenir = (pose, cap) => { E.scene = () => { mainPose(pose); }; if (cap !== undefined) E.cap = cap; };
  return { E, creer, apparaitre, partir, tic, entendre, pierre, repousser, vueEntrer, mener, tenir, etat, empreinte, effacerTraces, traquer, get etre() { return e; } };
})();
