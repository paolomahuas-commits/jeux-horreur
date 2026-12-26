'use strict';
const $ = s => document.querySelector(s), borne = x => Math.max(0, Math.min(1, x));

// ------------------------------------------------ il avance quand on défile, il s'arrête quand on s'arrête
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const N = 12, entree = $('#entree'), toile = $('.scene canvas'), x = toile.getContext('2d', { alpha: false }), titre = $('.titre'), mot = $('.scene blockquote'), im = [];
  let demande = 0;
  const redessiner = () => { if (!demande) demande = requestAnimationFrame(dessiner); };
  for (let i = 0; i < N; i++) { im[i] = new Image(); im[i].onload = redessiner; im[i].src = `accueil/img/approche${String(i).padStart(2, '0')}.jpg`; }
  const bonne = i => im[i] && im[i].complete && im[i].naturalWidth;
  function poser(i, zoom, a) {
    const L = toile.width, H = toile.height, e = Math.max(L / 1440, H / 810) * zoom, l = 1440 * e, h = 810 * e;
    x.globalAlpha = a; x.drawImage(im[i], Math.min(0, Math.max(L - l, L / 2 - l * .518)), Math.min(0, Math.max(H - h, H * .5 - h * .47)), l, h);
  }
  function montrer(e, a) { e.style.opacity = a; e.style.visibility = a < .02 ? 'hidden' : 'visible'; }
  function dessiner() {
    demande = 0;
    const r = entree.getBoundingClientRect(), k = borne(-r.top / (r.height - innerHeight)), d = Math.min(devicePixelRatio || 1, 1.5), L = Math.round(toile.clientWidth * d), H = Math.round(toile.clientHeight * d);
    if (toile.width !== L || toile.height !== H) { toile.width = L; toile.height = H; }
    const p = k * (N - 1), i = Math.floor(p), zoom = 1 + .75 * k * k;
    if (bonne(i)) { poser(i, zoom, 1); if (i + 1 < N && bonne(i + 1) && p > i) poser(i + 1, zoom, p - i); }
    else if (bonne(0)) poser(0, zoom, 1);
    montrer(titre, 1 - borne((k - .12) / .2)); montrer(mot, borne((k - .42) / .16));
  }
  addEventListener('scroll', redessiner, { passive: true }); addEventListener('resize', redessiner); redessiner();
  titre.addEventListener('focusin', () => { if (titre.style.visibility !== 'hidden' && +titre.style.opacity < .9) scrollTo(0, 0); });
})();

// ------------------------------------------------ le compte
(() => {
  // mot, nom, instant dans compte.wav, durée (outils/accueil14/compte.py)
  const V = [['Un', 'Basile', .15, .472], ['Deux', 'Fulgence', .94, .441], ['Trois', 'Casimir', 1.7, .512], ['Quatre', 'Théophile', 2.53, .482], ['Cinq', 'Désiré', 3.34, .686], ['Six', 'Ambroise', 4.34, .937], ['Sept', 'Zéphir', 5.6, .54], ['Huit', 'Placide', 6.46, .636], ['Neuf', 'Achille', 7.42, .615], ['Dix', 'Gaspard', 8.35, .721], ['Onze', 'Léonce', 9.39, .883], ['Douze', 'Émilien', 10.59, .648], ['Treize', 'Vous', 11.56, .742], ['Quatorze', 'Personne n’a de nom pour lui', 14.2, .967]];
  const ol = $('#voix'), visage = $('#visage'), cadre = $('.portrait'), bouton = $('#ecouter'), titre = $('#t-compte'), apres = $('#apres'), son = new Audio(), li = [], pre = [];
  let fin = 0, tout = false, dernier = -1, tour = 0;
  V.forEach(([m, n], i) => {
    const e = document.createElement('li'), b = document.createElement('button'), g = document.createElement('b'), s = document.createElement('span');
    b.type = 'button'; g.textContent = m; s.textContent = n; b.append(g, s); e.append(b); ol.append(e); li.push(e);
    b.onclick = () => lancer(V[i][2] - .04, V[i][2] + V[i][3] + .12, false);
    if (i === 13) { e.className = 'lui'; e.hidden = true; }
  });
  const nom = i => `accueil/img/v${String(i + 1).padStart(2, '0')}.jpg`;
  function voir(i) {
    if (i === dernier) return; dernier = i;
    li.forEach((e, j) => e.classList.toggle('dit', j === i));
    if (i >= 0) { visage.src = nom(i); cadre.classList.remove('noir'); }
    if (i === 13 && li[13].hidden) { li[13].hidden = false; titre.textContent = 'Ils étaient treize'; apres.textContent = 'La porte est barrée de l’intérieur. Personne n’est entré.'; }
  }
  function suivre() {
    const t = son.currentTime; let i = -1;
    V.forEach((v, j) => { if (t >= v[2] - .06) i = j; });
    if (i === 12 && tout && t > V[12][2] + V[12][3] + .35) { cadre.classList.add('noir'); li[12].classList.remove('dit'); } else voir(i);
    if (t >= fin || son.ended) return arreter();
    tour = requestAnimationFrame(suivre);
  }
  function arreter() { cancelAnimationFrame(tour); son.pause(); tout = false; li.forEach(e => e.classList.remove('dit')); cadre.classList.remove('noir'); dernier = -1; bouton.textContent = li[13].hidden ? 'Écouter le compte' : 'Réécouter le compte'; }
  async function lancer(de, a, complet) {
    arreter(); if (!pre.length) V.forEach((v, i) => { const m = new Image(); m.src = nom(i); pre.push(m); });
    try {
      if (son.readyState < 1) await fetch('accueil/compte.wav').then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(f => new Promise((ok, non) => { son.onloadedmetadata = ok; son.onerror = non; son.src = URL.createObjectURL(f); }));   // chargé en entier : on peut aller partout dedans
      son.currentTime = de; await son.play(); fin = a; tout = complet; if (complet) bouton.textContent = 'Arrêter'; suivre();
    } catch (e) { if (e && e.name === 'AbortError') return; apres.textContent = 'Le son n’a pas pu être lu. Rechargez la page pour réessayer.'; }
  }
  bouton.onclick = () => tout ? arreter() : lancer(0, 15.3, true);
})();
