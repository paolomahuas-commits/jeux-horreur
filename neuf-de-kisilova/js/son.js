// Tous les sons du jeu sont calculés ici : aucun fichier audio.
'use strict';
const Son = (() => {
  let ctx, maitre, reverb, sec, volume = 0.8, pret = false;
  const T = {};                 // tampons
  const boucles = {};           // ambiances en boucle
  let SR = 44100;
  // volumes par famille, réglés par le joueur
  const vol = { amb: 1, eff: 1, voix: 1, choc: 1 }; let relief = 'HRTF', enPause = false;
  const VOIX = { ouvrez: 1, moi: 1, cri: 1, cri_f: 1, compte: 1, souffle: 1 };
  const famille = n => n === 'choc' ? vol.eff * vol.choc : VOIX[n] ? vol.voix : vol.eff;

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

  const TAU = 6.2832, bosse = (t, a, b) => t < a || t > b ? 0 : Math.sin(Math.PI * (t - a) / (b - a));
  // voix chuchotée : bruit modelé par les formants. P : [temps, f1,g1, f2,g2, f3,g3, aigu f,g]
  function murmure(d, n, P) {
    const B = [svf(), svf(), svf(), svf()]; let k = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR; while (k < P.length - 2 && t > P[k + 1][0]) k++;
      const a = P[k], b = P[k + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), m = j => a[j] + (b[j] - a[j]) * u, x = alea();
      d[i] = B[0](x, m(1), .18)[1] * m(2) + B[1](x, m(3), .13)[1] * m(4) + B[2](x, m(5), .12)[1] * m(6) * .8 + B[3](x, m(7), .45)[1] * m(8) * .9;
    }
    norm(d, .95);
  }
  // cordes vocales : impulsions passées dans trois formants
  function gorge(d, n, h, F, e, souffle = .1) { const f = [svf(), svf(), svf()]; let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p = (p + h(t) / SR) % 1; const x = (p < .16 ? 1 : -.19) + alea() * souffle, q = F(t); d[i] = (f[0](x, q[0], .13)[1] + f[1](x, q[1], .11)[1] * .7 + f[2](x, q[2], .12)[1] * .25) * e(t); } }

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
    tic: () => tampon(0.09, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.exp(-t * 130) * (Math.sin(6.283 * 2600 * t) + alea() * 0.8) + Math.exp(-t * 70) * Math.sin(6.283 * 420 * t) * 0.6; } norm(d, 0.6); }),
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
    // ---------------------------------------------------------- la nuit au village
    grillons: () => tampon(8, (d, n, c) => {
      for (let g = 0; g < 9; g++) {
        const f = 3900 + g * 170 + Math.random() * 120, per = .42 + Math.random() * .55, o = Math.random(), amp = (.25 + Math.random()) * (c === g % 2 ? 1 : .35), tr = 28 + Math.random() * 10; let ph = 0;
        const per2 = 8 / Math.round(8 / per);
        for (let i = 0; i < n; i++) { const t = i / SR, u = ((t / per2 + o) % 1) * per2; ph += TAU * f / SR; if (u > .20) continue; const e = Math.sin(Math.PI * u / .20), b = Math.pow(.5 + .5 * Math.sin(TAU * tr * t), 3); d[i] += Math.sin(ph) * e * b * amp; }
      }
      norm(d, .5);
    }, 2),
    grenouilles: () => tampon(10, (d, n, c) => {
      const f = svf();
      for (let k = 0; k < 26; k++) { const o = Math.floor(Math.random() * (n - SR * .5)), h = 150 + Math.random() * 90, a = .3 + Math.random() * .7, L = .16 + Math.random() * .16; let p = 0; for (let i = 0; i < L * SR; i++) { const t = i / SR; p += TAU * h * (1 + t * .8) / SR; d[o + i] += Math.sin(p + 2.5 * Math.sin(p * .5)) * Math.pow(Math.abs(Math.sin(TAU * 21 * t)), 1.5) * Math.sin(Math.PI * t / L) * a; } }
      for (let i = 0; i < n; i++) d[i] = f(d[i], 1500, .8)[0]; norm(d, .5);
    }, 2),
    fleuve: () => tampon(9, (d, n, c) => { const a = svf(), b = svf(); for (let i = 0; i < n; i++) { const t = i / SR + c, x = alea(); d[i] = a(x, 260 + 90 * Math.sin(t * 1.4), .7)[0] * .8 + b(x, 900 + 500 * Math.sin(t * 2.1) * Math.sin(t * 3.7), .2)[1] * .10 * (1 + Math.sin(t * 2.8)); } norm(d, .5); raccord(d, 1); }, 2),
    feu: () => tampon(6, (d, n) => { const f = svf(); let g = 0, h = 0; for (let i = 0; i < n; i++) { if (Math.random() < .00035) g = .4 + Math.random(); g *= .9965; if (Math.random() < .00003) h = 1; h *= .9992; d[i] = f(alea(), 420, .8)[0] * .35 + g * alea() * .6 + h * alea() * .5; } norm(d, .55); raccord(d, .4); }),
    coup: () => tampon(.8, (d, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.sin(TAU * (96 - 60 * t) * t) * Math.exp(-t * 19) + Math.sin(TAU * 171 * t) * Math.exp(-t * 27) * .5 + f(alea(), 1300 * Math.exp(-t * 30) + 200, .5)[0] * Math.exp(-t * 34) * 1.4; } norm(d, 1); }),
    bris: () => tampon(1.6, (d, n) => { const f = svf(); let g = 0; for (let i = 0; i < n; i++) { const t = i / SR; if (Math.random() < .004 * Math.exp(-t * 4)) g = 1; g *= .994; d[i] = f(alea(), 2600 * Math.exp(-t * 7) + 160, .5)[0] * Math.exp(-t * 6) * 1.6 + alea() * g * .9 + Math.sin(TAU * 58 * t) * Math.exp(-t * 9); } norm(d, 1); }),
    craque: () => tampon(.9, (d, n) => { const f = svf(); let p = 0, h = 60; for (let i = 0; i < n; i++) { const t = i / n; if (i % 900 === 0) h = 40 + Math.random() * 160; p = (p + h / SR) % 1; d[i] = f(p < .05 ? 1 : -.04, 620 + 900 * t, .12)[1] * Math.sin(Math.PI * t) * (.5 + .5 * Math.sin(t * 40)); } norm(d, .7); }),
    gratte: () => tampon(1.5, (d, n) => { const f = svf(), g = svf(); for (let i = 0; i < n; i++) { const t = i / SR, u = (t % .5) / .5, e = u < .62 ? Math.pow(Math.sin(Math.PI * u / .62), .7) : 0, r = .5 + .5 * Math.sin(TAU * 58 * t + 5 * Math.sin(t * 13)); d[i] = (f(alea(), 1500 + 1700 * u, .25)[1] + g(alea(), 420, .3)[1] * .7) * e * (.25 + r * r); } norm(d, .7); }),
    cloche: () => tampon(6.5, (d, n) => { const L = [[.5, .8, .5], [1, 1, .7], [1.19, .75, .9], [1.5, .5, 1.1], [2, .75, 1.3], [2.52, .35, 1.9], [3.01, .3, 2.4], [4.1, .18, 3.4], [5.35, .10, 5]]; for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; for (const [k, a, z] of L) s += Math.sin(TAU * 311 * k * t) * a * Math.exp(-t * z * .62) * (1 + .1 * Math.sin(TAU * 3.1 * k * .3 * t)); d[i] = s + alea() * Math.exp(-t * 90) * .8; } norm(d, .95); }),
    coq: () => tampon(2.3, (d, n) => { const S = [[0, .22, 520, 720], [.30, .46, 640, 860], [.56, .92, 820, 1080], [.92, 2.05, 1080, 560]]; const f = svf(), g = svf(); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; let e = 0, h = 600; for (const [a, b, x, y] of S) if (t >= a && t < b) { const u = (t - a) / (b - a); e = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), .5); h = x + (y - x) * u; } p = (p + h * (1 + .012 * Math.sin(t * 160)) / SR) % 1; const s = (p < .25 ? 1 : -.33) + alea() * .12; d[i] = (f(s, 1250, .22)[1] + g(s, 2700, .2)[1] * .6) * e; } norm(d, .7); }),
    chien: () => tampon(1.7, (d, n) => { const f = svf(), g = svf(); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; let e = 0, h = 300; for (const a of [0, .42, 1.0]) if (t > a && t < a + .2) { const u = (t - a) / .2; e = Math.sin(Math.PI * u) * (a === 1 ? .7 : 1); h = 330 + 190 * Math.sin(Math.PI * u); } p = (p + h / SR) % 1; const s = (p < .3 ? 1 : -.42) + alea() * .5; d[i] = (f(s, 720, .3)[1] + g(s, 1500, .3)[1] * .6) * e; } norm(d, .7); }),
    mais0: () => feuilles(.55, 2900), mais1: () => feuilles(.7, 3400), mais2: () => feuilles(.45, 2500),
    grains: () => tampon(.9, (d, n) => { for (let k = 0; k < 90; k++) { const o = Math.floor(Math.pow(Math.random(), 1.6) * .75 * SR), f = 2600 + Math.random() * 3600, a = Math.random() * Math.exp(-o / SR * 2); for (let i = 0; i < 700 && o + i < n; i++) { const t = i / SR; d[o + i] += Math.sin(TAU * f * t) * Math.exp(-t * 260) * a; } } norm(d, .5); }),
    pelle: () => tampon(1.1, (d, n) => { const f = svf(), g = svf(); for (let i = 0; i < n; i++) { const t = i / SR; d[i] = f(alea(), 2300, .5)[1] * bosse(t, 0, .24) * .8 + g(alea(), 700, .7)[0] * bosse(t, .5, .8) * 1.4 + (t > .5 ? Math.sin(TAU * 74 * (t - .5)) * Math.exp(-(t - .5) * 22) * .6 : 0); } norm(d, .7); }),
    enclume: () => tampon(1.6, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; for (const [f, a, z] of [[1180, 1, 5], [2790, .8, 7], [4460, .5, 10], [6120, .3, 14]]) s += Math.sin(TAU * f * t) * a * Math.exp(-t * z); d[i] = s * .6 + alea() * Math.exp(-t * 120) * .8 + Math.sin(TAU * 130 * t) * Math.exp(-t * 40) * .5; } norm(d, .7); }),
    drap: () => tampon(.8, (d, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / n; d[i] = f(alea(), 700 + 2400 * Math.sin(Math.PI * t), .7)[1] * Math.sin(Math.PI * t) * (.6 + .4 * Math.sin(t * 31)); } norm(d, .5); }),
    pieu: () => tampon(1.2, (d, n) => { const f = svf(), g = svf(); for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.sin(TAU * (70 - 25 * t) * t) * Math.exp(-t * 13) * 1.2 + f(alea(), 420 * Math.exp(-t * 6) + 90, .6)[0] * Math.exp(-t * 9) + g(alea(), 1200 + 900 * t, .3)[1] * bosse(t, .06, .5) * .35; } norm(d, 1); }),
    souffle: () => tampon(5.6, (d, n) => {         // la respiration du mort : râle à l'inspiration, long soupir mouillé
      const f = svf(), g = svf(), h = svf(); let p = 0;
      for (let i = 0; i < n; i++) { const t = (i / SR) % 2.8, a = bosse(t, .1, 1.05), b = bosse(t, 1.25, 2.7); p = (p + (46 + 14 * Math.sin(t * 9)) / SR) % 1; const x = alea(), r = p < .12 ? 1 : -.13; d[i] = f(x, 900 + 500 * a, .35)[1] * a * .7 + g(x, 520, .3)[1] * b * .8 + h(r, 640, .16)[1] * (a * .5 + b * .28) * (.6 + .4 * Math.sin(i * .0019)); }
      norm(d, .8);
    }),
    haleter: () => tampon(1.5, (d, n) => { const f = svf(), g = svf(); for (let i = 0; i < n; i++) { const t = i / SR, u = t % .75, a = bosse(u, 0, .32), b = bosse(u, .36, .74); d[i] = f(alea(), 1500, .4)[1] * a * .6 + g(alea(), 800, .4)[1] * b; } norm(d, .5); }),
    ouvrez: () => tampon(1.9, (d, n) => murmure(d, n, [[0, 300, 0, 780, 0, 2300, 0, 2600, 0], [.10, 310, 1.2, 800, 1.1, 2300, .2, 2600, .02], [.42, 310, 1.1, 820, 1.0, 2300, .2, 2600, .02], [.50, 260, .3, 1200, .3, 2300, .3, 4200, .35], [.62, 270, .3, 1300, .3, 2300, .3, 4300, .3], [.70, 430, .7, 1150, .9, 2200, .5, 2600, .25], [.80, 420, .7, 1300, .9, 2300, .5, 2600, .2], [.92, 400, 1.3, 2050, 1.3, 2650, .9, 3600, .06], [1.42, 390, 1.1, 2080, 1.1, 2650, .8, 3600, .05], [1.80, 380, 0, 2000, 0, 2600, 0, 3600, 0], [1.9, 380, 0, 2000, 0, 2600, 0, 3600, 0]])),
    moi: () => tampon(1.3, (d, n) => murmure(d, n, [[0, 260, 0, 900, 0, 2200, 0, 2600, 0], [.10, 260, .9, 900, .3, 2200, .1, 2600, 0], [.28, 260, .8, 820, .4, 2200, .1, 2600, 0], [.36, 320, 1.2, 700, 1.1, 2300, .2, 2600, .02], [.52, 720, 1.4, 1200, 1.3, 2450, .5, 3300, .05], [.95, 700, 1.0, 1220, 1.0, 2450, .4, 3300, .04], [1.25, 650, 0, 1200, 0, 2400, 0, 3300, 0], [1.3, 650, 0, 1200, 0, 2400, 0, 3300, 0]])),
    compte: () => tampon(3.2, (d, n) => { const P = [[0, 300, 0, 900, 0, 2300, 0, 3000, 0]]; let t = .05; const V = [[640, 1150], [400, 1900], [330, 760], [520, 1700], [300, 2200], [470, 1000], [420, 1950], [610, 1300]]; for (const [a, b] of V) { P.push([t + .06, a, 1.1, b, 1.0, 2500, .4, 3400, .25], [t + .20, a, .9, b, .9, 2500, .3, 3400, .04], [t + .27, a, .05, b, .05, 2400, .05, 5000, .3], [t + .33, a, 0, b, 0, 2400, 0, 5000, 0]); t += .385; } P.push([3.2, 300, 0, 900, 0, 2300, 0, 3000, 0]); murmure(d, n, P); }),
    cri: () => tampon(2.6, (d, n) => { gorge(d, n, t => (190 + 210 * Math.min(1, t * 5) - 150 * Math.max(0, t - 1.1)) * (1 + .03 * Math.sin(t * 47) + .02 * Math.sin(t * 91)), t => [760 - 160 * Math.max(0, t - 1), 1250, 2600], t => Math.min(1, t * 14) * (t < 1.7 ? 1 : Math.exp(-(t - 1.7) * 9)), .5); const l = svf(); for (let i = 0; i < n; i++) d[i] = l(d[i], 2600, .7)[0]; norm(d, .9); }),
    cri_f: () => tampon(2.0, (d, n) => { gorge(d, n, t => (420 + 330 * Math.min(1, t * 6) - 160 * Math.max(0, t - .7)) * (1 + .03 * Math.sin(t * 53)), () => [880, 1500, 2900], t => Math.min(1, t * 16) * (t < 1.15 ? 1 : Math.exp(-(t - 1.15) * 16)), .45); norm(d, .9); }),
    toux: () => tampon(1.2, (d, n) => { const f = svf(), g = svf(); for (let i = 0; i < n; i++) { const t = i / SR; let e = 0; for (const a of [0, .34, .62]) if (t > a) e += Math.exp(-(t - a) * 15) * Math.min(1, (t - a) * 160); d[i] = (f(alea(), 620, .35)[1] + g(alea(), 1700, .4)[1] * .5) * e; } norm(d, .6); }),
    gusle: () => tampon(16, (d, n, c) => {          // une vièle à une corde, qui tourne autour de trois notes
      const N = [[0, 220], [2.4, 233.1], [3.4, 220], [5.2, 261.6], [6.6, 233.1], [7.6, 220], [9.6, 196], [11.4, 207.7], [12.6, 220]], f = svf(), g = svf(), h = svf(), b = svf(); let p = 0, q = 0, k = 0, fr = 220;
      for (let i = 0; i < n; i++) { const t = i / SR; while (k < N.length - 1 && t > N[k + 1][0]) k++; fr += (N[k][1] - fr) * .00022; const vib = 1 + .009 * Math.sin(t * 31 + c) * Math.min(1, (t - N[k][0]) * 1.4); p = (p + fr * vib / SR) % 1; q = (q + 110 * (1 + .002 * Math.sin(t * 5)) / SR) % 1; const ar = .72 + .28 * Math.sin(t * 2.1 + .6 * Math.sin(t * .9)), s = (p * 2 - 1) * ar + alea() * .10 * ar, e = Math.min(1, t / 1.2) * Math.min(1, (16 - t) / 2.4); d[i] = (f(s, 620, .30)[1] + g(s, 1180, .24)[1] * .6 + h(s, 2500, .3)[1] * .16 + b(q * 2 - 1, 330, .6)[0] * .22) * e; }
      norm(d, .7);
    }, 2),
  };
  function feuilles(D, fc) { return tampon(D, (d, n) => { const f = svf(); let g = 0; for (let i = 0; i < n; i++) { if (Math.random() < .010) g = Math.random(); g *= .9975; const t = i / n; d[i] = f(alea(), fc + 900 * Math.sin(t * 9), .5)[1] * (.15 + g) * Math.sin(Math.PI * t); } norm(d, .5); }); }
  // pas selon le sol
  const SOLS = {
    pierre: [1500, 0.5, 70, 95], bois: [520, 0.35, 42, 120], herbe: [900, 0.9, 30, 0], terre: [1900, 0.8, 36, 60], nu: [420, 0.55, 30, 74],
  };
  for (const [nom, [fc, q, dec, gr]] of Object.entries(SOLS)) for (let v = 0; v < 3; v++) RECETTES['pas_' + nom + v] = () => tampon(0.36, (d, n) => {
    const f = svf(), g = svf(), k = 0.86 + v * 0.14;
    for (let i = 0; i < n; i++) {
      const t = i / SR, tal = Math.exp(-t * dec), poi = t > 0.085 ? Math.exp(-(t - 0.085) * dec * 1.4) * 0.55 : 0, e = tal + poi;
      d[i] = f(alea(), fc * k, q)[1] * e + (gr ? Math.sin(6.283 * gr * k * t) * Math.exp(-t * dec * 0.75) * 0.7 : 0);
      if (nom === 'terre' || nom === 'herbe') d[i] += g(alea(), 3600 * k, 0.8)[1] * (Math.random() < 0.3 ? 1 : 0) * Math.sin(Math.PI * Math.min(1, t / 0.24)) * 0.5;
      if (nom === 'nu') d[i] += g(alea(), 500 + 2100 * t * 4, 0.3)[1] * Math.sin(Math.PI * Math.min(1, t / 0.22)) * 0.42;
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
      s.loopEnd = T[nom].duration - ({ vent: 1.5, bourdon: 2.5, fleuve: 1, feu: .4 }[nom] || 0);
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
  // boucle placée dans l'espace : la respiration, un feu, un grattement. p : place ; v : force
  const places = {};
  function suivre(id, nom, p, v, temps = .3, o = {}) {
    if (!pret) return; let b = places[id];
    if (!b) { if (!v) return; const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), q = ctx.createPanner(); f.type = 'lowpass'; f.frequency.value = 18000; s.buffer = T[nom]; s.loop = true; s.loopEnd = T[nom].duration - (nom === 'feu' ? .4 : 0); g.gain.value = 0; q.distanceModel = 'inverse'; q.refDistance = o.dist || 1.6; q.rolloffFactor = o.roll || 1.3; s.connect(f); f.connect(g); g.connect(q); q.connect(sec); if (o.r) { const e = ctx.createGain(); e.gain.value = o.r; q.connect(e); e.connect(reverb); } s.start(0, Math.random() * T[nom].duration); b = places[id] = { s, g, f, q, nom }; }
    b.q.panningModel = relief; if (p) b.q.positionX ? (b.q.positionX.value = p[0], b.q.positionY.value = p[1], b.q.positionZ.value = p[2]) : b.q.setPosition(...p);
    b.v = v; b.g.gain.setTargetAtTime(v * famille(nom), ctx.currentTime, temps / 3); if (o.t) b.s.playbackRate.setTargetAtTime(o.t, ctx.currentTime, .1); if (o.coupe) b.f.frequency.setTargetAtTime(o.coupe, ctx.currentTime, .15);
  }
  return {
    charger, jouer, boucle, suivre, oreille, note,
    regler(o) { if (o.casque !== undefined) relief = o.casque ? 'HRTF' : 'equalpower'; for (const k in vol) if (o[k] !== undefined) vol[k] = o[k]; if (ctx) { for (const k in boucles) boucles[k].g.gain.setTargetAtTime((boucles[k].v || 0) * vol.amb, ctx.currentTime, .05); for (const k in places) places[k].g.gain.setTargetAtTime((places[k].v || 0) * famille(places[k].nom), ctx.currentTime, .05); } },
    volume(v) { volume = v; if (maitre) maitre.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    etouffer(on, t = 0.4) { if (sec) sec.gain.setTargetAtTime(on ? 0.12 : 1, ctx.currentTime, t); },
    pause(on) { enPause = on; if (ctx) on ? ctx.suspend() : ctx.resume(); },
    reveiller() { if (ctx && !enPause && ctx.state !== 'running') ctx.resume(); }, get bloque() { return !!ctx && !enPause && ctx.state !== 'running'; },
    silence(t = 1) { for (const L of [boucles, places]) for (const k in L) { L[k].v = 0; L[k].g.gain.setTargetAtTime(0, ctx.currentTime, t / 3); } },
    get pret() { return pret; }, get tampons() { return T; },
  };
})();
