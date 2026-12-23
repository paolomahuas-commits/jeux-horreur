// Manette : lecture des sticks et des boutons, noms des boutons, vibrations.
'use strict';
const Manette = (() => {
  const NOMS = {
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Affichage', 'Menu', 'Clic stick gauche', 'Clic stick droit', 'Croix haut', 'Croix bas', 'Croix gauche', 'Croix droite', 'Xbox'],
    ps: ['Croix ✕', 'Rond ○', 'Carré □', 'Triangle △', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'Croix haut', 'Croix bas', 'Croix gauche', 'Croix droite', 'PS'],
    nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'Clic stick gauche', 'Clic stick droit', 'Croix haut', 'Croix bas', 'Croix gauche', 'Croix droite', 'Home'],
  };
  const COURT = { ps: ['✕', '○', '□', '△'] };
  const SEUIL = .35;                          // au-delà, une gâchette compte comme appuyée
  let actif = null, bas = [], avant = [], symboles = 'auto', force = 1, bloquee = false, capte = null, finVib = 0, forceVib = 0;

  const marque = id => /xbox|045e|xinput/i.test(id) ? 'xbox' : /playstation|dualsense|dualshock|054c|wireless controller/i.test(id) ? 'ps' : /nintendo|057e|pro controller|joy-?con/i.test(id) ? 'nintendo' : 'xbox';
  const famille = () => symboles !== 'auto' ? symboles : actif ? marque(actif.id) : 'xbox';
  const appuis = g => g.buttons.map(b => b.pressed || b.value > SEUIL);
  const remue = g => appuis(g).some(Boolean) || g.axes.slice(0, 4).some(a => Math.abs(a) > .5);

  // zone morte ronde, puis course remise de 0 à 1
  function stick(x, y, zone) {
    x = x || 0; y = y || 0; const l = Math.hypot(x, y); if (l <= zone) return [0, 0];
    const k = Math.min(1, (l - zone) / (1 - zone)) / l; return [x * k, y * k];
  }
  // à appeler une fois par image ; rend null sans manette
  function lire(zone = .15) {
    let L = [];
    try { L = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected) : []; bloquee = false; } catch (e) { bloquee = true; }
    const avantId = actif && actif.index; let g = L.find(q => q.index === avantId) || L[0] || null;
    if (g && !remue(g)) g = L.find(remue) || g;                       // plusieurs manettes : celle que l'on touche
    const change = !g !== !actif || (g && g.index !== avantId);
    actif = g; if (!g) { bas = avant = []; return null; }
    avant = change ? appuis(g) : bas; bas = appuis(g);                // un bouton déjà tenu au branchement ne compte pas
    const m = {
      id: g.id, standard: g.mapping === 'standard', brut: g.axes.slice(0, 4), g: stick(g.axes[0], g.axes[1], zone), d: stick(g.axes[2], g.axes[3], zone),
      tenu: i => !!bas[i], neuf: i => !!bas[i] && !avant[i], bas: bas.map((b, i) => b ? i : -1).filter(i => i >= 0),
    };
    m.agit = m.bas.length > 0 || Math.hypot(...m.g) > .25 || Math.hypot(...m.d) > .25;
    if (capte) {
      if (!capte.pret) capte.pret = !m.bas.length;
      else { const i = m.bas.find(q => m.neuf(q)); if (i !== undefined) { const f = capte.f; capte = null; f(i); } }
    }
    return m;
  }
  // fort : gros moteur, fin : petit moteur (0 à 1), ms : durée
  function vibrer(fort, fin = 0, ms = 120) {
    if (!actif || !force) return; const t = performance.now(), p = Math.max(fort, fin); if (t < finVib && p < forceVib) return;
    finVib = t + ms; forceVib = p; fort = Math.min(1, fort * force); fin = Math.min(1, fin * force);
    try {
      const v = actif.vibrationActuator;
      if (v && v.playEffect) { const r = v.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: fort, weakMagnitude: fin }); r && r.catch && r.catch(() => { }); }
      else if (actif.hapticActuators && actif.hapticActuators[0]) actif.hapticActuators[0].pulse(Math.max(fort, fin), ms);
    } catch (e) { }
  }
  return {
    lire, vibrer, stick,
    nom: i => NOMS[famille()][i] || 'Bouton ' + (i + 1), court: i => (COURT[famille()] || [])[i] || NOMS[famille()][i] || 'Bouton ' + (i + 1),
    regler(o) { if (o.symboles !== undefined) symboles = o.symboles; if (o.force !== undefined) force = o.force; },
    capturer(f) { capte = { f, pret: false }; }, lacher() { capte = null; },
    get presente() { return !!actif; }, get bloquee() { return bloquee; }, get vibre() { return !!(actif && (actif.vibrationActuator || (actif.hapticActuators && actif.hapticActuators.length))); },
  };
})();
