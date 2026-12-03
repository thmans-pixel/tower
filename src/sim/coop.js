// Coopération à deux (spec 027, lot 2) : bourse commune. Qui a dit « Prêt », qui met en pause, à quelle vitesse, et
// quels gestes sont acceptés. Pur : seul l'hôte s'en sert, sur sa partie ; les gestes de l'invité passent par la même
// porte que les siens.
import { COLS, ROWS, W, H } from './const.js';
import { TOURS, CIBLAGES } from '../data/tours.js';
import { TALENTS } from '../data/talents.js';
import { poser, poserEvoluee, ameliorer, vendre, cibler, choisirTalent, activer, deplacerSoldats, lancerMeteores, appelerRenforts, appelerVague, peutAppeler } from './partie.js';

export const HOTE = 0, INVITE = 1;
export const VITESSES = [1, 2, 3];

export function nouvelleCoop() {
  return {
    vitesse: 1,
    proposition: null,        // hausse de vitesse en attente d'accord : { par, v }
    pause: null,              // joueur qui a mis en pause, ou null
    absent: false,            // la page de l'hôte est en arrière-plan : sa partie ne peut pas avancer
    prets: [false, false],    // « Prêt » pour la vague suivante
    vague: 0,                 // vague à laquelle se rapportent les « Prêt »
  };
}

export const enPause = (c) => c.pause !== null || c.absent;

/** Une vague est partie (« Prêt » des deux ou compte à rebours) : les « Prêt » repartent de zéro. */
export function suivreCoop(c, s) {
  if (s.vague === c.vague) return;
  c.vague = s.vague;
  c.prets = [false, false];
}

const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const nombre = (v, min, max) => typeof v === 'number' && v >= min && v <= max;
const id = (v) => entier(v, 1, 1e9);
const colonne = (v) => entier(v, 0, COLS - 1);
const ligne = (v) => entier(v, 0, ROWS - 1);
const point = (g) => nombre(g.x, 0, W) && nombre(g.y, 0, H);
const sorte = (v) => typeof v === 'string' && Object.hasOwn(TOURS, v);
const variante = (v) => v === 'a' || v === 'b';
const caseDe = (g) => colonne(g.c) && ligne(g.r);

/** Liste blanche des gestes : pour chaque sorte, les champs gardés et leur contrôle. */
const GESTES = {
  poser: [['sorte', 'c', 'r'], (g) => sorte(g.sorte) && caseDe(g)],
  poserEvoluee: [['sorte', 'c', 'r', 'variante'], (g) => sorte(g.sorte) && caseDe(g) && variante(g.variante)],
  ameliorer: [['id', 'variante'], (g) => id(g.id) && (g.variante === undefined || variante(g.variante))],
  vendre: [['id'], (g) => id(g.id)],
  cibler: [['id', 'mode'], (g) => id(g.id) && typeof g.mode === 'string' && Object.hasOwn(CIBLAGES, g.mode)],
  talent: [['id', 'talent'], (g) => id(g.id) && Object.values(TALENTS).some((l) => l.some((x) => x.id === g.talent))],
  activer: [['id', 'x', 'y'], (g) => id(g.id) && ((g.x === undefined && g.y === undefined) || point(g))],
  deplacer: [['id', 'c', 'r'], (g) => id(g.id) && caseDe(g)],
  meteores: [['x', 'y'], point],
  renforts: [['c', 'r'], caseDe],
  pret: [['oui'], (g) => typeof g.oui === 'boolean'],
  pause: [['oui'], (g) => typeof g.oui === 'boolean'],
  vitesse: [['v'], (g) => VITESSES.includes(g.v)],
};

/** Le geste reçu, réduit à ses seuls champs connus, ou null s'il est inconnu ou mal formé. */
export function lireGeste(brut) {
  if (!brut || typeof brut !== 'object' || typeof brut.type !== 'string' || !Object.hasOwn(GESTES, brut.type)) return null;
  const [champs, bon] = GESTES[brut.type];
  const g = { type: brut.type };
  for (const k of champs) if (Object.hasOwn(brut, k) && brut[k] !== undefined) g[k] = brut[k];
  return bon(g) ? g : null;
}

const refus = (raison) => ({ ok: false, raison });

/**
 * Applique le geste d'un joueur à la partie de l'hôte. Renvoie la réponse de la commande ({ ok, raison… }).
 * Un geste inconnu ou mal formé ne change rien.
 */
export function appliquerGeste(c, s, joueur, brut) {
  const g = lireGeste(brut);
  if (!g || (joueur !== HOTE && joueur !== INVITE)) return refus('impossible');
  switch (g.type) {
    case 'poser': return reponse(poser(s, g.sorte, g.c, g.r));
    case 'poserEvoluee': return reponse(poserEvoluee(s, g.sorte, g.c, g.r, g.variante));
    case 'ameliorer': return reponse(ameliorer(s, g.id, g.variante));
    case 'vendre': return reponse(vendre(s, g.id));
    case 'cibler': return reponse(cibler(s, g.id, g.mode));
    case 'talent': return reponse(choisirTalent(s, g.id, g.talent));
    case 'activer': return reponse(activer(s, g.id, g.x, g.y));
    case 'deplacer': return reponse(deplacerSoldats(s, g.id, g.c, g.r));
    case 'meteores': return reponse(lancerMeteores(s, g.x, g.y));
    case 'renforts': return reponse(appelerRenforts(s, g.c, g.r));
    case 'pret': return pret(c, s, joueur, g.oui);
    case 'pause':
      if (s.fin) return refus('impossible');
      if (!g.oui) c.pause = null;
      else if (c.pause === null) c.pause = joueur;
      return { ok: true };
    case 'vitesse': return vitesse(c, joueur, g.v);
    default: return refus('impossible');
  }
}

/** Seuls les champs utiles à l'écran repartent vers le joueur (pas la tour construite, par exemple). */
const reponse = (r) => ({ ok: !!r.ok, ...(r.raison ? { raison: r.raison } : {}) });

/** La vague part quand les deux sont prêts ; sinon au bout du compte à rebours de la partie. */
function pret(c, s, joueur, oui) {
  suivreCoop(c, s);
  if (!peutAppeler(s)) return refus('impossible');
  c.prets[joueur] = oui;
  if (c.prets[HOTE] && c.prets[INVITE]) {
    appelerVague(s);
    suivreCoop(c, s);
  }
  return { ok: true };
}

/** Baisser la vitesse est immédiat ; la monter attend que l'autre demande la même. */
function vitesse(c, joueur, v) {
  if (v <= c.vitesse) {
    c.vitesse = v;
    c.proposition = null;
  } else if (c.proposition && c.proposition.par !== joueur && c.proposition.v === v) {
    c.vitesse = v;
    c.proposition = null;
  } else c.proposition = { par: joueur, v };
  return { ok: true };
}

/**
 * Bouton « vitesse » (touche F) : la vitesse que ce joueur demande en appuyant. Si l'autre propose une hausse, appuyer
 * l'accepte ; sinon on avance dans le cycle ×1, ×2, ×3 à partir de ce qu'on a déjà proposé.
 */
export function vitesseSuivante(c, joueur) {
  const p = c.proposition;
  if (p && p.par !== joueur) return p.v;
  const vise = p ? p.v : c.vitesse;
  return vise === 3 ? 1 : vise + 1;
}
