// Instantanés de la coopération à deux (spec 027, lot 2) : la partie de l'hôte mise en message, puis relue par
// l'invité en une partie affichable. Pur. Ce qui arrive vient d'un autre joueur : tout est contrôlé (nombres bornés,
// textes pris dans des listes connues, champs inconnus ignorés) ; les noms affichés sont repris des données du jeu.
import { COLS, ROWS, T } from './const.js';
import { CARTES } from '../data/cartes.js';
import { TOURS, CIBLAGES } from '../data/tours.js';
import { ENNEMIS } from '../data/ennemis.js';
import { POUVOIRS_TOUR, TALENTS, VETERANCE } from '../data/talents.js';
import { DIFFICULTES } from '../data/difficultes.js';
import { positionSur, centre } from './carte.js';
import { genererCarte, THEMES, LONGUEURS } from './generateur.js';
import { nouvellePartie, trajetDe, nomTour } from './partie.js';
import { nouvelleCoop, VITESSES } from './coop.js';

/** À augmenter dès que la forme des messages change : deux versions différentes du jeu ne jouent pas ensemble. */
export const PROTOCOLE = 1;
/** Le serveur de salons coupe l'hôte au-delà de 65 536 octets par message : on reste en dessous. */
export const TAILLE_MAX = 60_000;
const MAX = { tours: 400, ennemis: 600, projectiles: 400, meteores: 40, renforts: 60, evenements: 200 };

// ---------------------------------------------------------------- l'entrée en partie

/** Description de la carte, envoyée une fois ; ou null si ce mode ne se joue pas encore à deux (lot 5). */
export function entreePartie(s) {
  const def = s.carte.def;
  if (s.labyrinthe || s.infini || s.bossRush || s.defi || s.courseLaby || def.dessinee || s.mutateurs.length || s.fantome) return null;
  const carte = def.aleatoire
    ? { alea: { graine: def.aleatoire.graine, theme: def.aleatoire.theme, nbVagues: def.aleatoire.nbVagues } }
    : { carte: def.id };
  return { p: PROTOCOLE, ...carte, difficulte: s.difficulte };
}

/** La partie vide de l'invité, construite sur la description reçue ; null si elle n'est pas acceptable. */
export function partieRecue(e) {
  if (!e || typeof e !== 'object' || e.p !== PROTOCOLE) return null;
  if (typeof e.difficulte !== 'string' || !Object.hasOwn(DIFFICULTES, e.difficulte)) return null;
  const a = e.alea;
  if (a) {
    if (!Number.isInteger(a.graine) || a.graine < 1 || a.graine > 99999 || !Object.hasOwn(THEMES, a.theme) || !LONGUEURS.includes(a.nbVagues)) return null;
    return nouvellePartie(genererCarte(a.graine, a.theme, a.nbVagues), e.difficulte);
  }
  if (typeof e.carte !== 'string' || !Object.hasOwn(CARTES, e.carte) || !CARTES[e.carte].ouverte) return null;
  return nouvellePartie(e.carte, e.difficulte);
}

// ---------------------------------------------------------------- écriture (hôte)

const a1 = (v) => Math.round((v || 0) * 10) / 10;
const a2 = (v) => Math.round((v || 0) * 100) / 100;
const bit = (v) => (v ? 1 : 0);
const FINS = [null, 'victoire', 'defaite'];

const tour = (t) => [t.id, t.sorte, t.niveau, t.variante || 0, t.c, t.r, t.ciblage, Math.round(t.degats), t.abattus, t.depense,
  a2(t.angle), a2(t.tir), t.couronnes || 0, t.xp || 0, t.talents || [], a1(t.hs), a1(t.pouvoirT), a1(t.rafale), t.tues || 0,
  t.poste ? [a1(t.poste.x), a1(t.poste.y)] : 0];
const ennemi = (e) => [e.id, e.sorte, e.vague, e.route || 0, Math.ceil(e.pv), Math.ceil(e.pvMax), a1(e.d), a2(e.ralenti), a2(e.gel),
  bit(e.brule), e.poison ? e.poison.n : 0, bit(e.invisible), a1(e.rage), a2(e.rugit), bit(e.fragile), bit(e.bloque)];
const projectile = (p) => [p.sorte, p.variante || 0, a1(p.x), a1(p.y), a1(p.tx), a1(p.ty), p.cible, a1(p.zone), bit(p.brulure),
  a1(p.parcours), a1(p.total), p.vitesse];
const meteore = (m) => [a1(m.x), a1(m.y), a2(m.t), m.chute];
const groupe = (g) => [g.id, a1(g.x), a1(g.y), a1(g.pv), a1(g.pvMax), a1(g.pvS), a2(g.coup), g.tour || 0, Number.isFinite(g.t) ? a1(g.t) : -1];

/** Les « blessé » et les tirs sont nombreux et décoratifs : au-delà de la place, ce sont eux qui sautent. */
function trier(evs) {
  const vus = new Set();
  const liste = evs.map(({ nom, pouvoir, ...e }) => e).filter((e) => e.type !== 'blesse' || (!vus.has(e.id) && vus.add(e.id)));
  if (liste.length <= MAX.evenements) return liste;
  const garder = liste.filter((e) => !['blesse', 'tir', 'touche', 'aura'].includes(e.type));
  const reste = liste.filter((e) => ['blesse', 'tir', 'touche', 'aura'].includes(e.type));
  return [...garder, ...reste].slice(0, MAX.evenements);
}

/** L'état affichable de la partie, avec les « Prêt », la pause, la vitesse et les événements depuis le dernier envoi. */
export function instantane(s, coop, evs = []) {
  return {
    s: [s.or, s.vies, s.vague, a2(s.temps), s.compte === null ? -1 : a2(s.compte), FINS.indexOf(s.fin), s.abattus, s.orGagne,
      s.lancement ? s.lancement.vague : 0, a1(s.pouvoirs.meteores), a1(s.pouvoirs.renforts), s.prochainId],
    c: [coop.vitesse, coop.proposition ? [coop.proposition.par, coop.proposition.v] : 0, coop.pause === null ? -1 : coop.pause,
      bit(coop.absent), bit(coop.prets[0]), bit(coop.prets[1])],
    t: s.tours.slice(0, MAX.tours).map(tour),
    e: s.ennemis.slice(0, MAX.ennemis).map(ennemi),
    p: s.projectiles.slice(0, MAX.projectiles).map(projectile),
    m: s.meteores.slice(0, MAX.meteores).map(meteore),
    g: s.renforts.slice(0, MAX.renforts).map(groupe),
    v: trier(evs),
  };
}

/** Message trop gros (grande bataille) : on lâche d'abord le décor, puis les monstres les plus loin du château. */
export function alleger(m, taille = TAILLE_MAX) {
  let texte = JSON.stringify(m);
  if (texte.length <= taille) return texte;
  m.v = m.v.filter((e) => !['blesse', 'tir', 'touche', 'aura', 'eclair', 'explosion'].includes(e.type));
  m.p = [];
  texte = JSON.stringify(m);
  if (texte.length <= taille) return texte;
  m.e.sort((a, b) => b[6] - a[6]);
  while (texte.length > taille && m.e.length) {
    m.e.length = Math.floor(m.e.length * 0.8);
    texte = JSON.stringify(m);
  }
  return texte;
}

// ---------------------------------------------------------------- lecture (invité)

class Refus extends Error {}
const exiger = (ok) => { if (!ok) throw new Refus(); };
const num = (v, min = -1e6, max = 1e12) => { exiger(typeof v === 'number' && v >= min && v <= max); return v; };
const ent = (v, min = 0, max = 1e12) => { exiger(Number.isInteger(v) && v >= min && v <= max); return v; };
const x = (v) => num(v, -4000, 5000);        // position en pixels de jeu (les entrées sont hors de la carte)
const duree = (v) => num(v, -100, 1e6);
const cle = (v, objet) => { exiger(typeof v === 'string' && Object.hasOwn(objet, v)); return v; };
const parmi = (v, liste) => { exiger(liste.includes(v)); return v; };
const liste = (v, max, f) => { exiger(Array.isArray(v) && v.length <= max); return v.map(f); };
const champs = (v, n) => { exiger(Array.isArray(v) && v.length === n); return v; };

function lireTour(a) {
  const [id, sorte, niveau, variante, c, r, ciblage, degats, abattus, depense, angle, tir, couronnes, xp, talents, hs, pouvoirT, rafale, tues, poste] = champs(a, 20);
  const d = TOURS[cle(sorte, TOURS)];
  ent(niveau, 0, d.ultimes ? 3 : 2);
  exiger(niveau >= 2 ? variante === 'a' || variante === 'b' : variante === 0 || variante === 'a' || variante === 'b');
  const connus = (TALENTS[sorte] || []).map((t) => t.id);
  const t = {
    id: ent(id, 1), sorte, niveau, variante: variante || null, c: ent(c, 0, COLS - 1), r: ent(r, 0, ROWS - 1), x: centre(c), y: centre(r),
    ciblage: cle(ciblage, CIBLAGES), degats: num(degats, 0), abattus: ent(abattus), depense: num(depense, 0, 1e9),
    angle: num(angle, -10, 10), tir: duree(tir), recharge: 0, couronnes: ent(couronnes), xp: num(xp, 0),
    talents: liste(talents, 3, (v) => parmi(v, connus)), hs: duree(hs), pouvoirT: duree(pouvoirT), rafale: duree(rafale), tues: ent(tues), degatsVague: {},
  };
  if (poste) { champs(poste, 2); t.poste = { x: x(poste[0]), y: x(poste[1]) }; }
  return t;
}

function lireEnnemi(a, s) {
  const [id, sorte, vague, route, pv, pvMax, d, ralenti, gel, brule, poison, invisible, rage, rugit, fragile, bloque] = champs(a, 16);
  const def = ENNEMIS[cle(sorte, ENNEMIS)];
  const e = {
    id: ent(id, 1), sorte, vague: ent(vague), route: ent(route, 0, s.carte.sols.length - 1), pv: num(pv, -1e12), pvMax: num(pvMax, 1),
    d: num(d, -4000, 1e5), ralenti: duree(ralenti), gel: duree(gel), brule: brule ? {} : null, poison: poison ? { n: ent(poison, 1, 99) } : null,
    invisible: !!invisible, rage: duree(rage), rugit: duree(rugit), fragile: fragile ? {} : null, bloque: !!bloque, vol: !!def.vol,
  };
  placer(s, e);
  e.pas = e.d;
  return e;
}

function placer(s, e) {
  const p = positionSur(trajetDe(s, e), e.d);
  e.x = p.x; e.y = p.y; e.dx = p.dx; e.dy = p.dy;
}

function lireProjectile(a) {
  const [sorte, variante, px, py, tx, ty, cible, zone, brulure, parcours, total, vitesse] = champs(a, 12);
  return {
    sorte: cle(sorte, TOURS), variante: variante === 'a' || variante === 'b' ? variante : null, x: x(px), y: x(py), tx: x(tx), ty: x(ty),
    cible: ent(cible, -1), zone: num(zone, 0, 2000), brulure: brulure ? {} : null, parcours: num(parcours, 0, 1e5),
    total: num(total, 0.01, 1e5), vitesse: num(vitesse, 0, 5000),
  };
}

function lireMeteore(a) {
  const [px, py, t, chute] = champs(a, 4);
  return { x: x(px), y: x(py), t: duree(t), chute: num(chute, 0.01, 60) };
}

function lireGroupe(a) {
  const [id, px, py, pv, pvMax, pvS, coup, tourId, t] = champs(a, 9);
  exiger(pv <= pvS * 40);   // le nombre de soldats dessinés vient de là
  return { id: ent(id, 1), x: x(px), y: x(py), pv: num(pv, -1e9), pvMax: num(pvMax, 0.01), pvS: num(pvS, 0.01), coup: duree(coup), tour: ent(tourId) || undefined, t: t < 0 ? Infinity : duree(t), ds: {} };
}

function lireCoop(a) {
  const [vitesse, proposition, pause, absent, p0, p1] = champs(a, 6);
  const c = nouvelleCoop();
  c.vitesse = parmi(vitesse, VITESSES);
  if (proposition) { champs(proposition, 2); c.proposition = { par: parmi(proposition[0], [0, 1]), v: parmi(proposition[1], VITESSES) }; }
  c.pause = parmi(pause, [-1, 0, 1]) < 0 ? null : pause;
  c.absent = !!absent;
  c.prets = [!!p0, !!p1];
  return c;
}

// Événements : les champs que lisent l'affichage et le son, chacun avec son contrôle.
const N = (v) => num(v, -1e12, 1e12), X = x, B = (v) => !!v;
const TOUR = (v) => cle(v, TOURS), MONSTRE = (v) => cle(v, ENNEMIS);
const XY = { x: X, y: X };
const CERCLE = { ...XY, rayon: (v) => num(v, 0, 2000) };
const SEGMENT = { ...XY, x2: X, y2: X };
const EVENEMENTS = {
  pose: { tour: N, ...XY },
  vente: { ...XY, or: N },
  amelioration: { tour: N, ...XY, niveau: (v) => ent(v, 0, 3), variante: (v) => (v === 'a' || v === 'b' ? v : null) },
  bonusAppel: { or: N },
  vague: { vague: N },
  boss: { sorte: MONSTRE },
  fuite: { sorte: MONSTRE, vies: N, vole: N },
  defaite: {}, victoire: {},
  vol: { ...XY, or: N },
  soin: { ...CERCLE, soignes: N },
  sape: { ...XY, tx: X, ty: X, id: N },
  rugissement: CERCLE,
  meteores: XY,
  renforts: XY, ecrases: XY, fracas: XY,
  impactMeteore: CERCLE,
  finRenforts: { ...XY, tombes: B },
  garnison: { ...XY, releve: B },
  eclair: { points: (v) => liste(v, 40, (p) => { exiger(p && typeof p === 'object'); return { x: X(p.x), y: X(p.y) }; }), sorte: TOUR },
  carreauRoyal: SEGMENT, transperce: SEGMENT,
  pouvoirTour: { tour: N, sorte: (v) => cle(v, POUVOIRS_TOUR), ...CERCLE },
  tir: { sorte: TOUR, variante: (v) => (v === 'a' || v === 'b' ? v : null), ...XY },
  aura: CERCLE, surcharge: CERCLE,
  explosion: { ...CERCLE, feu: B, sorte: TOUR },
  touche: { sorte: TOUR, ...XY, gel: B },
  blesse: { id: N, ...XY, vol: B, armure: B },
  mort: { id: N, sorte: MONSTRE, ...XY, dx: X, dy: X, or: N, vol: B, boss: B },
  point: { tour: N, ...XY },
  talent: { tour: N, ...XY },
  finVague: { vague: N, or: N },
  etoile: { tour: N, ...XY, etoiles: (v) => ent(v, 0, VETERANCE.max) },
  tourDeLaVague: { tour: N, sorte: TOUR, niveau: (v) => ent(v, 0, 3), ...XY, vague: N, or: N },
  revenuTresor: { tour: N, ...XY, or: N },
};

/** Un événement reçu, refait avec ses seuls champs connus ; null s'il est inconnu. `tours` sert à retrouver les noms. */
function lireEvenement(brut, tours) {
  exiger(brut && typeof brut === 'object');
  if (typeof brut.type !== 'string' || !Object.hasOwn(EVENEMENTS, brut.type)) return null;
  const e = { type: brut.type };
  for (const [k, f] of Object.entries(EVENEMENTS[brut.type])) e[k] = f(brut[k]);
  // Les noms affichés viennent des données de cet appareil, jamais du message.
  if (e.type === 'boss') e.nom = ENNEMIS[e.sorte].nom;
  if (e.type === 'pouvoirTour') e.pouvoir = POUVOIRS_TOUR[e.sorte].nom;
  if (e.type === 'tourDeLaVague') {
    const t = tours.find((q) => q.id === e.tour);
    e.nom = t ? nomTour(t) : TOURS[e.sorte].nom;
  }
  return e;
}

/**
 * Applique un instantané à la partie `s` de l'invité et à son état à deux. Renvoie { coop } ; ou null si le message
 * est mal formé, et alors rien n'a changé.
 */
export function appliquerInstantane(s, m) {
  try {
    exiger(m && typeof m === 'object');
    const [or, vies, vague, temps, compte, fin, abattus, orGagne, lancement, meteores, renforts, prochainId] = champs(m.s, 12);
    const etat = {
      or: num(or, 0), vies: num(vies, 0), vague: ent(vague, 0, 10000), temps: num(temps, 0),
      compte: compte < 0 ? null : num(compte, 0), fin: FINS[ent(fin, 0, 2)], abattus: ent(abattus), orGagne: num(orGagne, 0),
      lancement: lancement ? { vague: ent(lancement, 1, 10000), file: [], t: 0 } : null,
      pouvoirs: { meteores: duree(meteores), renforts: duree(renforts) }, prochainId: ent(prochainId, 1),
    };
    const coop = lireCoop(m.c);
    const tours = liste(m.t, MAX.tours, lireTour);
    const ennemis = liste(m.e, MAX.ennemis, (a) => lireEnnemi(a, s));
    const projectiles = liste(m.p, MAX.projectiles, lireProjectile);
    const chutes = liste(m.m, MAX.meteores, lireMeteore);
    const groupes = liste(m.g, MAX.renforts, lireGroupe);
    const evenements = liste(m.v, MAX.evenements, (v) => lireEvenement(v, [...tours, ...s.tours])).filter(Boolean);
    const avant = new Map(s.ennemis.map((e) => [e.id, e]));
    const ecoule = etat.temps - s.temps;
    for (const e of ennemis) lier(s, e, avant.get(e.id), ecoule);
    Object.assign(s, etat, { tours, ennemis, projectiles, meteores: chutes, renforts: groupes });
    s.evenements.push(...evenements);
    return { coop };
  } catch (e) {
    if (e instanceof Refus || e instanceof TypeError) return null;
    throw e;
  }
}

// ---------------------------------------------------------------- lissage chez l'invité

const GLISSE = T * 0.8;   // au-delà de cet écart, on saute à la position reçue
const AVANCE_MAX = 0.4;   // secondes de jeu devinées sans nouvelles, pas plus

/** Raccorde un ennemi reçu à ce qui était affiché : sa vitesse se déduit des deux derniers instantanés. */
function lier(s, e, av, ecoule) {
  e.recu = e.but = e.d;     // dernière distance reçue, et distance devinée vers laquelle glisse l'affichage
  e.vitesse = 0;
  e.devine = 0;
  if (!av) return;
  e.vitesse = ecoule > 0.001 ? Math.max(0, Math.min(600, (e.d - av.recu) / ecoule)) : av.vitesse;
  const ecart = e.d - av.d;
  if (Math.abs(ecart) < GLISSE) {   // petit écart : on part de ce qui est à l'écran et on le rattrape
    e.d = av.d;
    e.pas = av.pas;
    placer(s, e);
  }
}

/** Entre deux instantanés, l'invité fait avancer ce qu'il voit de `dt` secondes de jeu. */
export function lisser(s, dt) {
  if (s.fin || !(dt > 0)) return;
  for (const e of s.ennemis) {
    const marche = e.devine < AVANCE_MAX ? e.vitesse * dt : 0;
    e.devine += dt;
    e.but += marche;
    const avant = e.d;
    e.d += Math.max(0, marche + (e.but - e.d - marche) * Math.min(1, dt * 8));
    e.pas += e.d - avant;
    placer(s, e);
  }
  for (const p of s.projectiles) {
    const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy), pas = Math.min(dist, p.vitesse * dt);
    if (dist < 1) continue;
    p.x += (dx / dist) * pas; p.y += (dy / dist) * pas; p.parcours += pas;
  }
  for (const m of s.meteores) m.t = Math.max(0.01, m.t - dt);
  for (const t of s.tours) if (t.tir > 0) t.tir -= dt;
  if (s.compte !== null) s.compte = Math.max(0, s.compte - dt);
  for (const k of Object.keys(s.pouvoirs)) if (s.pouvoirs[k] > 0) s.pouvoirs[k] = Math.max(0, s.pouvoirs[k] - dt);
}
