// Réglages : la liste, l'enregistrement et le menu. Pour ajouter un réglage, une ligne dans ONGLETS suffit, puis « Reglages.v.nom » dans le jeu.
'use strict';
const Reglages = (() => {
  const CLE = 'quatorzieme-1reglages', calme = matchMedia('(prefers-reduced-motion:reduce)').matches, $ = id => document.getElementById(id);
  const OUI = [[true, 'Oui'], [false, 'Non']];
  const barre = (k, n, d, min, max, pas, o = {}) => ({ t: 'barre', k, n, d, min, max, pas, u: ' %', ...o });
  const choix = (k, n, d, L, o = {}) => ({ t: 'choix', k, n, d, L, ...o });
  const touche = (k, n, d) => ({ t: 'touche', k, n, d }), bouton = (k, n, d) => ({ t: 'bouton', k, n, d });
  // les qualités d'image règlent plusieurs lignes d'un coup
  const QUALITES = {
    auto: { net: 'auto', ombres: 'normales', herbe: 'dense', lisse: true }, legere: { net: '0.5', ombres: 'sans', herbe: 'rare', lisse: false },
    normale: { net: '0.75', ombres: 'normales', herbe: 'moyenne', lisse: true }, belle: { net: '1', ombres: 'fines', herbe: 'dense', lisse: true },
  };
  const ONGLETS = [
    { id: 'jeu', n: 'Jeu', L: [
      choix('difficulte', 'Difficulté', 1, [[0, 'Tranquille'], [1, 'Normale'], [2, 'Tendue']], { aide: 'Règle la vitesse de celui qui vous suit, sa vue, son ouïe et votre endurance.' }),
      choix('objectif', 'Objectif à l’écran', 'toujours', [['toujours', 'Toujours'], ['bref', 'Quelques secondes'], ['jamais', 'Jamais']], { aide: 'Il reste toujours écrit dans le menu Pause.' }),
      choix('aides', 'Conseils pendant le jeu', true, OUI),
      choix('point', 'Point au centre', true, OUI),
      choix('main', 'Main qui tient la lampe', 'droite', [['droite', 'Droite'], ['gauche', 'Gauche']]),
      barre('feu', 'Lumière de la lampe', 100, 60, 160, 10),
    ] },
    { id: 'image', n: 'Image', L: [
      choix('qualite', 'Qualité', 'auto', [['auto', 'Automatique'], ['legere', 'Légère'], ['normale', 'Normale'], ['belle', 'Belle']], { aide: 'Automatique s’adapte à votre ordinateur.' }),
      barre('lum', 'Luminosité', 100, 60, 220, 5),
      barre('fov', 'Champ de vision', 68, 50, 85, 1, { u: '°' }),
      barre('sat', 'Couleurs', 100, 0, 140, 5, { aide: 'À zéro, le jeu passe en noir et blanc.' }),
      barre('halo', 'Halo des lumières', 100, 0, 180, 10),
      barre('grain', 'Grain de l’image', 100, 0, 200, 10),
      choix('net', 'Netteté', 'auto', [['auto', 'Automatique'], ['0.5', 'Basse'], ['0.75', 'Moyenne'], ['1', 'Haute']]),
      choix('ombres', 'Ombres', 'normales', [['sans', 'Aucune'], ['normales', 'Normales'], ['fines', 'Fines']]),
      choix('herbe', 'Poussière dans l’air', 'dense', [['rare', 'Rare'], ['moyenne', 'Moyenne'], ['dense', 'Dense']]),
      choix('lisse', 'Bords lissés', true, OUI),
      choix('ips', 'Images par seconde', 0, [[0, 'Celles de l’écran'], [60, '60 au plus'], [30, '30 au plus']]),
      { t: 'action', id: 'r-plein', n: 'Plein écran' },
    ] },
    { id: 'son', n: 'Son', L: [
      barre('son', 'Volume général', 80, 0, 100, 5),
      barre('vamb', 'Rumeur de la mine, eau et vent', 100, 0, 150, 5),
      barre('veff', 'Bruits', 100, 0, 150, 5),
      choix('parle', 'Voix des personnages', true, OUI, { aide: 'Sur Non, il ne reste que les textes.' }),
      barre('vvoix', 'Volume des voix', 100, 0, 150, 5),
      choix('ecoute', 'J’écoute avec', 'casque', [['casque', 'Un casque'], ['enceintes', 'Des haut-parleurs']], { aide: 'Avec un casque, on entend d’où il vient.' }),
      { t: 'action', id: 'r-test', n: 'Essayer le son' },
    ] },
    { id: 'clavier', n: 'Clavier et souris', L: [
      barre('souris', 'Vitesse du regard', 100, 20, 220, 5),
      choix('sinv', 'Inverser haut et bas', false, OUI),
      choix('course', 'Courir', 'maintenir', [['maintenir', 'Touche maintenue'], ['basculer', 'Un appui, puis un autre']], { aide: 'Vaut aussi pour la manette.' }),
      choix('acc', 'S’accroupir', 'basculer', [['maintenir', 'Touche maintenue'], ['basculer', 'Un appui, puis un autre']], { aide: 'Vaut aussi pour la manette.' }),
      touche('avancer', 'Avancer', 'KeyW'), touche('reculer', 'Reculer', 'KeyS'), touche('gauche', 'Aller à gauche', 'KeyA'), touche('droite', 'Aller à droite', 'KeyD'),
      touche('courir', 'Courir', 'ShiftLeft'), touche('agir', 'Agir', 'KeyE'), touche('accroupi', 'S’accroupir', 'KeyC'), touche('lanterne', 'Lampe', 'KeyF'), touche('pierre', 'Jeter une pierre', 'KeyG'), touche('pause', 'Pause', 'KeyP'),
    ] },
    { id: 'manette', n: 'Manette', L: [
      { t: 'manette' },
      barre('mvit', 'Vitesse du regard', 100, 30, 220, 5),
      barre('mvert', 'Vitesse haut et bas', 75, 30, 130, 5),
      choix('minv', 'Inverser haut et bas', false, OUI),
      choix('msticks', 'Marcher avec le stick', 'gauche', [['gauche', 'Gauche'], ['droite', 'Droit']]),
      barre('mzone', 'Zone morte des sticks', 15, 5, 40, 1, { aide: 'Montez-la si l’image bouge toute seule.' }),
      barre('mvib', 'Vibrations', 100, 0, 100, 10),
      choix('symb', 'Noms des boutons', 'auto', [['auto', 'Automatiques'], ['xbox', 'Xbox'], ['ps', 'PlayStation'], ['nintendo', 'Nintendo']]),
      bouton('b_agir', 'Agir', 0), bouton('b_accroupi', 'S’accroupir, refermer', 1), bouton('b_lanterne', 'Lampe', 2), bouton('b_pierre', 'Jeter une pierre', 3), bouton('b_courir', 'Courir', 6), bouton('b_pause', 'Pause', 9),
    ] },
    { id: 'confort', n: 'Confort', L: [
      choix('sursauts', 'Sursauts', 'forts', [['forts', 'Forts'], ['doux', 'Adoucis'], ['sans', 'Aucun']], { aide: 'Sur Aucun, plus de visage ni de cri soudain. L’histoire ne change pas.' }),
      choix('sang', 'Mains noires sur les parois', true, OUI),
      barre('tete', 'Balancement de la marche', calme ? 0 : 100, 0, 100, 10),
      barre('secousses', 'Secousses de l’image', calme ? 0 : 100, 0, 100, 10),
      choix('taille', 'Taille des textes', 1, [[1, 'Normale'], [1.25, 'Grande'], [1.5, 'Très grande']]),
      choix('fond', 'Fond sombre sous les textes', false, OUI),
      choix('duree', 'Durée des textes', 1, [[1, 'Normale'], [1.35, 'Plus longue']]),
      choix('police', 'Lettres et carnets', 'main', [['main', 'Écriture à la main'], ['lisible', 'Police facile à lire']]),
    ] },
  ];
  const TOUT = ONGLETS.flatMap(o => o.L).filter(o => o.k), PAR = Object.fromEntries(TOUT.map(o => [o.k, o]));

  // ------------------------------------------------ valeurs
  const v = {}, suivis = [];
  function valide(o, x) {
    if (o.t === 'barre') return typeof x === 'number' && isFinite(x) ? Math.max(o.min, Math.min(o.max, x)) : o.d;
    if (o.t === 'choix') return o.L.some(q => q[0] === x) ? x : o.d;
    if (o.t === 'touche') return typeof x === 'string' && x ? x : o.d;
    return Number.isInteger(x) && x >= 0 && x < 32 ? x : o.d;
  }
  (() => {
    let s = {}; try { s = JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { }
    if (typeof s.tete === 'boolean') s.tete = s.tete ? 100 : 0;       // ancienne case à cocher
    for (const o of TOUT) v[o.k] = o.k in s ? valide(o, s[o.k]) : o.d;
  })();
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(v)); } catch (e) { } };
  const texte = o => o.t === 'barre' ? v[o.k] + o.u : o.t === 'touche' ? nomTouche(v[o.k]) : o.t === 'bouton' ? Manette.nom(v[o.k]) : o.k === 'qualite' && !qualiteNette() ? 'Personnalisée' : o.L.find(q => q[0] === v[o.k])[1];
  const qualiteNette = () => Object.entries(QUALITES[v.qualite]).every(([k, x]) => v[k] === x);
  function mettre(k, x) {
    const o = PAR[k]; x = valide(o, x); if (v[k] === x && k !== 'qualite') return; v[k] = x;
    if (k === 'qualite') for (const q in QUALITES[x]) mettre(q, QUALITES[x][q]);
    else for (const q in QUALITES) if (k in QUALITES[q] && Object.entries(QUALITES[q]).every(([a, b]) => v[a] === b)) v.qualite = q;
    garder(); if (k === 'symb') Manette.regler({ symboles: x }); montrer(k); montrer('qualite'); if (k === 'symb') TOUT.forEach(q => q.t === 'bouton' && montrer(q.k)); suivis.forEach(f => f(k));
  }

  // ------------------------------------------------ noms des touches
  const FIXES = { ShiftLeft: 'Maj gauche', ShiftRight: 'Maj droite', ControlLeft: 'Ctrl gauche', ControlRight: 'Ctrl droite', AltLeft: 'Alt', AltRight: 'Alt Gr', Space: 'Espace', Enter: 'Entrée', NumpadEnter: 'Entrée du pavé', Tab: 'Tab', CapsLock: 'Verr. Maj', Backspace: 'Retour arrière', Delete: 'Suppr', Insert: 'Inser', Home: 'Début', End: 'Fin', PageUp: 'Page haut', PageDown: 'Page bas', ArrowUp: 'Flèche haut', ArrowDown: 'Flèche bas', ArrowLeft: 'Flèche gauche', ArrowRight: 'Flèche droite' };
  const LETTRES = { KeyQ: 'A', KeyA: 'Q', KeyW: 'Z', KeyZ: 'W', Semicolon: 'M', KeyM: ',' };   // clavier français par défaut, corrigé dès que l'on tape
  function apprendre(e) { if (e.key && e.key.length === 1 && e.key !== ' ' && /^(Key|Semicolon|Comma|Quote|Bracket|Digit|Slash|Period|Minus|Equal|Intl|Back)/.test(e.code)) { const n = e.key.toUpperCase(); if (LETTRES[e.code] !== n && !e.altKey && !e.ctrlKey && !(e.shiftKey && !/^Key/.test(e.code))) { LETTRES[e.code] = n; TOUT.forEach(o => o.t === 'touche' && montrer(o.k)); } } }
  const nomTouche = c => FIXES[c] || LETTRES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Pavé ');

  // ------------------------------------------------ menu
  let onglet = 'jeu', ecoute = null; const el = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x) e.textContent = x; return e; };
  function ligne(o) {
    if (o.t === 'manette') { const d = el('div', 'etat'); d.innerHTML = '<p id="etat-manette"></p><div aria-hidden="true"><span class="cadran" id="cad-g"><b></b><i></i></span><span class="cadran" id="cad-d"><b></b><i></i></span></div>'; return d; }
    const l = el(o.t === 'barre' ? 'label' : 'div', 'ligne'), n = el('span', 'nom', o.n); if (o.aide) n.append(el('small', '', o.aide)); l.append(n);
    if (o.t === 'barre') {
      const i = el('input'), s = el('output'); Object.assign(i, { type: 'range', id: 'r-' + o.k, min: o.min, max: o.max, step: o.pas }); l.htmlFor = i.id; s.htmlFor = i.id; i.addEventListener('input', () => mettre(o.k, +i.value)); const g = el('span', 'glisse'); g.append(i, s); l.append(g);
    } else {
      const b = el('button', o.t); b.type = 'button'; b.id = o.id || 'r-' + o.k;
      if (o.t === 'choix') { b.append(el('i', '', '‹'), el('span'), el('i', '', '›')); b.addEventListener('click', e => tourner(o, e.detail && e.clientX < b.getBoundingClientRect().left + 40 ? -1 : 1)); }
      else if (o.t === 'action') { l.className = 'ligne seule'; l.replaceChildren(b); b.textContent = o.n; }
      else { b.append(el('span')); b.addEventListener('click', () => ecouter(o, b)); }
      l.append(b);
    }
    return l;
  }
  function tourner(o, s) { const i = o.L.findIndex(q => q[0] === v[o.k]), n = o.L.length; mettre(o.k, o.L[(i + s + n) % n][0]); }
  function montrer(k) {
    const o = PAR[k], e = $('r-' + k); if (!e) return; const x = texte(o);
    if (o.t === 'barre') { e.value = v[k]; e.nextSibling.textContent = x; e.setAttribute('aria-valuetext', x); } else { e.querySelector('span').textContent = x; e.setAttribute('aria-label', o.n + ' : ' + x); }
  }
  function ouvrir(id) {
    stop(); onglet = id;
    for (const o of ONGLETS) { const t = $('o-' + o.id), a = o.id === id; t.setAttribute('aria-selected', a); t.tabIndex = a ? 0 : -1; $('p-' + o.id).hidden = !a; }
    $('panneaux').scrollTop = 0; $('o-' + id).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const voisin = s => { const i = ONGLETS.findIndex(o => o.id === onglet), n = ONGLETS.length; ouvrir(ONGLETS[(i + s + n) % n].id); $('o-' + onglet).focus(); };
  // gauche et droite sur l'élément choisi (clavier et manette)
  function ajuster(s, e = document.activeElement) {
    if (!e) return false; if (e.getAttribute('role') === 'tab') { voisin(s); return true; }
    const o = PAR[(e.id || '').slice(2)]; if (!o || !e.id.startsWith('r-')) return false;
    if (o.t === 'barre') { mettre(o.k, v[o.k] + s * Math.max(o.pas, Math.round((o.max - o.min) / 20 / o.pas) * o.pas)); return true; } if (o.t === 'choix') { tourner(o, s); return true; } return false;
  }
  // changer une touche ou un bouton : on attend l'appui
  function ecouter(o, b) {
    stop(); if (o.t === 'bouton' && !Manette.presente) { b.querySelector('span').textContent = 'Branchez une manette'; setTimeout(() => montrer(o.k), 1800); return; }
    ecoute = { o, b, f: setTimeout(stop, 8000) }; b.classList.add('attend'); b.querySelector('span').textContent = o.t === 'touche' ? 'Appuyez sur une touche' : 'Appuyez sur un bouton';
    if (o.t === 'bouton') Manette.capturer(i => poser(i));
  }
  function stop() { if (!ecoute) return; const { o, b, f } = ecoute; ecoute = null; clearTimeout(f); Manette.lacher(); b.classList.remove('attend'); montrer(o.k); }
  function poser(x) {
    const { o } = ecoute, ancien = v[o.k], autre = TOUT.find(q => q.t === o.t && q.k !== o.k && v[q.k] === x); stop();
    if (autre) { v[autre.k] = ancien; montrer(autre.k); suivis.forEach(f => f(autre.k)); }                  // déjà prise : on échange
    mettre(o.k, x);
  }
  document.addEventListener('keydown', e => {
    if (!ecoute) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    if (e.code === 'Escape' || ecoute.o.t === 'bouton') return stop(); if (!e.code || /^(Meta|OS|F\d|PrintScreen|ContextMenu)/.test(e.code)) return; apprendre(e); poser(e.code);
  }, true);
  document.addEventListener('pointerdown', e => { if (ecoute && !ecoute.b.contains(e.target)) stop(); }, true);

  function construire() {
    for (const o of ONGLETS) {
      const t = el('button', '', o.n); Object.assign(t, { type: 'button', id: 'o-' + o.id }); t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', 'p-' + o.id); t.addEventListener('click', () => ouvrir(o.id)); $('onglets').append(t);
      const p = el('div'); p.id = 'p-' + o.id; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', t.id); p.append(...o.L.map(ligne)); $('panneaux').append(p);
    }
    TOUT.forEach(o => montrer(o.k)); ouvrir('jeu');
    $('defaut').addEventListener('click', () => { stop(); ONGLETS.find(o => o.id === onglet).L.forEach(o => { if (o.k && o.k !== 'qualite') mettre(o.k, o.d); }); });
  }
  // état de la manette, en direct dans son onglet
  let dit = '';
  function etatManette(m) {
    if (onglet !== 'manette' || $('reglages').hidden) return;
    const n = m && m.id.replace(/\s*\((?:[^()]|\([^()]*\))*\)\s*$/, '').trim(), x = Manette.bloquee ? 'Cette page n’a pas le droit de lire la manette. Ouvrez le jeu dans Chrome, Edge ou Firefox.' : !m ? 'Aucune manette détectée. Branchez-la, puis appuyez sur un de ses boutons.' : (n || 'Manette') + ' connectée.' + (m.standard ? '' : ' Modèle peu courant : si un bouton répond mal, changez-le plus bas.') + (m.bas.length ? ' Bouton reçu : ' + Manette.nom(m.bas[0]) + '.' : '');
    if (x !== dit) $('etat-manette').textContent = dit = x;
    [['cad-g', 0], ['cad-d', 2]].forEach(([id, a]) => { const c = $(id); c.firstElementChild.style.width = c.firstElementChild.style.height = v.mzone + '%'; c.lastElementChild.style.transform = m ? `translate(${(m.brut[a] || 0) * 24}px,${(m.brut[a + 1] || 0) * 24}px)` : ''; c.classList.toggle('la', !!m); });
  }
  return { v, mettre, quand: f => suivis.push(f), construire, ouvrir, voisin, ajuster, stop, apprendre, nomTouche, etatManette, ONGLETS, TOUT, get ecoute() { return ecoute; }, get onglet() { return onglet; } };
})();
