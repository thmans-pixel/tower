// Spec 026, lot 8 : boss rush (critère 32).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nouvellePartie, avancer, appelerVague, composition, blesser, scoreInfini } from '../src/sim/partie.js';
import { progressionVide, enregistrerBossRush, relire } from '../src/sim/progression.js';
import { scoreHall } from '../src/sim/hall.js';
import { peutDefier } from '../src/sim/course.js';
import { BOSS_RUSH } from '../src/data/bossrush.js';
import { CARTES } from '../src/data/cartes.js';
import { ENNEMIS } from '../src/data/ennemis.js';
import { DIFFICULTES } from '../src/data/difficultes.js';
import { jouer } from './simulate.js';

const ogres = (s, n) => composition(s, n).filter((g) => g.sorte === 'ogre').reduce((a, g) => a + g.nombre, 0);

test('10 manches, chacune avec une escorte et 1 Ogre, 2 à la 5e, 3 à la 10e', () => {
  for (const carte of ['prairie', 'desert', 'montagne']) {
    const s = nouvellePartie(carte, 'normal', { bossRush: true });
    assert.equal(s.nbVagues, 10);
    assert.deepEqual(Array.from({ length: 10 }, (_, i) => ogres(s, i + 1)), [1, 1, 1, 1, 2, 1, 1, 1, 1, 3]);
    for (let n = 1; n <= 10; n++) assert.ok(composition(s, n).some((g) => g.sorte !== 'ogre'), `escorte de la manche ${n}`);
    assert.deepEqual(composition(s, 11), []);
  }
});

test('or de départ multiplié, 25 s entre les manches, ni mutateur ni mode infini', () => {
  const s = nouvellePartie('desert', 'difficile', { bossRush: true, infini: true, mutateurs: ['rapides'] });
  assert.equal(s.or, Math.round(CARTES.desert.orDepart * DIFFICULTES.difficile.or * BOSS_RUSH.or));
  assert.equal(s.compteVague, 25);
  assert.equal(s.infini, false);
  assert.deepEqual(s.mutateurs, []);
  assert.throws(() => nouvellePartie('labyrinthe', 'normal', { bossRush: true }));
});

test('les PV de l’Ogre croissent avec la manche', () => {
  const s = nouvellePartie('prairie', 'normal', { bossRush: true });
  s.vies = 1e9;
  const pv = [];
  appelerVague(s);
  for (let i = 0; i < 60 * 3600 && !s.fin; i++) {
    avancer(s);
    for (const e of [...s.ennemis]) {
      if (e.sorte !== 'ogre') continue;
      pv.push([e.vague, e.pvMax / (ENNEMIS.ogre.pv * s.multPV)]);
      blesser(s, e, 1e12, 'magique', null);
    }
    s.evenements.length = 0;
  }
  assert.equal(pv.length, 13);
  for (const [manche, m] of pv) assert.ok(Math.abs(m - (1 + 0.25 * manche)) < 1e-9);
  assert.equal(s.fin, 'victoire');
  assert.equal(scoreInfini(s), 10);
  assert.deepEqual(scoreHall(s, 'prairie'), []);
  assert.equal(peutDefier(s), false);
});

test('record local : manches puis vies, relu tel quel', () => {
  let p = progressionVide();
  const essai = (m, v) => { const r = enregistrerBossRush(p, 'prairie', 'normal', m, v); p = r.progression; return r.record; };
  assert.equal(essai(0, 0), false);
  assert.equal(essai(4, 0), true);
  assert.equal(essai(3, 20), false);
  assert.equal(essai(10, 5), true);
  assert.equal(essai(10, 4), false);
  assert.equal(essai(10, 8), true);
  assert.deepEqual(relire(JSON.parse(JSON.stringify(p))).bossRush, { prairie: { normal: { manches: 10, vies: 8 } } });
  assert.deepEqual(relire({ bossRush: { prairie: { normal: { manches: 11, vies: 1 } }, lune: {} } }).bossRush, {});
});

test('le joueur automatique : gagne en Facile, va loin en Normal', () => {
  assert.equal(jouer({ bossRush: true, difficulte: 'facile' }).fin, 'victoire');
  assert.ok(jouer({ bossRush: true }).vague >= 8);
});
