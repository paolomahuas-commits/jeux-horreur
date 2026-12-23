// Tous les sons du jeu sont calculés ici : aucun fichier audio.
'use strict';
const Son = (() => {
  let ctx, maitre, reverb, sec, volume = 0.8, pret = false;
  const T = {};                 // tampons
  const boucles = {};           // ambiances en boucle
  let SR = 44100;
  // volumes par famille, réglés par le joueur
  const vol = { amb: 1, eff: 1, voix: 1, choc: 1 }; let relief = 'HRTF', enPause = false;
  const famille = n => n === 'choc' ? vol.eff * vol.choc : n === 'appel' || n === 'chant' ? vol.voix : vol.eff;

  const alea = () => Math.random() * 2 - 1;
  function tampon(duree, fn, canaux = 1) {
    const n = Math.floor(duree * SR), b = ctx.createBuffer(canaux, n, SR);
    for (let c = 0; c < canaux; c++) fn(b.getChannelData(c), n, c);
    return b;
  }
  // filtre à deux pôles, coupure variable
  function svf() {
    let lo = 0, bd = 0;
    return (x, f, q) => {
      const k = 2 * Math.sin(Math.PI * Math.min(f, SR / 6.5) / SR);
      lo += k * bd;
      const hi = x - lo - q * bd;
      bd += k * hi;
      return [lo, bd, hi];
    };
  }
  const norm = (d, p = 0.9) => {
    let m = 0;
    for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
    if (m) for (let i = 0; i < d.length; i++) d[i] *= p / m;
  };
  const raccord = (d, s = 0.5) => {          // fin fondue dans le début : boucle sans clic
    const n = Math.floor(s * SR), L = d.length;
    for (let i = 0; i < n; i++) { const t = i / n; d[i] = d[i] * Math.sqrt(t) + d[L - n + i] * Math.sqrt(1 - t); }
    return L - n;
  };

  const RECETTES = {
    vent: () => tampon(14, (d, n, c) => {
      const f1 = svf(), f2 = svf(), p = c * 1.7;
      for (let i = 0; i < n; i++) {
        const t = i / SR, r = 0.5 + 0.28 * Math.sin(t * 0.9 + p) + 0.22 * Math.sin(t * 2.17 + 1 + p);
        const x = alea();
        d[i] = f1(x, 220 + 420 * r, 0.5)[0] * (0.35 + r) + f2(x, 620 + 520 * r, 0.05)[1] * 0.10 * r * r;
      }
      norm(d, 0.7); raccord(d, 1.5);
    }, 2),
    mer: () => tampon(16, (d, n, c) => {
      const f1 = svf(), f2 = svf();
      for (let i = 0; i < n; i++) {
        const t = i / SR + c * 0.6, v = Math.pow(0.5 + 0.5 * Math.sin(t * 0.785), 2.5), w = Math.pow(0.5 + 0.5 * Math.sin(t * 1.178 + 2), 3), x = alea();
        d[i] = f1(x, 130 + 260 * v, 0.7)[0] * (0.4 + v) * 1.3 + f2(x, 900 + 1700 * v, 0.9)[1] * (0.05 + 0.22 * v + 0.16 * w);
      }
      norm(d, 0.75); raccord(d, 1.5);
    }, 2),
    pluie: () => tampon(5, (d, n) => {
      const f = svf();
      let g = 0;
      for (let i = 0; i < n; i++) { if (Math.random() < 0.0016) g = Math.random(); g *= 0.985; const h = f(alea(), 2600, 0.8); d[i] = h[2] * 0.16 + g * alea() * 0.5; }
      norm(d, 0.5); raccord(d, 0.5);
    }, 2),
    bourdon: () => tampon(18, (d, n, c) => {      // nappe grave et dissonante
      const f = [36.7, 38.9, 55.1, 73.6, 77.9, 110.4], ph = f.map(() => Math.random() * 6.28), lp = svf();
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let s = 0;
        f.forEach((h, k) => { ph[k] += 6.2832 * h * (1 + 0.004 * Math.sin(t * (0.21 + k * 0.09) + c)) / SR; s += Math.sin(ph[k] + 0.9 * Math.sin(ph[k] * 0.5)) * (0.5 + 0.5 * Math.sin(t * (0.17 + k * 0.071) + k + c)) / (1 + k * 0.45); });
        d[i] = lp(s + alea() * 0.12, 300, 0.8)[0];
      }
      norm(d, 0.7); raccord(d, 2.5);
    }, 2),
    abime: () => tampon(12, (d, n, c) => {        // respiration immense, sous l'eau
      const a = svf(), b = svf();
      let p = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR, r = Math.pow(0.5 + 0.5 * Math.sin(t * 1.047 - 1.57), 1.6);
        p += 6.2832 * (27 + 9 * r) / SR;
        d[i] = a(alea(), 90 + 240 * r, 0.25)[0] * (0.2 + r) + Math.sin(p + 2 * Math.sin(p * 0.501 + c)) * 0.35 * (0.3 + r) + b(alea(), 420 + 300 * r, 0.12)[1] * 0.09 * r;
      }
      norm(d, 0.85); raccord(d, 1);
    }, 2),
    rouage: () => tampon(2, (d, n) => {           // mécanisme de la lampe
      for (let k = 0; k < 8; k++) {
        const o = Math.floor(k * 0.25 * SR), f = k % 2 ? 1850 : 2250;
        for (let i = 0; i < 4000 && o + i < n; i++) { const t = i / SR; d[o + i] += Math.exp(-t * 95) * (Math.sin(6.283 * f * t) * 0.5 + alea() * 0.5) + Math.exp(-t * 40) * Math.sin(6.283 * 190 * t) * 0.4; }
      }
      norm(d, 0.5);
    }),
    tic: () => tampon(0.09, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.exp(-t * 130) * (Math.sin(6.283 * 2600 * t) + alea() * 0.8) + Math.exp(-t * 70) * Math.sin(6.283 * 420 * t) * 0.6; } norm(d, 0.6); }),
    corne: () => tampon(4.2, (d, n) => {          // sirène à vapeur du Hesperus
      const f = svf();
      let p = 0, q = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR, e = Math.min(1, t / 0.35) * Math.min(1, (4.2 - t) / 1.1), h = 108 * (0.985 + 0.015 * Math.min(1, t * 2));
        p = (p + h / SR) % 1; q = (q + h * 1.503 / SR) % 1;
        d[i] = f((p * 2 - 1) * 0.6 + (q * 2 - 1) * 0.35 + alea() * 0.05, 520, 0.6)[0] * e;
      }
      norm(d, 0.9);
    }),
    grince: () => tampon(1.7, (d, n) => {
      const f1 = svf(), f2 = svf();
      let p = 0, h = 90, c = 90;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        if (i % 1700 === 0) c = 55 + Math.random() * 190 * (0.5 + t);
        h += (c - h) * 0.0008;
        p = (p + h / SR) % 1;
        const x = p < 0.06 ? 1 : -0.05;
        d[i] = (f1(x, 780 + 500 * t, 0.10)[1] + f2(x, 1900 + 600 * Math.sin(t * 5), 0.08)[1] * 0.6) * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (0.6 + 0.4 * Math.sin(t * 23));
      }
      norm(d, 0.6);
    }),
    claque: () => tampon(1.1, (d, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / SR; d[i] = f(alea(), 900 * Math.exp(-t * 16) + 90, 0.6)[0] * Math.exp(-t * 11) * 1.6 + Math.sin(6.283 * 62 * t) * Math.exp(-t * 14) + (t > 0.05 ? alea() * Math.exp(-(t - 0.05) * 60) * 0.3 : 0); } norm(d, 0.95); }),
    loquet: () => tampon(0.35, (d, n) => { for (const [o, f] of [[0, 1400], [0.11, 900]]) for (let i = Math.floor(o * SR); i < n; i++) { const t = i / SR - o; d[i] += Math.exp(-t * 75) * (Math.sin(6.283 * f * t) * 0.5 + alea() * 0.7); } norm(d, 0.5); }),
    papier: () => tampon(0.5, (d, n) => { const f = svf(); let g = 0; for (let i = 0; i < n; i++) { if (Math.random() < 0.004) g = Math.random(); g *= 0.996; d[i] = f(alea(), 3200, 0.7)[1] * (0.25 + g) * Math.sin(Math.PI * i / n); } norm(d, 0.35); }),
    objet: () => tampon(0.6, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.exp(-t * 14) * (Math.sin(6.283 * 1480 * t) * 0.5 + Math.sin(6.283 * 2217 * t) * 0.35 + Math.sin(6.283 * 3390 * t) * 0.2) + alea() * Math.exp(-t * 90) * 0.7; } norm(d, 0.4); }),
    allumette: () => tampon(1.3, (d, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / SR; d[i] = f(alea(), t < 0.22 ? 3800 : 1300, 0.8)[1] * (t < 0.22 ? 0.4 + t * 2 : Math.exp(-(t - 0.22) * 4.2)); } norm(d, 0.5); }),
    goutte: () => tampon(0.4, (d, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += 6.283 * (620 + 900 * t * 6 * Math.exp(-t * 9)) / SR; d[i] = Math.sin(p) * Math.exp(-t * 26); } norm(d, 0.5); }),
    vague: () => tampon(5, (d, n, c) => { const f = svf(), g = svf(); for (let i = 0; i < n; i++) { const t = i / SR, e = t < 1.5 ? Math.pow(t / 1.5, 2.4) : Math.exp(-(t - 1.5) * 0.95); d[i] = f(alea(), 90 + 700 * e, 0.6)[0] * e * 1.7 + g(alea(), 2600, 0.8)[1] * e * 0.45 * (t > 1.4 ? 1 : 0.25); } norm(d, 1); }, 2),
    tonnerre: () => tampon(6, (d, n, c) => { const f = svf(); let g = 0; for (let i = 0; i < n; i++) { const t = i / SR; if (Math.random() < 0.0002 * Math.exp(-t * 0.5)) g = 0.5 + Math.random(); g *= 0.99985; d[i] = f(alea(), 60 + 420 * Math.exp(-t * 1.5) + 200 * g, 0.7)[0] * (Math.exp(-t * 0.75) + g * 0.6) * Math.min(1, t * 9); } norm(d, 0.95); }, 2),
    coeur: () => tampon(0.95, (d, n) => { for (const [o, a] of [[0, 1], [0.24, 0.7]]) for (let i = Math.floor(o * SR); i < n; i++) { const t = i / SR - o; d[i] += a * Math.sin(6.283 * (52 - 16 * t) * t * 1.1) * Math.exp(-t * 17); } norm(d, 0.95); }),
    choc: () => tampon(3.2, (d, n, c) => {        // sursaut : grappe de cordes + impact
      const h = [311, 330, 349, 466, 494, 622, 659, 932, 988], p = h.map(() => Math.random()), f = svf();
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let s = 0;
        h.forEach((x, k) => { p[k] = (p[k] + x * (1 + 0.09 * t + 0.012 * Math.sin(t * 38 + k)) / SR) % 1; s += p[k] * 2 - 1; });
        d[i] = f(s / 5 + alea() * 0.35, 5200 * Math.exp(-t * 0.8) + 500, 0.6)[0] * Math.exp(-t * 1.5) * Math.min(1, t * 160) + Math.sin(6.283 * 41 * t) * Math.exp(-t * 3.2) * 1.1 + alea() * Math.exp(-t * 32) * 0.7;
      }
      norm(d, 1);
    }, 2),
    montee: () => tampon(3.4, (d, n, c) => {      // aspiration avant le choc
      const f = svf(); let p = 0;
      for (let i = 0; i < n; i++) { const t = i / n; p += 6.283 * (90 + 500 * t * t) / SR; d[i] = f(alea(), 300 + 3400 * t * t, 0.3)[1] * t * t * 0.8 + Math.sin(p + Math.sin(p * 1.013) * 2) * 0.22 * t * t; }
      norm(d, 0.8);
    }, 2),
    manivelle: () => tampon(0.5, (d, n) => { for (let k = 0; k < 4; k++) { const o = Math.floor(k * 0.12 * SR); for (let i = 0; i < 3500 && o + i < n; i++) { const t = i / SR; d[o + i] += Math.exp(-t * 80) * (Math.sin(6.283 * (720 + k * 30) * t) * 0.6 + alea() * 0.6); } } norm(d, 0.55); }),
    chant: () => tampon(7, (d, n, c) => {         // trois voix d'hommes très lointaines
      const V = [98, 146.8, 123.5], ph = V.map(() => Math.random()), F = V.map(() => [svf(), svf(), svf()]);
      for (let i = 0; i < n; i++) {
        const t = i / SR, e = Math.sin(Math.PI * i / n);
        let s = 0;
        V.forEach((h, k) => { const g = h * (1 - 0.05 * (t > 3.5 ? (t - 3.5) / 3.5 : 0)) * (1 + 0.007 * Math.sin(t * 31 + k * 2)); ph[k] = (ph[k] + g / SR) % 1; const x = ph[k] < 0.14 ? 1 : -0.16; s += F[k][0](x, 380, 0.16)[1] + F[k][1](x, 820, 0.14)[1] * 0.6 + F[k][2](x, 2500, 0.12)[1] * 0.13; });
        d[i] = s * e;
      }
      norm(d, 0.6);
    }, 2),
    // chuchotement « Jo-seph » : bruit modelé par les formants de la voix
    appel: () => tampon(1.7, (d, n) => {
      const B = [svf(), svf(), svf(), svf()];
      // temps, [f1,g1, f2,g2, f3,g3], souffle aigu (freq, gain)
      const P = [[0, 300, 0, 1500, 0, 2500, 0, 2500, 0], [0.05, 300, 0.1, 1500, 0.2, 2500, 0.4, 2600, 0.9], [0.26, 330, 0.3, 1300, 0.4, 2400, 0.3, 2600, 0.8], [0.34, 430, 1.3, 850, 1.2, 2400, 0.25, 2600, 0.05],
        [0.66, 410, 1.2, 800, 1.0, 2400, 0.2, 2600, 0.03], [0.72, 300, 0.2, 1600, 0.2, 2500, 0.2, 5400, 0.7], [0.86, 320, 0.2, 1700, 0.3, 2550, 0.3, 5600, 0.7], [0.92, 560, 1.4, 1780, 1.3, 2550, 0.8, 3600, 0.08],
        [1.22, 540, 1.0, 1700, 0.9, 2500, 0.5, 3600, 0.06], [1.30, 400, 0.1, 1200, 0.15, 2500, 0.15, 6200, 0.35], [1.56, 400, 0.02, 1200, 0.04, 2500, 0.05, 6400, 0.22], [1.70, 400, 0, 1200, 0, 2500, 0, 6400, 0]];
      let k = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        while (k < P.length - 2 && t > P[k + 1][0]) k++;
        const a = P[k], b = P[k + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), m = j => a[j] + (b[j] - a[j]) * u, x = alea();
        d[i] = B[0](x, m(1), 0.18)[1] * m(2) + B[1](x, m(3), 0.13)[1] * m(4) + B[2](x, m(5), 0.12)[1] * m(6) * 0.8 + B[3](x, m(7), 0.45)[1] * m(8) * 0.9;
      }
      norm(d, 0.95);
    }),
  };
  // pas selon le sol
  const SOLS = {
    pierre: [1500, 0.5, 70, 95], bois: [520, 0.35, 42, 120], metal: [2300, 0.16, 26, 330], herbe: [900, 0.9, 30, 0], terre: [1900, 0.8, 36, 60], mouille: [1300, 0.6, 24, 70],
  };
  for (const [nom, [fc, q, dec, gr]] of Object.entries(SOLS)) for (let v = 0; v < 3; v++) RECETTES['pas_' + nom + v] = () => tampon(0.36, (d, n) => {
    const f = svf(), g = svf(), k = 0.86 + v * 0.14;
    for (let i = 0; i < n; i++) {
      const t = i / SR, tal = Math.exp(-t * dec), poi = t > 0.085 ? Math.exp(-(t - 0.085) * dec * 1.4) * 0.55 : 0, e = tal + poi;
      d[i] = f(alea(), fc * k, q)[1] * e + (gr ? Math.sin(6.283 * gr * k * t) * Math.exp(-t * dec * 0.75) * 0.7 : 0);
      if (nom === 'terre' || nom === 'herbe') d[i] += g(alea(), 3600 * k, 0.8)[1] * (Math.random() < 0.3 ? 1 : 0) * Math.sin(Math.PI * Math.min(1, t / 0.24)) * 0.5;
      if (nom === 'mouille') d[i] += g(alea(), 700 + 2600 * t * 4, 0.25)[1] * Math.sin(Math.PI * Math.min(1, t / 0.3)) * 0.7;
    }
    norm(d, 0.7);
  });

  async function charger(progres) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    SR = ctx.sampleRate;
    maitre = ctx.createGain(); maitre.gain.value = volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.25;
    maitre.connect(comp); comp.connect(ctx.destination);
    sec = ctx.createGain(); sec.connect(maitre);
    reverb = ctx.createConvolver();
    reverb.buffer = tampon(2.4, (d, n) => { const f = svf(); for (let i = 0; i < n; i++) d[i] = f(alea(), 3800 * Math.exp(-i / n * 2.4) + 300, 0.9)[0] * Math.pow(1 - i / n, 2.6); }, 2);
    const rg = ctx.createGain(); rg.gain.value = 0.55; reverb.connect(rg); rg.connect(maitre);
    const noms = Object.keys(RECETTES);
    let t0 = performance.now();
    for (let i = 0; i < noms.length; i++) {
      T[noms[i]] = RECETTES[noms[i]]();
      if (performance.now() - t0 > 40) { progres && progres((i + 1) / noms.length); await new Promise(r => setTimeout(r)); t0 = performance.now(); }
    }
    pret = true;
    progres && progres(1);
  }

  // o : {v volume, p [x,y,z], r reverb 0..1, t vitesse, d retard, dist portée}
  function jouer(nom, o = {}) {
    if (!pret || !T[nom]) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = T[nom]; s.playbackRate.value = o.t || 1; g.gain.value = (o.v ?? 1) * famille(nom);
    s.connect(g);
    let fin = g;
    if (o.p) {
      const p = ctx.createPanner();
      p.panningModel = relief; p.distanceModel = 'inverse'; p.refDistance = o.dist || 2; p.rolloffFactor = o.roll || 1.1;
      p.positionX ? (p.positionX.value = o.p[0], p.positionY.value = o.p[1], p.positionZ.value = o.p[2]) : p.setPosition(...o.p);
      g.connect(p); fin = p;
    }
    fin.connect(sec);
    if (o.r) { const e = ctx.createGain(); e.gain.value = o.r; fin.connect(e); e.connect(reverb); }
    s.start(ctx.currentTime + (o.d || 0));
    return { arret(t = 0.2) { try { g.gain.setTargetAtTime(0, ctx.currentTime, t / 3); s.stop(ctx.currentTime + t * 2); } catch (e) { } } };
  }
  function boucle(nom, v, temps = 1.5, o = {}) {
    if (!pret) return;
    let b = boucles[nom];
    if (!b) {
      if (!v) return;
      const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 18000; s.buffer = T[nom]; s.loop = true; g.gain.value = 0;
      s.loopEnd = T[nom].duration - ({ vent: 1.5, mer: 1.5, pluie: 0.5, bourdon: 2.5, abime: 1 }[nom] || 0);
      s.connect(f); f.connect(g);
      if (o.r) { const e = ctx.createGain(); e.gain.value = o.r; g.connect(e); e.connect(reverb); }
      g.connect(sec); s.start();
      b = boucles[nom] = { s, g, f };
    }
    b.v = v; b.g.gain.setTargetAtTime(v * vol.amb, ctx.currentTime, temps / 3);
    if (o.t) b.s.playbackRate.setTargetAtTime(o.t, ctx.currentTime, temps / 3);
    if (o.coupe) b.f.frequency.setTargetAtTime(o.coupe, ctx.currentTime, temps / 3);
  }
  // note feutrée, pour l'ouverture
  function note(f, v = .16, d = 3.4) {
    if (!pret) return; const t = ctx.currentTime;
    [[1, 1], [2, .32], [3, .1], [4.02, .05]].forEach(([k, a], i) => { const s = ctx.createOscillator(), g = ctx.createGain(), e = ctx.createGain(); s.frequency.value = f * k; e.gain.value = .9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * vol.amb, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d / (1 + i * .55)); s.connect(g); g.connect(sec); g.connect(e); e.connect(reverb); s.start(t); s.stop(t + d + .1); });
  }
  function oreille(p, av) {
    if (!ctx) return;
    const l = ctx.listener;
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = av.x; l.forwardY.value = av.y; l.forwardZ.value = av.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(av.x, av.y, av.z, 0, 1, 0); }
  }
  return {
    charger, jouer, boucle, oreille, note,
    regler(o) { if (o.casque !== undefined) relief = o.casque ? 'HRTF' : 'equalpower'; for (const k in vol) if (o[k] !== undefined) vol[k] = o[k]; if (ctx) for (const k in boucles) boucles[k].g.gain.setTargetAtTime((boucles[k].v || 0) * vol.amb, ctx.currentTime, .05); },
    volume(v) { volume = v; if (maitre) maitre.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    etouffer(on, t = 0.4) { if (sec) sec.gain.setTargetAtTime(on ? 0.12 : 1, ctx.currentTime, t); },
    pause(on) { enPause = on; if (ctx) on ? ctx.suspend() : ctx.resume(); },
    reveiller() { if (ctx && !enPause && ctx.state !== 'running') ctx.resume(); }, get bloque() { return !!ctx && !enPause && ctx.state !== 'running'; },
    silence(t = 1) { for (const k in boucles) { boucles[k].v = 0; boucles[k].g.gain.setTargetAtTime(0, ctx.currentTime, t / 3); } },
    get pret() { return pret; }, get tampons() { return T; },
  };
})();
