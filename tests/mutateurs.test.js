// Spec 026, lot 5 : mutateurs et budget fixe (critères 21 à 24).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nouvellePartie, avancer, blesser, poser, ameliorer, vendre, appelerVague, bonusAppel, composition, statsEffectives, revenuTresor, scoreMutateurs } from '../src/sim/partie.js';
import { MUTATEURS, ORDRE_MUTATEURS, bonusMutateurs } from '../src/data/mutateurs.js';
import { statsTour } from '../src/data/tours.js';
import { scoreHall } from '../src/sim/hall.js';
import { progressionVide, enregistrerMutateurs, cleMutateurs, relire, MAX_RECORDS_ALEA } from '../src/sim/progression.js';
import { genererCarte } from '../src/sim/generateur.js';
import { raisonPose } from '../src/sim/partie.js';
import { jouer } from './simulate.js';

const avec = (...mutateurs) => nouvellePartie('prairie', 'normal', { mutateurs });
function caseLibreDe(s) {
  for (let r = 0; r < 16; r++) for (let c = 0; c < 24; c++) if (raisonPose(s, c, r) === null) return [c, r];
  throw new Error('aucune case');
}
function tour(s, sorte = 'archers') {
  const res = poser(s, sorte, ...caseLibreDe(s));
  assert.ok(res.ok);
  return res.tour;
}
/** Un pas après le lancement : le premier ennemi de la vague 1 est là. */
function premierEnnemi(s) {
  appelerVague(s);
  avancer(s);
  return s.ennemis[0];
}

test('la liste et les bonus sont ceux de la spec', () => {
  assert.deepEqual(ORDRE_MUTATEURS.map((m) => MUTATEURS[m].bonus), [20, 15, 20, 25, 10, 30]);
  assert.equal(bonusMutateurs(['brouillard', 'sansRevente', 'brouillard', 'inconnu']), 35);
});

test('sans mutateur rien ne change ; labyrinthe et mode infini les ignorent', () => {
  const s = nouvellePartie('prairie', 'normal');
  assert.deepEqual([s.mutateurs, s.multPortee, s.budgetFixe], [[], 1, false]);
  for (const t of [nouvellePartie('labyrinthe', 'normal', { graine: 3, mutateurs: ['rapides', 'budget'] }), nouvellePartie('prairie', 'normal', { infini: true, mutateurs: ['rapides', 'budget'] })]) {
    assert.deepEqual([t.mutateurs, t.budgetFixe], [[], false]);
  }
});

test('Ennemis rapides : vitesse × 1,3', () => {
  const lent = premierEnnemi(avec()), vite = premierEnnemi(avec('rapides'));
  assert.ok(Math.abs(vite.d / lent.d - 1.3) < 1e-9);
});

test('Sans revente : vendre est refusé', () => {
  const s = avec('sansRevente'), t = tour(s), or = s.or;
  assert.deepEqual(vendre(s, t.id), { ok: false, raison: 'mutateur' });
  assert.deepEqual([s.or, s.tours.length], [or, 1]);
});

test('Brouillard : portée × 0,8, sauf le déplacement des soldats d’une Garnison', () => {
  const s = avec('brouillard');
  s.or = 1000;
  const t = tour(s);
  assert.equal(statsEffectives(s, t).portee, statsTour(t).portee * 0.8);
  const g = { sorte: 'garnison', niveau: 0, x: 0, y: 0 };
  assert.equal(statsEffectives(s, g).portee, 80);
});

test('Boss toutes les 5 vagues : un Ogre en plus aux vagues 5, 10, 15', () => {
  const sans = avec(), s = avec('boss');
  const ogres = (p, n) => (composition(p, n).find((x) => x.sorte === 'ogre') || { nombre: 0 }).nombre;
  for (let n = 1; n <= s.nbVagues; n++) assert.equal(ogres(s, n), ogres(sans, n) + (n % 5 === 0 ? 1 : 0), 'vague ' + n);
  assert.equal(composition(sans, 5).some((x) => x.sorte === 'ogre'), false);   // la carte n’est pas modifiée
});

test('Or ÷ 2, vies × 2 : départ, monstres, bonus d’appel', () => {
  const sans = avec(), s = avec('moitie');
  assert.equal(s.or, Math.round(sans.or / 2));
  assert.deepEqual([s.vies, s.viesDepart], [sans.vies * 2, sans.viesDepart * 2]);
  for (const p of [sans, s]) { p.compte = 20; p.vague = 1; }
  assert.equal(bonusAppel(s), Math.floor(bonusAppel(sans) / 2));
  const gain = (p) => { p.compte = null; p.vague = 0; for (let i = 0; i < 20; i++) { const e = premierEnnemiOuSuivant(p); blesser(p, e, 1e9, 'magique', null); } return p.orGagne; };
  const premierEnnemiOuSuivant = (p) => { if (p.vague === 0) appelerVague(p); while (!p.ennemis.length) avancer(p); return p.ennemis[0]; };
  const a = gain(avec()), b = gain(avec('moitie'));
  assert.ok(Math.abs(b - a / 2) <= 2, `${b} contre ${a}`);
});

test('Budget fixe : or de départ multiplié, puis aucun revenu, revente permise', () => {
  const sans = avec(), s = avec('budget');
  assert.equal(s.or, sans.or * MUTATEURS.budget.orDepart);
  const t = tour(s, 'tresor'), a = tour(s);
  const or = s.or;
  appelerVague(s);
  while (s.lancement || !s.ennemis.length) avancer(s);
  for (const e of [...s.ennemis]) blesser(s, e, 1e9, 'magique', a);
  avancer(s);
  assert.ok(s.payees[1]);
  assert.deepEqual([s.or, s.orGagne, revenuTresor(s, t)], [or, 0, 0]);
  assert.equal(bonusAppel(s), 0);
  appelerVague(s);
  assert.equal(s.or, or);
  assert.ok(vendre(s, a.id).ok && s.or > or);
  assert.ok(ameliorer(s, t.id).ok);
});

test('score : 8 vies, Brouillard et Sans revente = 11 ; le meilleur record est gardé', () => {
  const s = avec('brouillard', 'sansRevente');
  s.vies = 8;
  assert.equal(scoreMutateurs(s), 0);   // pas encore gagnée
  s.fin = 'victoire';
  assert.equal(scoreMutateurs(s), 11);
  let r = enregistrerMutateurs(progressionVide(), 'prairie', 'normal', 11);
  assert.ok(r.record);
  r = enregistrerMutateurs(r.progression, 'prairie', 'normal', 7);
  assert.equal(r.record, false);
  assert.equal(relire(JSON.parse(JSON.stringify(r.progression))).mutateurs.prairie.normal, 11);
});

test('records des cartes aléatoires : par carte, les plus anciens oubliés, ce qui est abîmé ignoré', () => {
  let p = enregistrerMutateurs(progressionVide(), 'desert', 'facile', 5).progression;
  for (let g = 1; g <= MAX_RECORDS_ALEA + 3; g++) p = enregistrerMutateurs(p, genererCarte(g, 'prairie', 20), 'normal', g).progression;
  assert.equal(Object.keys(p.mutateurs).length, MAX_RECORDS_ALEA + 1);
  assert.equal(p.mutateurs[cleMutateurs(genererCarte(1, 'prairie', 20))], undefined);
  assert.equal(relire(p).mutateurs[cleMutateurs(genererCarte(MAX_RECORDS_ALEA + 3, 'prairie', 20))].normal, MAX_RECORDS_ALEA + 3);
  assert.deepEqual(relire({ mutateurs: { lune: { normal: 3 }, prairie: { normal: -1, zzz: 2 } } }).mutateurs, {});
});

test('une partie avec mutateurs n’envoie rien au hall', () => {
  const finie = (...m) => { const s = avec(...m); tour(s).degats = 500; Object.assign(s, { vague: 20, fin: 'victoire' }); return s; };
  assert.ok(scoreHall(finie(), 'prairie').length > 0);
  assert.deepEqual(scoreHall(finie('rapides'), 'prairie'), []);
});

test('équilibre : en Budget fixe, le joueur automatique « posé » gagne la Prairie en Normal', () => {
  const r = jouer({ mutateurs: ['budget'] });
  assert.equal(r.fin, 'victoire');
});
