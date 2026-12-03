// Course en différé (spec 026, lot 7) : le « fil » d'une partie finie voyage dans un code, et l'ami court contre ce
// fantôme sur la même carte. Pur : ni navigateur, ni hasard, aucun pseudo dans le code.
//
// Course = { type: 'aleatoire' | 'defi' | 'labyrinthe', graine, theme, nbVagues, semaine, difficulte, mutateurs,
//            fil: [{ t, vies, aTerre }] (une entrée par vague lancée), fin: { victoire, temps, vies, vague, aTerre } }.
// Les temps sont des secondes de jeu, au dixième.
import { DEFI } from '../data/defis.js';
import { LABYRINTHE } from '../data/labyrinthe.js';
import { ORDRE_DIFFICULTES, ORDRE_PRESTIGES } from '../data/difficultes.js';
import { ORDRE_MUTATEURS, filtrerMutateurs } from '../data/mutateurs.js';
import { THEMES, LONGUEURS, genererCarte } from './generateur.js';
import { nouvellePartie } from './partie.js';
import { nouvellePartieDefi, FORME_SEMAINE } from './defi.js';
import { ecrireCode, ouvrirCode } from './code.js';

const PREFIXE = 'TDC1-';
const TYPES = ['aleatoire', 'defi', 'labyrinthe'];
const DIFFS = () => [...ORDRE_DIFFICULTES, ...ORDRE_PRESTIGES];
const ORDRE_THEMES = Object.keys(THEMES);
const GRAINE_MAX = 99999;
const dixieme = (t) => Math.round(t * 10) / 10;

/** Partie finie qui peut donner un code : carte aléatoire, défi de la semaine ou course de labyrinthe. */
export const peutDefier = (s) => !!(s.fin && s.fil.length && (s.defi || s.courseLaby || (!s.labyrinthe && s.carte.def.aleatoire)));

/** Où en est la partie : ce que l'on compare à la fin d'une course. */
export const resultat = (s) => ({ victoire: s.fin === 'victoire', temps: dixieme(s.temps), vies: s.vies, vague: s.vague, aTerre: s.labyrinthe ? s.abattus : 0 });

/** La course tirée d'une partie finie, ou null. */
export function courseDe(s) {
  if (!peutDefier(s)) return null;
  const a = s.carte.def.aleatoire;
  const type = s.defi ? 'defi' : s.labyrinthe ? 'labyrinthe' : 'aleatoire';
  return {
    type,
    graine: type === 'aleatoire' ? a.graine : type === 'labyrinthe' ? s.carte.def.graine : 0,
    theme: type === 'aleatoire' ? a.theme : null,
    nbVagues: type === 'aleatoire' ? a.nbVagues : type === 'defi' ? DEFI.vagues : LABYRINTHE.vaguesCourse,
    semaine: type === 'defi' ? s.defi : null,
    difficulte: s.difficulte,
    mutateurs: type === 'aleatoire' ? [...s.mutateurs] : [],   // ceux du défi se déduisent de la semaine
    fil: s.fil.map((x) => ({ t: dixieme(x.t), vies: x.vies, aTerre: s.labyrinthe ? x.aTerre : 0 })),
    fin: resultat(s),
  };
}

/** La partie à jouer contre le fantôme d'une course. */
export function nouvellePartieCourse(c) {
  const s = c.type === 'defi' ? nouvellePartieDefi(c.semaine)
    : c.type === 'labyrinthe' ? nouvellePartie('labyrinthe', c.difficulte, { graine: c.graine, course: true })
      : nouvellePartie(genererCarte(c.graine, c.theme, c.nbVagues), c.difficulte, { mutateurs: c.mutateurs });
  s.fantome = c;
  return s;
}

/** Le fantôme au temps de jeu `temps` : { vague, vies (null avant la vague 1), aTerre, termine, victoire }. */
export function fantomeA(c, temps) {
  if (temps >= c.fin.temps) return { vague: c.fin.vague, vies: c.fin.vies, aTerre: c.fin.aTerre, termine: true, victoire: c.fin.victoire };
  let n = 0;
  while (n < c.fil.length && c.fil[n].t <= temps) n++;
  const x = c.fil[n - 1];
  return { vague: n, vies: x ? x.vies : null, aTerre: x ? x.aTerre : 0, termine: false, victoire: false };
}

/**
 * Compare deux résultats : positif si `a` gagne, négatif si `b` gagne, 0 à égalité. En labyrinthe, les mises à terre
 * d'abord. Puis : victoire avant défaite, plus de vies, vague la plus loin, moins de temps.
 */
export function comparer(a, b, labyrinthe = false) {
  return Math.sign((labyrinthe ? a.aTerre - b.aTerre : 0) || (a.victoire - b.victoire) || (a.vies - b.vies) || (a.vague - b.vague) || (b.temps - a.temps));
}

/** Fin d'une partie contre un fantôme : 'gagne', 'perd', 'egalite', ou null s'il n'y a pas de course finie. */
export function verdict(s) {
  if (!s.fin || !s.fantome) return null;
  const n = comparer(resultat(s), s.fantome.fin, !!s.labyrinthe);
  return n > 0 ? 'gagne' : n < 0 ? 'perd' : 'egalite';
}

// ---------------------------------------------------------------- code « TDC1-… » (aucune donnée personnelle)

/** Entier positif sur autant d'octets qu'il faut (7 bits utiles, le 8e dit « la suite continue »). */
function ecrire(n, octets) {
  n = Math.max(0, Math.round(n));
  do { octets.push((n % 128) | (n >= 128 ? 128 : 0)); n = Math.floor(n / 128); } while (n > 0);
}

function lecteur(octets) {
  let i = 0;
  return {
    nombre() {
      let n = 0, poids = 1;
      for (let k = 0; k < 4 && i < octets.length; k++) {
        const o = octets[i++];
        n += (o & 127) * poids; poids *= 128;
        if (!(o & 128)) return n;
      }
      throw new Error('code coupé');
    },
    fini: () => i === octets.length,
  };
}

export function codeCourse(c) {
  const o = [], laby = c.type === 'labyrinthe';
  for (const n of [TYPES.indexOf(c.type), DIFFS().indexOf(c.difficulte), ORDRE_MUTATEURS.reduce((m, nom, i) => m | (c.mutateurs.includes(nom) ? 1 << i : 0), 0)]) ecrire(n, o);
  if (c.type === 'defi') { ecrire(Number(c.semaine.slice(0, 4)), o); ecrire(Number(c.semaine.slice(6)), o); }
  else { ecrire(c.graine, o); if (!laby) { ecrire(ORDRE_THEMES.indexOf(c.theme), o); ecrire(c.nbVagues, o); } }
  ecrire(c.fil.length, o);
  let t = 0, aTerre = 0;
  const point = (temps, vies, n) => {   // temps et mises à terre : écarts avec le point précédent
    ecrire(temps * 10 - t, o); t = Math.round(temps * 10);
    ecrire(vies, o);
    if (laby) { ecrire(n - aTerre, o); aTerre = n; }
  };
  for (const x of c.fil) point(x.t, x.vies, x.aTerre);
  ecrire(c.fin.victoire ? 1 : 0, o);
  point(c.fin.temps, c.fin.vies, c.fin.aTerre);
  return ecrireCode(PREFIXE, o);
}

function decoder(octets) {
  const l = lecteur(octets);
  const type = TYPES[l.nombre()], difficulte = DIFFS()[l.nombre()], masque = l.nombre();
  if (!type || !difficulte || masque >= 1 << ORDRE_MUTATEURS.length) return null;
  const laby = type === 'labyrinthe';
  const c = { type, graine: 0, theme: null, nbVagues: 0, semaine: null, difficulte,
    mutateurs: filtrerMutateurs(ORDRE_MUTATEURS.filter((_, i) => masque & (1 << i))), fil: [], fin: null };
  if (type !== 'aleatoire' && masque) return null;
  if (type === 'defi') {
    c.semaine = `${l.nombre()}-S${String(l.nombre()).padStart(2, '0')}`;
    if (!FORME_SEMAINE.test(c.semaine)) return null;
    c.nbVagues = DEFI.vagues;
  } else {
    c.graine = l.nombre();
    if (c.graine < 1 || c.graine > GRAINE_MAX) return null;
    if (laby) c.nbVagues = LABYRINTHE.vaguesCourse;
    else {
      c.theme = ORDRE_THEMES[l.nombre()]; c.nbVagues = l.nombre();
      if (!c.theme || !LONGUEURS.includes(c.nbVagues)) return null;
    }
  }
  const n = l.nombre();
  if (n < 1 || n > c.nbVagues) return null;
  let t = 0, aTerre = 0;
  const point = () => {
    t += l.nombre();
    const vies = l.nombre();
    if (laby) aTerre += l.nombre();
    return { t: t / 10, vies, aTerre };
  };
  for (let i = 0; i < n; i++) c.fil.push(point());
  const victoire = l.nombre();
  if (victoire > 1) return null;
  const f = point();
  c.fin = { victoire: !!victoire, temps: f.t, vies: f.vies, vague: n, aTerre: f.aTerre };
  return l.fini() ? c : null;
}

/** Relit un code collé : { ok: true, course } ou { ok: false } s'il est abîmé. */
export function lireCourse(texte) {
  const octets = ouvrirCode(PREFIXE, texte, 600);
  if (!octets) return { ok: false };
  try {
    const course = decoder(octets);
    return course ? { ok: true, course } : { ok: false };
  } catch { return { ok: false }; }
}
