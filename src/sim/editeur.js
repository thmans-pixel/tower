// Éditeur de cartes (spec 026, lot 9) : tracé case par case, vérification, description jouable et code à copier-coller.
// Pur : ni navigateur ni hasard. La graine des vagues est choisie par l'appelant et voyage dans le code.
//
// Un dessin = { chemin: [[c, r], …], branche: [[c, r], …], theme, nbVagues, graine }.
// `chemin` part du bord gauche et finit à la porte ; `branche` (seconde entrée, facultative) part du bord gauche et
// finit sur une case du chemin.
import { CARTES } from '../data/cartes.js';
import { genererVague } from '../data/vagues.js';
import { THEMES, LONGUEURS, CHATEAU, PORTE, pvParVagueSelon } from './generateur.js';
import { COLS, ROWS } from './const.js';

export const LONGUEUR_MIN = 30, LONGUEUR_MAX = 90;
export const GRAINE_MAX = 99999;
const ORDRE_THEMES = Object.keys(THEMES);

export const MESSAGES = {
  depart: 'Un chemin commence sur le bord gauche (ni tout en haut, ni tout en bas).',
  coupe: 'Le chemin avance case par case, en ligne droite : pas de saut ni de diagonale.',
  dehors: 'Cette case est hors de la carte.',
  chateau: 'Le château occupe cette case.',
  boucle: 'Le chemin ne peut pas repasser sur lui-même.',
  contact: 'Trop près d’un autre couloir : laissez au moins 2 cases pour bâtir.',
  fini: 'Le tracé est terminé : effacez une case pour le modifier.',
  porte: 'Le chemin doit arriver à la porte du château.',
  jonction: 'La seconde entrée doit rejoindre le premier chemin.',
  court: `Chemin trop court : au moins ${LONGUEUR_MIN} cases.`,
  long: `Chemin trop long : au plus ${LONGUEUR_MAX} cases.`,
};

const cle = (c, r) => c + ',' + r;
const memeCase = (a, b) => a[0] === b[0] && a[1] === b[1];
export const cheminFini = (d) => d.chemin.length > 0 && memeCase(d.chemin[d.chemin.length - 1], PORTE);
/** La seconde entrée a rejoint le premier chemin. */
export const brancheFinie = (d) => d.branche.length > 1 && d.chemin.some((x) => memeCase(x, d.branche[d.branche.length - 1]));

/**
 * Règles qui valent aussi pour un tracé en cours : renvoie la raison du refus, ou null. Les deux tracés forment un arbre
 * dont la racine est la porte ; deux cases proches (même ligne ou colonne à 2 cases au plus, ou en diagonale) doivent
 * l'être aussi le long de cet arbre, sinon deux couloirs se touchent et il ne reste pas 2 cases pour bâtir entre eux.
 */
export function verifier({ chemin, branche = [] }) {
  const noeuds = new Map();                       // case → voisins le long du tracé
  const jointe = brancheFinie({ chemin, branche });
  for (const [liste, estBranche] of [[chemin, false], [branche, true]]) {
    if (!liste.length) continue;
    if (liste[0][0] !== 0 || liste[0][1] < 1 || liste[0][1] > ROWS - 2) return 'depart';
    for (let i = 0; i < liste.length; i++) {
      const [c, r] = liste[i];
      if (!Number.isInteger(c) || !Number.isInteger(r) || c < 0 || r < 0 || c >= COLS || r >= ROWS) return 'dehors';
      if (c >= CHATEAU.c && r >= CHATEAU.r && r < CHATEAU.r + CHATEAU.h) return 'chateau';
      if (i && Math.abs(c - liste[i - 1][0]) + Math.abs(r - liste[i - 1][1]) !== 1) return 'coupe';
      if (i < liste.length - 1 && memeCase(liste[i], PORTE)) return 'fini';
      const k = cle(c, r);
      const jonction = estBranche && jointe && i === liste.length - 1;
      if (noeuds.has(k) && !jonction) return 'boucle';
      if (!noeuds.has(k)) noeuds.set(k, []);
      if (i) { const p = cle(...liste[i - 1]); noeuds.get(k).push(p); noeuds.get(p).push(k); }
    }
  }
  for (const [k] of noeuds) {
    const [c, r] = k.split(',').map(Number);
    // Cases à moins de 3 pas le long de l'arbre.
    const proches = new Map([[k, 0]]);
    for (const [x, n] of proches) if (n < 2) for (const v of noeuds.get(x)) if (!proches.has(v)) proches.set(v, n + 1);
    for (const [dc, dr] of [[1, 0], [2, 0], [0, 1], [0, 2], [1, 1], [1, -1]]) {
      const v = cle(c + dc, r + dr);
      if (!noeuds.has(v)) continue;
      if (proches.get(v) !== Math.abs(dc) + Math.abs(dr)) return 'contact';
    }
  }
  return null;
}

/**
 * Prolonge le tracé jusqu'à la case (c, r), en ligne droite depuis la dernière case. Le premier chemin d'abord ; une
 * fois à la porte, un départ sur le bord gauche ouvre la seconde entrée. Ne modifie pas `d`.
 * Renvoie { ok: true, dessin } ou { ok: false, raison } (rien n'est ajouté).
 */
export function prolonger(d, c, r) {
  const secondaire = cheminFini(d);
  if (secondaire && brancheFinie(d)) return { ok: false, raison: 'fini' };
  const nom = secondaire ? 'branche' : 'chemin';
  let liste = d[nom].slice();
  if (!liste.length) {
    if (c !== 0) return { ok: false, raison: secondaire ? 'fini' : 'depart' };
    liste = [[c, r]];
  } else {
    const [c0, r0] = liste[liste.length - 1];
    if ((c !== c0) === (r !== r0)) return { ok: false, raison: 'coupe' };   // même case, ou pas en ligne droite
    const dc = Math.sign(c - c0), dr = Math.sign(r - r0);
    for (let x = c0 + dc, y = r0 + dr; ; x += dc, y += dr) {
      liste.push([x, y]);
      if (x === c && y === r) break;
      if (secondaire && d.chemin.some((p) => memeCase(p, [x, y]))) break;    // la branche s'arrête où elle rejoint
    }
  }
  const dessin = { ...d, [nom]: liste };
  const raison = verifier(dessin);
  return raison ? { ok: false, raison } : { ok: true, dessin };
}

/** « Effacer la dernière case » : celle de la seconde entrée s'il y en a une. */
export function reculer(d) {
  const nom = d.branche.length ? 'branche' : 'chemin';
  return { ...d, [nom]: d[nom].slice(0, -1) };
}

/** Pourquoi le dessin n'est pas encore jouable, ou null. */
export function refus(d) {
  const r = verifier(d);
  if (r) return r;
  if (!cheminFini(d)) return 'porte';
  if (d.chemin.length < LONGUEUR_MIN) return 'court';
  if (d.chemin.length > LONGUEUR_MAX) return 'long';
  if (d.branche.length && !brancheFinie(d)) return 'jonction';
  return null;
}

/** Suite de cases → angles du chemin, avec le départ hors de l'écran, comme dans src/data/cartes.js. */
function angles(cases) {
  const pts = [[-1, cases[0][1]], ...cases];
  return pts.filter((p, i) => i === 0 || i === pts.length - 1
    || (pts[i + 1][0] - p[0]) !== (p[0] - pts[i - 1][0]) || (pts[i + 1][1] - p[1]) !== (p[1] - pts[i - 1][1]));
}

/** Description jouable d'un dessin (même format que genererCarte) : { ok: true, carte } ou { ok: false, raison }. */
export function carteDessinee(d) {
  const raison = !THEMES[d.theme] || !LONGUEURS.includes(d.nbVagues) || !Number.isInteger(d.graine) || d.graine < 1 || d.graine > GRAINE_MAX ? 'reglages' : refus(d);
  if (raison) return { ok: false, raison };
  const base = CARTES[d.theme], noms = THEMES[d.theme];
  const chemins = [angles(d.chemin)];
  if (d.branche.length) {
    const fin = d.branche[d.branche.length - 1];
    const i = d.chemin.findIndex((p) => memeCase(p, fin));
    chemins.push(angles([...d.branche, ...d.chemin.slice(i + 1)]));
  }
  const entrees = chemins.map((ch) => ({ c: 0, r: ch[0][1] - 1, l: 1, h: 3 }));
  const code = codeCarte(d);
  return {
    ok: true,
    carte: {
      id: d.theme,
      dessinee: { code, theme: d.theme, nbVagues: d.nbVagues, graine: d.graine, empreinte: empreinte(code) },
      nom: 'Carte créée', resume: 'Carte dessinée à la main.',
      ouverte: true, orDepart: 260, graine: d.graine,
      vitesse: base.vitesse || 1,
      pvParVague: pvParVagueSelon(d.chemin.length),
      vagues: Array.from({ length: d.nbVagues }, (_, i) => genererVague(d.graine, i + 1, 1.5)),
      chemins, entrees,
      chateau: { ...CHATEAU },
      noms: { chateau: noms.chateau, entrees: noms.entrees.slice(0, entrees.length) },
      sol: base.sol,
      decor: base.decor,
    },
  };
}

// ---------------------------------------------------------------- code de carte « TDM1-… » (aucune donnée personnelle)

const PREFIXE = 'TDM1-';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const PAS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // directions, sur 2 bits

function somme(octets) {
  let a = 1, b = 7;
  for (const o of octets) { a = (a + o) % 251; b = (b + a) % 251; }
  return [a, b];
}

/** Empreinte courte d'un code (clé du record avec mutateurs). */
function empreinte(texte) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

function enBase64(octets) {
  let s = '', reste = 0, bits = 0;
  for (const o of octets) {
    reste = (reste << 8) | o; bits += 8;
    while (bits >= 6) { bits -= 6; s += B64[(reste >> bits) & 63]; }
    reste &= (1 << bits) - 1;
  }
  return bits ? s + B64[(reste << (6 - bits)) & 63] : s;
}

function deBase64(texte) {
  const octets = [];
  let reste = 0, bits = 0;
  for (const ch of texte) {
    const v = B64.indexOf(ch);
    if (v < 0) return null;
    reste = (reste << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; octets.push((reste >> bits) & 255); }
    reste &= (1 << bits) - 1;
  }
  return octets;
}

/** Un tracé : ligne de départ, nombre de pas, puis les directions par paquets de 4 dans un octet. */
function ecrireTrace(cases, octets) {
  octets.push(cases[0][1], cases.length - 1);
  for (let i = 1; i < cases.length; i += 4) {
    let o = 0;
    for (let k = 0; k < 4 && i + k < cases.length; k++) {
      const dc = cases[i + k][0] - cases[i + k - 1][0], dr = cases[i + k][1] - cases[i + k - 1][1];
      o |= PAS.findIndex(([x, y]) => x === dc && y === dr) << (2 * k);
    }
    octets.push(o);
  }
}

function lireTrace(octets, i) {
  const r0 = octets[i], n = octets[i + 1];
  if (n === undefined || i + 2 + Math.ceil(n / 4) > octets.length) return null;
  const cases = [[0, r0]];
  for (let k = 0; k < n; k++) {
    const [dc, dr] = PAS[(octets[i + 2 + (k >> 2)] >> (2 * (k & 3))) & 3];
    const [c, r] = cases[k];
    cases.push([c + dc, r + dr]);
  }
  return { cases, fin: i + 2 + Math.ceil(n / 4) };
}

/** Code d'un dessin jouable. */
export function codeCarte(d) {
  const octets = [ORDRE_THEMES.indexOf(d.theme), d.nbVagues, d.graine >> 16, (d.graine >> 8) & 255, d.graine & 255];
  ecrireTrace(d.chemin, octets);
  if (d.branche.length) ecrireTrace(d.branche, octets);
  octets.push(...somme(octets));
  return PREFIXE + enBase64(octets);
}

/** Relit un code collé : { ok: true, dessin, carte } ou { ok: false } s'il est abîmé ou décrit une carte refusée. */
export function lireCodeCarte(texte) {
  if (typeof texte !== 'string' || texte.length > 400) return { ok: false };
  const t = texte.replace(/\s/g, '');
  if (t.slice(0, PREFIXE.length).toUpperCase() !== PREFIXE) return { ok: false };
  const octets = deBase64(t.slice(PREFIXE.length));
  if (!octets || octets.length < 9) return { ok: false };
  const corps = octets.slice(0, -2), [a, b] = somme(corps);
  if (octets[octets.length - 2] !== a || octets[octets.length - 1] !== b) return { ok: false };
  const principal = lireTrace(corps, 5);
  if (!principal) return { ok: false };
  let branche = [];
  if (principal.fin < corps.length) {
    const second = lireTrace(corps, principal.fin);
    if (!second || second.fin !== corps.length) return { ok: false };
    branche = second.cases;
  }
  const dessin = { theme: ORDRE_THEMES[corps[0]], nbVagues: corps[1], graine: corps[2] * 65536 + corps[3] * 256 + corps[4], chemin: principal.cases, branche };
  const r = carteDessinee(dessin);
  return r.ok ? { ok: true, dessin, carte: r.carte } : { ok: false };
}
