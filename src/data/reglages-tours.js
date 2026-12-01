// Réglages des tours (spec 025, avenant 1) : chaque nombre de `TOURS` (prix, cadence, portée, dégâts, effets…) peut être essayé
// depuis admin.html. Un réglage est une table plate « chemin → nombre », par exemple
//   'archers.prix', 'archers.niveaux.0.degats', 'poison.specialisations.b.poison.doses', 'canon.ultimes.a.zone'.
// Seuls les nombres sont réglables : noms, textes, touches et le fait d'avoir un effet ne changent jamais.
// Pas de stockage ici (la logique reste pure) : `appliquerReglagesTours` réécrit TOURS en place, comme `appliquerReglages`.
import { TOURS } from './tours.js';

/** Tous les nombres de TOURS, sous forme de { chemin: valeur }. */
function aplatir(obj, prefixe = '', sortie = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const chemin = prefixe ? prefixe + '.' + k : k;
    if (typeof v === 'number') sortie[chemin] = v;
    else if (v && typeof v === 'object') aplatir(v, chemin, sortie);
  }
  return sortie;
}

// Les valeurs d'origine, relevées avant tout réglage (ce module est chargé avant que main.js n'applique quoi que ce soit).
export const REGLAGES_TOURS_DEFAUT = Object.freeze(aplatir(TOURS));

// Bornes par dernier mot du chemin : [mini, maxi, entier ?]. Tout le reste : de 0 à 1 000 000.
const BORNES = {
  cadence: [0.05, 60], portee: [0, 2000], porteeMin: [0, 2000], zone: [0, 1000], saut: [0, 1000], duree: [0, 600],
  ralenti: [0, 1], perce: [0, 1], baisse: [0, 1], facteur: [0, 10], execute: [0, 1], fragilise: [0, 5], signal: [0, 5],
  gelBoss: [0, 1], dps: [0, 100000], gel: [0, 600], etourdit: [0, 600], etourdirBoss: [0, 600], second: [0, 60],
  doses: [1, 100, true], salve: [1, 50, true], nombre: [1, 50, true], tous: [1, 100, true],
};

const borne = (chemin) => BORNES[chemin.split('.').pop()] || [0, 1e6];

/** Lit des réglages venus de l'extérieur (JSON du navigateur) : un nombre fini et sensé pour un chemin connu, sinon la valeur d'origine. */
export function reglagesToursValides(brut) {
  const r = { ...REGLAGES_TOURS_DEFAUT };
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return r;
  for (const chemin of Object.keys(r)) {
    const v = brut[chemin];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const [a, b, entier] = borne(chemin);
    const x = entier ? Math.round(v) : v;
    if (x >= a && x <= b) r[chemin] = x;
  }
  return r;
}

let actifs = { ...REGLAGES_TOURS_DEFAUT };

function ecrire(chemin, valeur) {
  const m = chemin.split('.');
  let o = TOURS;
  for (const k of m.slice(0, -1)) o = o[k];
  o[m[m.length - 1]] = valeur;
}

/** Remplace les nombres de TOURS (les objets restent les mêmes). Renvoie les réglages réellement retenus. */
export function appliquerReglagesTours(brut) {
  const r = reglagesToursValides(brut);
  for (const [chemin, v] of Object.entries(r)) ecrire(chemin, v);
  actifs = r;
  return r;
}

export const reglagesToursActifs = () => actifs;
/** Seulement les nombres qui diffèrent du dépôt : ce qu'on copie pour les inscrire dans tours.js. */
export const differencesTours = (r = actifs) => Object.fromEntries(Object.entries(r).filter(([c, v]) => v !== REGLAGES_TOURS_DEFAUT[c]));
/** Vrai dès qu'un nombre diffère du dépôt : la partie ne compte alors ni pour la progression ni pour le hall of fame. */
export const reglagesToursModifies = () => Object.keys(differencesTours()).length > 0;
