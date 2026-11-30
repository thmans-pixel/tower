// Difficultés (spec 005). `pv` multiplie les PV des ennemis, `or` l'or de départ ; `compte` = secondes entre
// deux vagues ; `nombre` multiplie l'effectif de chaque groupe d'une vague (sauf les boss, toujours seuls).
export const DIFFICULTES = { facile: {}, normal: {}, difficile: {} };
/** Les trois difficultés d'origine : seules à avoir des records partagés (hall of fame, labyrinthe, code de transfert). */
export const ORDRE_DIFFICULTES = ['facile', 'normal', 'difficile'];

// Prestiges (spec 022) : après Difficile, chaque niveau gonfle les PV (× 1,33 par niveau, spec 025) et l'effectif (+ 10 % par niveau),
// retire des vies, raccourcit l'attente entre les vagues. Le dernier est « tout juste possible ».
export const NB_PRESTIGES = 10;
export const ORDRE_PRESTIGES = [];
for (let k = 1; k <= NB_PRESTIGES; k++) { DIFFICULTES['prestige' + k] = { nom: 'Prestige ' + k, prestige: k }; ORDRE_PRESTIGES.push('prestige' + k); }
export const estPrestige = (d) => !!(DIFFICULTES[d] && DIFFICULTES[d].prestige);

// Réglages (spec 025) : tous les chiffres ci-dessus tiennent dans `REGLAGES_DEFAUT`. La page admin.html les modifie pour
// essayer ; `appliquerReglages` réécrit DIFFICULTES en place. Pas de stockage ici : la logique reste pure.
const CHAMPS = ['pv', 'or', 'vies', 'compte'];
export const REGLAGES_DEFAUT = {
  base: {
    facile:    { pv: 0.75, or: 1.3, vies: 30, compte: 60 },
    normal:    { pv: 1.2,  or: 1,   vies: 20, compte: 40 },
    difficile: { pv: 1.7,  or: 1,   vies: 10, compte: 30 },   // spec 025
  },
  // PV = pvBase × pvFacteur^k ; effectif = 1 + nombrePas k ; or des monstres = 1 + gainPas k ;
  // vies = max(viesMin, viesDepart − ⌊k / viesPas⌋) ; attente = max(compteMin, compteDepart − k).
  prestige: { pvBase: 1.8, pvFacteur: 1.33, nombrePas: 0.1, gainPas: 0.25, viesDepart: 10, viesPas: 1, viesMin: 1, compteDepart: 30, compteMin: 20 },
};
const arr = (x) => Math.round(x * 100) / 100;
let actifs = JSON.parse(JSON.stringify(REGLAGES_DEFAUT));

/** Les valeurs de chaque prestige déduites des paramètres de la formule. */
export function calculerPrestige(f, k) {
  return {
    pv: arr(f.pvBase * f.pvFacteur ** k), nombre: arr(1 + f.nombrePas * k), or: 1, gain: arr(1 + f.gainPas * k),
    vies: Math.max(f.viesMin, f.viesDepart - Math.floor(k / f.viesPas)), compte: Math.max(f.compteMin, f.compteDepart - k),
  };
}

/** Lit des réglages venus de l'extérieur (JSON du navigateur) : un nombre fini et sensé, sinon la valeur d'origine. */
export function reglagesValides(brut) {
  const r = JSON.parse(JSON.stringify(REGLAGES_DEFAUT));
  const nb = (v, mini, maxi, defaut) => (typeof v === 'number' && Number.isFinite(v) && v >= mini && v <= maxi ? v : defaut);
  const BORNES = { pv: [0.05, 1000], or: [0, 100], vies: [1, 1000], compte: [1, 600] };
  for (const d of Object.keys(r.base)) for (const c of CHAMPS) {
    const [a, b] = BORNES[c];
    const v = nb(brut && brut.base && brut.base[d] && brut.base[d][c], a, b, r.base[d][c]);
    r.base[d][c] = c === 'vies' ? Math.round(v) : v;
  }
  const P = r.prestige, bp = (brut && brut.prestige) || {};
  const lim = { pvBase: [0.05, 1000], pvFacteur: [0.5, 5], nombrePas: [0, 5], gainPas: [0, 5], viesDepart: [1, 1000], viesPas: [1, 20], viesMin: [1, 1000], compteDepart: [1, 600], compteMin: [1, 600] };
  for (const c of Object.keys(P)) P[c] = nb(bp[c], lim[c][0], lim[c][1], P[c]);
  for (const c of ['viesDepart', 'viesPas', 'viesMin']) P[c] = Math.round(P[c]);
  return r;
}

/** Remplace les chiffres de DIFFICULTES (les objets restent les mêmes). Renvoie les réglages réellement retenus. */
export function appliquerReglages(brut) {
  const r = reglagesValides(brut);
  const noms = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
  for (const d of Object.keys(r.base)) DIFFICULTES[d] = Object.assign(DIFFICULTES[d] || {}, { nom: noms[d] }, r.base[d]);
  for (const k of ORDRE_PRESTIGES.map((_, i) => i + 1)) Object.assign(DIFFICULTES['prestige' + k], calculerPrestige(r.prestige, k));
  actifs = r;
  return r;
}
export const reglagesActifs = () => actifs;
/** Vrai dès qu'un chiffre diffère du dépôt : la partie ne compte alors ni pour la progression ni pour le hall of fame. */
export const reglagesModifies = () => JSON.stringify(actifs) !== JSON.stringify(REGLAGES_DEFAUT);

appliquerReglages(REGLAGES_DEFAUT);
