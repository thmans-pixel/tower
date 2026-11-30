// Spec 025 : réglages de difficulté modifiables (admin.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIFFICULTES, REGLAGES_DEFAUT, appliquerReglages, reglagesValides, reglagesModifies, calculerPrestige } from '../src/data/difficultes.js';
import { nouvellePartie } from '../src/sim/partie.js';

const defaut = () => JSON.parse(JSON.stringify(REGLAGES_DEFAUT));

test('les valeurs par défaut redonnent exactement les chiffres d\'origine', () => {
  appliquerReglages(defaut());
  assert.equal(reglagesModifies(), false);
  assert.deepEqual([DIFFICULTES.facile.pv, DIFFICULTES.normal.vies, DIFFICULTES.difficile.compte], [0.75, 20, 30]);
  assert.deepEqual([DIFFICULTES.prestige1.pv, DIFFICULTES.prestige1.nombre, DIFFICULTES.prestige1.gain, DIFFICULTES.prestige1.vies, DIFFICULTES.prestige1.compte], [2.39, 1.1, 1.25, 9, 29]);
  assert.equal(DIFFICULTES.prestige10.vies, 1);
  assert.equal(DIFFICULTES.prestige10.compte, 20);
});

test('modifier Difficile et la formule change la partie, puis tout se rétablit', () => {
  const r = defaut();
  r.base.difficile.pv = 1.6; r.base.difficile.vies = 8; r.prestige.pvBase = 1.6; r.prestige.pvFacteur = 1.25;
  appliquerReglages(r);
  assert.equal(reglagesModifies(), true);
  const s = nouvellePartie('prairie', 'difficile');
  assert.equal(s.multPV, 1.6);
  assert.equal(s.vies, 8);
  assert.equal(DIFFICULTES.prestige2.pv, Math.round(1.6 * 1.25 ** 2 * 100) / 100);
  appliquerReglages(defaut());
  assert.equal(reglagesModifies(), false);
  assert.equal(nouvellePartie('prairie', 'difficile').multPV, 1.7);
});

test('les réglages illisibles ou absurdes retombent sur les valeurs du dépôt', () => {
  assert.deepEqual(reglagesValides(null), REGLAGES_DEFAUT);
  assert.deepEqual(reglagesValides('x'), REGLAGES_DEFAUT);
  const r = reglagesValides({ base: { normal: { pv: -3, vies: 'beaucoup', or: NaN, compte: 1e9 } }, prestige: { pvFacteur: Infinity } });
  assert.deepEqual(r, REGLAGES_DEFAUT);
  assert.equal(reglagesValides({ base: { facile: { vies: 12.6 } } }).base.facile.vies, 13);
});

test('le calcul d\'un prestige suit la formule', () => {
  const f = { ...REGLAGES_DEFAUT.prestige, pvBase: 2, pvFacteur: 1.5 };
  assert.equal(calculerPrestige(f, 2).pv, 4.5);
  assert.equal(calculerPrestige(f, 20).compte, 20);
});
