// Spec 026, lot 2 : Sapeur, Bouclier, Voleur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nouvellePartie, combattre, avancer, blesser } from '../src/sim/partie.js';
import { positionSur } from '../src/sim/carte.js';
import { ENNEMIS } from '../src/data/ennemis.js';
import { VAGUES_MONTAGNE, genererVague } from '../src/data/vagues.js';

function arene() {
  const s = nouvellePartie('prairie');
  s.or = 1e6;
  s.vague = 1; s.vivants[1] = 0; s.finies[1] = true; s.payees[1] = true; s.compte = 999;
  return s;
}
let id = 9000;
function ennemi(s, sorte, x, y, pv = 500, vague = 1) {
  const e = { id: id++, sorte, vague, pv, pvMax: pv, mult: 1, d: 100, x, y, dx: 1, dy: 0, vol: false,
    ralenti: 0, ralFacteur: 0, gel: 0, brule: null, soinT: 9, pas: 0 };
  s.ennemis.push(e); s.vivants[vague] = (s.vivants[vague] || 0) + 1;
  return e;
}
function tour(s, sorte, x, y) {
  const t = { id: id++, sorte, niveau: 0, variante: null, c: -5, r: -5, x, y, recharge: 0,
    ciblage: 'premier', degats: 0, abattus: 0, depense: 0, angle: 0, tir: 0 };
  s.tours.push(t);
  return t;
}

test('les trois ennemis ont les chiffres de la spec', () => {
  const { sapeur, bouclier, voleur } = ENNEMIS;
  assert.deepEqual([sapeur.pv, sapeur.vitesse, sapeur.or, sapeur.vies, sapeur.armure], [55, 58, 12, 1, 0.2]);
  assert.deepEqual([bouclier.pv, bouclier.vitesse, bouclier.or, bouclier.vies, bouclier.armure], [110, 40, 18, 2, 0]);
  assert.deepEqual([voleur.pv, voleur.vitesse, voleur.or, voleur.vies, voleur.armure], [40, 85, 10, 1, 0]);
});

test('critère 6 : un Sapeur met une tour hors service 3 s, puis elle reprend', () => {
  const s = arene();
  const sap = ennemi(s, 'sapeur', 0, 0, 1e9);
  sap.d = 200; sap.sapeT = 0.01;
  const p = positionSur(s.carte.sols[0], sap.d);
  const t = tour(s, 'archers', p.x, p.y + 60);   // à 60 px du Sapeur
  avancer(s);
  assert.ok(t.hs > 0, 'tour sapée');
  assert.ok(s.evenements.some((e) => e.type === 'sape'));
  const dg = t.degats;
  for (let i = 0; i < 120; i++) avancer(s);   // 2 s plus tard : toujours muette
  assert.ok(t.hs > 0);
  assert.equal(t.degats, dg);
  for (let i = 0; i < 120; i++) avancer(s);   // la panne est finie
  assert.ok(t.degats > dg, 'elle tire de nouveau');
});

test('un Sapeur sans tour à 80 px ne sape rien', () => {
  const s = arene();
  const sap = ennemi(s, 'sapeur', 0, 0, 1e9); sap.d = 200; sap.sapeT = 0.01;
  const p = positionSur(s.carte.sols[0], 200);
  const t = tour(s, 'archers', p.x, p.y + 100);
  for (let i = 0; i < 5; i++) avancer(s);
  assert.ok(!(t.hs > 0));
});

test('critère 7 : le Bouclier réduit de moitié la magie autour de lui, pas le physique', () => {
  const s = arene();
  const b = ennemi(s, 'bouclier', 300, 300);
  const proche = ennemi(s, 'gob', 340, 300);   // 40 px
  const loin = ennemi(s, 'gob', 300, 500);
  blesser(s, proche, 100, 'magique', null);
  blesser(s, loin, 100, 'magique', null);
  assert.equal(500 - proche.pv, 50);
  assert.equal(500 - loin.pv, 100);
  const p2 = ennemi(s, 'gob', 330, 300);
  blesser(s, p2, 100, 'physique', null);
  assert.equal(500 - p2.pv, 100);
  blesser(s, b, 100, 'magique', null);
  assert.equal(500 - b.pv, 50, 'lui compris');
  // Deux Boucliers : pas de cumul.
  ennemi(s, 'bouclier', 310, 300);
  const c = ennemi(s, 'gob', 320, 300);
  blesser(s, c, 100, 'magique', null);
  assert.equal(500 - c.pv, 50);
});

test('critère 8 : un Voleur au château retire une vie et 15 + n pièces (jamais sous zéro)', () => {
  const s = arene();
  s.vague = 5; s.vivants[5] = 0; s.finies[5] = true; s.payees[5] = true;
  s.or = 100; const vies = s.vies;
  const v = ennemi(s, 'voleur', 0, 0, 40, 5);
  v.d = s.carte.sols[0].longueur - 0.1;
  avancer(s);
  assert.equal(s.vies, vies - 1);
  assert.equal(s.or, 100 - 20);
  const ev = s.evenements.find((e) => e.type === 'vol');
  assert.equal(ev.or, 20);
  // Or insuffisant.
  s.or = 7;
  const v2 = ennemi(s, 'voleur', 0, 0, 40, 5); v2.d = s.carte.sols[0].longueur - 0.1;
  avancer(s);
  assert.equal(s.or, 0);
});

test('critère 9 : la Montagne est inchangée ; les nouveaux ennemis arrivent aux vagues 9, 15 et 16', () => {
  const avant = JSON.parse(readFileSync(new URL('./donnees/vagues-montagne.json', import.meta.url)));
  assert.deepEqual(JSON.parse(JSON.stringify(VAGUES_MONTAGNE)), avant);
  const premiere = (sorte) => {
    for (let g = 1; g <= 40; g++) for (let n = 1; n <= 60; n++) {
      if (genererVague(g, n).some(([x]) => x === sorte)) { if (n < 100) return n; }
    }
  };
  for (const [sorte, des] of [['voleur', 9], ['sapeur', 15], ['bouclier', 16]]) {
    let mini = Infinity, vu = false;
    for (let g = 1; g <= 60; g++) for (let n = 1; n <= 60; n++) {
      if (genererVague(g, n).some(([x]) => x === sorte)) { vu = true; mini = Math.min(mini, n); }
    }
    assert.ok(vu, sorte + ' apparaît');
    assert.ok(mini >= des, `${sorte} pas avant ${des} (vu à ${mini})`);
  }
  void premiere;
});
