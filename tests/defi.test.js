import test from 'node:test';
import assert from 'node:assert/strict';
import { defiDeLaSemaine, nouvellePartieDefi, semaineISO, scoreDefi, FORME_SEMAINE } from '../src/sim/defi.js';
import { poser, poserEvoluee, raisonPose, peutPoser, avancer, appelerVague } from '../src/sim/partie.js';
import { scoreHall } from '../src/sim/hall.js';
import { enregistrerDefi, progressionVide, relire } from '../src/sim/progression.js';
import { ORDRE_TOURS } from '../src/data/tours.js';
import { COLS, ROWS } from '../src/sim/const.js';

const resume = (d) => JSON.stringify([d.theme, d.graine, d.mutateurs, d.tours, d.carte.chemins, d.carte.vagues]);
const semaines = Array.from({ length: 53 * 2 }, (_, i) => semaineISO(2026, 1, 5 + 7 * i));

test('semaine ISO d’une date, changements d’année compris', () => {
  assert.equal(semaineISO(2026, 12, 3), '2026-S49');
  assert.equal(semaineISO(2026, 12, 31), '2026-S53');
  assert.equal(semaineISO(2027, 1, 3), '2026-S53');
  assert.equal(semaineISO(2027, 1, 4), '2027-S01');
  assert.equal(semaineISO(2024, 12, 30), '2025-S01');
  for (const s of semaines) assert.match(s, FORME_SEMAINE);
});

test('critère 25 : même semaine, même défi ; deux semaines voisines, deux défis différents', () => {
  assert.equal(resume(defiDeLaSemaine('2026-S49')), resume(defiDeLaSemaine('2026-S49')));
  let avant = null;
  for (const s of semaines) {
    const d = defiDeLaSemaine(s);
    if (avant) { assert.notEqual(d.graine, avant.graine, s); assert.notEqual(d.theme, avant.theme, s); }
    avant = d;
  }
  assert.throws(() => defiDeLaSemaine('2026-49'));
});

test('règles : Normal, 20 vagues, 2 ou 3 tours dont Mage ou Tempête, 1 ou 2 mutateurs compatibles', () => {
  for (const s of semaines) {
    const d = defiDeLaSemaine(s);
    assert.equal(d.difficulte, 'normal');
    assert.equal(d.carte.vagues.length, 20);
    assert.ok(d.tours.length === 2 || d.tours.length === 3, s);
    assert.equal(new Set(d.tours).size, d.tours.length);
    assert.ok(d.tours.includes('mage') || d.tours.includes('tempete'), s);
    assert.ok(d.mutateurs.length === 1 || d.mutateurs.length === 2, s);
    assert.ok(!(d.mutateurs.includes('budget') && d.mutateurs.includes('moitie')), s);
    assert.ok(!(d.mutateurs.includes('budget') && d.tours.includes('tresor')), s);
  }
});

test('critère 26 : une tour non permise est refusée', () => {
  const s = nouvellePartieDefi('2026-S49');
  assert.equal(s.defi, '2026-S49');
  assert.deepEqual(s.mutateurs, defiDeLaSemaine('2026-S49').mutateurs);
  const refusee = ORDRE_TOURS.find((t) => !s.toursPermises.includes(t));
  s.or = 10000;
  let libre = null;
  for (let c = 0; c < COLS && !libre; c++) for (let r = 0; r < ROWS && !libre; r++) if (peutPoser(s, c, r)) libre = [c, r];
  assert.equal(raisonPose(s, ...libre, 1, refusee), 'interdite');
  assert.deepEqual(poser(s, refusee, ...libre), { ok: false, raison: 'interdite' });
  assert.deepEqual(poserEvoluee(s, refusee, ...libre, 'a'), { ok: false, raison: 'interdite' });
  assert.equal(s.tours.length, 0);
  assert.equal(poser(s, s.toursPermises[0], ...libre).ok, true);
});

test('score et envoi : vagues × 100 + vies, classement « defi » seulement', () => {
  const s = nouvellePartieDefi('2026-S49');
  assert.deepEqual(scoreHall(s, s.carte.def), []);   // pas fini
  s.payees = { 1: true, 2: true, 3: true }; s.vague = 4; s.vies = 0; s.fin = 'defaite';
  assert.equal(scoreDefi(s), 300);
  assert.deepEqual(scoreHall(s, s.carte.def), [{ classement: 'defi', carte: '2026-S49', valeur: 300 }]);
  s.payees = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, true])); s.vies = 7; s.fin = 'victoire';
  assert.equal(scoreDefi(s), 2007);
});

test('une partie sans tour se termine et donne un score', () => {
  const s = nouvellePartieDefi('2026-S49');
  appelerVague(s);
  for (let i = 0; i < 60 * 1500 && !s.fin; i++) { avancer(s); s.evenements.length = 0; }
  assert.equal(s.fin, 'defaite');
  assert.ok(scoreDefi(s) >= 0 && scoreDefi(s) <= 2040);
});

test('record local : le meilleur compte, huit semaines gardées, relecture stricte', () => {
  let p = progressionVide();
  let r = enregistrerDefi(p, '2026-S49', 500);
  assert.equal(r.record, true);
  assert.equal(enregistrerDefi(r.progression, '2026-S49', 400).record, false);
  p = r.progression;
  for (const s of semaines.slice(0, 12)) p = enregistrerDefi(p, s, 100).progression;
  assert.equal(Object.keys(p.defi).length, 8);
  assert.equal(p.defi['2026-S49'], 500);
  assert.deepEqual(relire({ defi: { '2026-S49': 12, toto: 4, '2026-S48': -1 } }).defi, { '2026-S49': 12 });
});
