// Spec 025, avenant 1 : réglages des tours depuis admin.html (critères 1 à 3 et 6).
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { TOURS, ORDRE_TOURS, statsTour, prixDirect } from '../src/data/tours.js';
import { REGLAGES_TOURS_DEFAUT, appliquerReglagesTours, reglagesToursValides, reglagesToursModifies, differencesTours } from '../src/data/reglages-tours.js';
import { nouvellePartie, poser } from '../src/sim/partie.js';
import { scoreHall } from '../src/sim/hall.js';

afterEach(() => appliquerReglagesTours(REGLAGES_TOURS_DEFAUT));

test('critère 1 : toutes les tours (six d’origine, Poison, Phare) lisent leurs nombres dans les réglages d’origine', () => {
  for (const k of ORDRE_TOURS) {
    for (const c of [`${k}.prix`, `${k}.ameliorations.0`, `${k}.ameliorations.1`, `${k}.niveaux.0.portee`, `${k}.specialisations.a.portee`, `${k}.specialisations.b.portee`]) {
      assert.equal(typeof REGLAGES_TOURS_DEFAUT[c], 'number', c);
    }
  }
  assert.equal(REGLAGES_TOURS_DEFAUT['poison.niveaux.0.poison.dps'], 4);
  assert.equal(REGLAGES_TOURS_DEFAUT['poison.specialisations.b.poison.doses'], 10);
  assert.equal(REGLAGES_TOURS_DEFAUT['archers.ultimes.a.critique.facteur'], 3);
  assert.equal(REGLAGES_TOURS_DEFAUT['canon.prixUltime'], 4000);
  assert.equal(reglagesToursModifies(), false);
  assert.deepEqual(differencesTours(), {});
});

test('critère 1 : appliquer des réglages change TOURS, statsTour et le prix direct ; revenir aux valeurs d’origine les rétablit', () => {
  appliquerReglagesTours({ 'archers.prix': 55, 'archers.niveaux.0.degats': 99, 'archers.ameliorations.1': 100, 'poison.niveaux.0.poison.dps': 6, 'phare.specialisations.b.signal': 0.3 });
  assert.equal(TOURS.archers.prix, 55);
  assert.equal(statsTour({ sorte: 'archers', niveau: 0 }).degats, 99);
  assert.equal(prixDirect('archers'), 55 + 65 + 100);
  assert.equal(statsTour({ sorte: 'poison', niveau: 0 }).poison.dps, 6);
  assert.equal(statsTour({ sorte: 'phare', niveau: 2, variante: 'b' }).signal, 0.3);
  assert.equal(reglagesToursModifies(), true);
  assert.deepEqual(Object.keys(differencesTours()).sort(), ['archers.ameliorations.1', 'archers.niveaux.0.degats', 'archers.prix', 'phare.specialisations.b.signal', 'poison.niveaux.0.poison.dps']);
  appliquerReglagesTours(REGLAGES_TOURS_DEFAUT);
  assert.equal(TOURS.archers.prix, 70);
  assert.equal(statsTour({ sorte: 'archers', niveau: 0 }).degats, 8);
  assert.equal(reglagesToursModifies(), false);
});

test('critère 1 : la partie utilise les nouveaux prix', () => {
  appliquerReglagesTours({ 'canon.prix': 10 });
  const s = nouvellePartie('prairie', 'normal');
  const avant = s.or;
  let c = 0, r = 0;
  outer: for (r = 0; r < 16; r++) for (c = 0; c < 24; c++) if (poser(s, 'canon', c, r).ok) break outer;
  assert.equal(avant - s.or, 10);
});

test('critère 2 : un nombre absurde est rejeté et la valeur d’origine reste', () => {
  const r = reglagesToursValides({
    'archers.prix': -5, 'archers.niveaux.0.degats': NaN, 'archers.niveaux.0.cadence': 0, 'archers.niveaux.1.portee': 1e9,
    'canon.prix': 'beaucoup', 'givre.niveaux.0.ralenti': 3, 'mage.prix': Infinity, 'inconnu.prix': 5, 'baliste.prix': null,
  });
  for (const c of ['archers.prix', 'archers.niveaux.0.degats', 'archers.niveaux.0.cadence', 'archers.niveaux.1.portee', 'canon.prix', 'givre.niveaux.0.ralenti', 'mage.prix', 'baliste.prix']) {
    assert.equal(r[c], REGLAGES_TOURS_DEFAUT[c], c);
  }
  assert.equal(r['inconnu.prix'], undefined);
  for (const brut of [null, undefined, 'x', 5, [1, 2], true]) assert.deepEqual(reglagesToursValides(brut), REGLAGES_TOURS_DEFAUT);
  // un nombre sensé passe ; les compteurs sont arrondis
  const ok = reglagesToursValides({ 'archers.prix': 60.5, 'poison.niveaux.0.poison.doses': 6.4, 'baliste.specialisations.b.salve': 0 });
  assert.equal(ok['archers.prix'], 60.5);
  assert.equal(ok['poison.niveaux.0.poison.doses'], 6);
  assert.equal(ok['baliste.specialisations.b.salve'], REGLAGES_TOURS_DEFAUT['baliste.specialisations.b.salve'], 'zéro carreau : refusé');
});

test('les réglages partiels sont acceptés : le reste garde la valeur d’origine', () => {
  const r = appliquerReglagesTours({ 'mage.prix': 120 });
  assert.equal(r['mage.prix'], 120);
  assert.equal(r['archers.prix'], 70);
});

test('critère 3 : avec des tours modifiées le jeu le sait (rien enregistré, hall fermé) ; sans réglage, le hall fonctionne comme avant', () => {
  const partieGagnee = () => {
    const s = nouvellePartie('prairie', 'normal');
    let c = 0, r = 0;
    outer: for (r = 0; r < 16; r++) for (c = 0; c < 24; c++) if (poser(s, 'archers', c, r).ok) break outer;
    s.tours[0].degats = 99; s.fin = 'victoire'; s.vague = 20;
    return s;
  };
  assert.equal(reglagesToursModifies(), false);
  assert.ok(scoreHall(partieGagnee(), 'prairie').length >= 1);
  appliquerReglagesTours({ 'archers.niveaux.0.degats': 80 });
  assert.equal(reglagesToursModifies(), true);
  assert.deepEqual(scoreHall(partieGagnee(), 'prairie'), [], 'aucun envoi avec des tours modifiées');   // main.js ferme aussi bilanPartie et hallUi.proposer
  appliquerReglagesTours(REGLAGES_TOURS_DEFAUT);
  assert.ok(scoreHall(partieGagnee(), 'prairie').length >= 1, 'les valeurs d’origine rouvrent le hall');
});
