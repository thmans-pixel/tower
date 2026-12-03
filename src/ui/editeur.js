// Écran « Créer une carte » (spec 026, lot 9) : grille où l'on trace le chemin, réglages, code à copier ou à lire.
// Toutes les règles sont dans src/sim/editeur.js.
import { COLS, ROWS } from '../sim/const.js';
import { THEMES, LONGUEURS, CHATEAU, PORTE } from '../sim/generateur.js';
import { prolonger, reculer, refus, carteDessinee, codeCarte, lireCodeCarte, cheminFini, brancheFinie, MESSAGES, GRAINE_MAX, LONGUEUR_MIN, LONGUEUR_MAX } from '../sim/editeur.js';
import { retenirCarte } from '../sim/progression.js';

const $ = (id) => document.getElementById(id);
const NOMS = { prairie: 'Prairie', desert: 'Désert', montagne: 'Montagne' };
const SOLS = { prairie: ['#5c9e3f', '#c8a165'], desert: ['#dcc07a', '#a9763f'], montagne: ['#dfe8f2', '#8d9bb3'] };
const C = 40;   // taille d'une case sur la toile de l'éditeur
const numero = () => 1 + Math.floor(Math.random() * GRAINE_MAX);

export class EditeurUi {
  /** `actions` : progression(), retenir(progression), jouer(carte), son(nom). */
  constructor(actions) {
    this.a = actions;
    this.dessin = { chemin: [], branche: [], theme: 'prairie', nbVagues: 25, graine: numero() };
    this.refuse = null;
    this.survol = null;
    const toile = $('editeur-toile');
    const caseSous = (e) => {
      const r = toile.getBoundingClientRect();
      return [Math.floor(((e.clientX - r.left) / r.width) * COLS), Math.floor(((e.clientY - r.top) / r.height) * ROWS)];
    };
    toile.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      toile.setPointerCapture?.(e.pointerId);
      this.trace = true;
      this.ajouter(...caseSous(e), false);
    });
    toile.addEventListener('pointermove', (e) => {
      const k = caseSous(e);
      if (this.survol && this.survol[0] === k[0] && this.survol[1] === k[1]) return;
      this.survol = k;
      if (this.trace) this.ajouter(...k, true); else this.dessiner();
    });
    for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, () => { this.trace = false; });
    toile.addEventListener('pointerleave', () => { this.survol = null; this.dessiner(); });
    $('b-ed-reculer').onclick = () => this.changer(reculer(this.dessin));
    $('b-ed-vider').onclick = () => this.changer({ ...this.dessin, chemin: [], branche: [], graine: numero() });
    $('b-ed-fermer').onclick = () => { $('editeur').hidden = true; this.a.son('clic'); };
    $('b-ed-jouer').onclick = () => {
      const r = carteDessinee(this.dessin);
      if (!r.ok) return;
      this.garder(r.carte.dessinee.code);
      $('editeur').hidden = true;
      this.a.jouer(r.carte);
    };
    $('b-ed-copier').onclick = async () => {
      const champ = $('ed-code');
      if (!champ.value) return;
      this.garder(champ.value);
      try { await navigator.clipboard.writeText(champ.value); } catch { champ.select(); document.execCommand?.('copy'); }
      $('b-ed-copier').textContent = 'Copié !';
      setTimeout(() => { $('b-ed-copier').textContent = 'Copier'; }, 1500);
      this.recentes();
    };
    $('ed-code').onfocus = (e) => e.target.select();
    const lire = () => this.charger($('ed-code-autre').value);
    $('b-ed-lire').onclick = lire;
    $('ed-code-autre').onkeydown = (e) => { if (e.key === 'Enter') lire(); };
  }

  ouvrir() {
    $('editeur').hidden = false;
    $('ed-code-autre').value = '';
    this.refuse = null;
    this.maj();
    this.recentes();
  }

  garder(code) { this.a.retenir(retenirCarte(this.a.progression(), code)); }

  charger(code) {
    const r = lireCodeCarte(code);
    if (!r.ok) { this.refuse = 'Code illisible : vérifiez qu’il est recopié en entier, sans faute.'; this.a.son('erreur'); this.maj(); return; }
    $('ed-code-autre').value = '';
    this.changer(r.dessin);
    this.garder(r.carte.dessinee.code);
    this.recentes();
  }

  ajouter(c, r, glisse) {
    const res = prolonger(this.dessin, c, r);
    if (res.ok) { this.changer(res.dessin); return; }
    // En glissant, un écart en diagonale ou un retour sur la même case n'est pas une faute.
    if (glisse && (res.raison === 'coupe' || res.raison === 'depart' || res.raison === 'fini')) { this.dessiner(); return; }
    this.refuse = MESSAGES[res.raison];
    this.a.son('erreur');
    this.maj();
  }

  changer(dessin) {
    this.dessin = dessin;
    this.refuse = null;
    this.maj();
  }

  recentes() {
    const zone = $('ed-recentes');
    const l = this.a.progression().cartesCreees.map((code) => lireCodeCarte(code)).filter((r) => r.ok);
    zone.innerHTML = l.length ? '<span class="etiquette">Mes dernières cartes</span>' + l.map((r, i) =>
      `<button class="petit" data-i="${i}">${NOMS[r.dessin.theme]} · ${r.dessin.chemin.length} cases · ${r.dessin.nbVagues} vagues${r.dessin.branche.length ? ' · 2 entrées' : ''}</button>`).join('') : '';
    for (const b of zone.querySelectorAll('button')) b.onclick = () => { this.a.son('clic'); this.changer(l[Number(b.dataset.i)].dessin); };
  }

  maj() {
    const d = this.dessin, raison = refus(d);
    const choix = (zone, valeurs, actif, texte, cle) => {
      $(zone).innerHTML = valeurs.map((v) => `<button data-v="${v}" class="${v === actif ? 'actif' : ''}" aria-pressed="${v === actif}">${texte(v)}</button>`).join('');
      for (const b of $(zone).querySelectorAll('button')) b.onclick = () => { this.a.son('clic'); this.changer({ ...this.dessin, [cle]: cle === 'nbVagues' ? Number(b.dataset.v) : b.dataset.v }); };
    };
    choix('ed-themes', Object.keys(THEMES), d.theme, (v) => NOMS[v], 'theme');
    choix('ed-vagues', LONGUEURS, d.nbVagues, (v) => v + ' vagues', 'nbVagues');
    let aide;
    if (!d.chemin.length) aide = 'Touchez une case du bord gauche, puis glissez jusqu’à la porte du château.';
    else if (!cheminFini(d)) aide = 'Continuez jusqu’à la porte du château.';
    else if (raison === 'court' || raison === 'long') aide = MESSAGES[raison];
    else if (!d.branche.length) aide = 'Carte prête ! Seconde entrée facultative : partez du bord gauche et rejoignez le chemin.';
    else if (!brancheFinie(d)) aide = 'Continuez la seconde entrée jusqu’au premier chemin.';
    else aide = 'Carte prête, avec deux entrées !';
    $('ed-message').textContent = this.refuse || aide;
    $('ed-message').classList.toggle('erreur', !!this.refuse);
    $('ed-longueur').textContent = `Longueur : ${d.chemin.length} case${d.chemin.length > 1 ? 's' : ''} (de ${LONGUEUR_MIN} à ${LONGUEUR_MAX})`;
    $('ed-code').value = raison ? '' : codeCarte(d);
    $('b-ed-jouer').disabled = !!raison;
    $('b-ed-copier').disabled = !!raison;
    $('b-ed-reculer').disabled = !d.chemin.length;
    $('b-ed-vider').disabled = !d.chemin.length;
    this.dessiner();
  }

  dessiner() {
    const g = $('editeur-toile').getContext('2d'), d = this.dessin;
    const [fond, chemin] = SOLS[d.theme];
    g.fillStyle = fond; g.fillRect(0, 0, COLS * C, ROWS * C);
    const carre = (c, r, couleur, marge = 0) => { g.fillStyle = couleur; g.fillRect(c * C + marge, r * C + marge, C - 2 * marge, C - 2 * marge); };
    for (const [c, r] of d.chemin) carre(c, r, chemin);
    for (const [c, r] of d.branche) { carre(c, r, chemin); carre(c, r, 'rgba(60,30,90,.25)', 4); }
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
    for (let c = 1; c < COLS; c++) { g.beginPath(); g.moveTo(c * C + 0.5, 0); g.lineTo(c * C + 0.5, ROWS * C); g.stroke(); }
    for (let r = 1; r < ROWS; r++) { g.beginPath(); g.moveTo(0, r * C + 0.5); g.lineTo(COLS * C, r * C + 0.5); g.stroke(); }
    // Château, porte, départs et dernière case posée.
    g.fillStyle = '#6b6f7a'; g.fillRect(CHATEAU.c * C, CHATEAU.r * C, CHATEAU.l * C, CHATEAU.h * C);
    g.fillStyle = '#fff'; g.font = '700 24px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Château', (CHATEAU.c + CHATEAU.l / 2) * C, (CHATEAU.r + CHATEAU.h / 2) * C);
    g.strokeStyle = '#f2c14e'; g.lineWidth = 4; g.strokeRect(PORTE[0] * C + 3, PORTE[1] * C + 3, C - 6, C - 6);
    if (!d.chemin.length || (cheminFini(d) && !d.branche.length)) {
      g.fillStyle = 'rgba(242,193,78,.3)'; g.fillRect(0, C, C, (ROWS - 2) * C);   // où partir
    }
    for (const liste of [d.chemin, d.branche]) if (liste.length) {
      g.fillStyle = '#e5533d'; g.beginPath(); g.moveTo(8, liste[0][1] * C + 8); g.lineTo(32, liste[0][1] * C + 20); g.lineTo(8, liste[0][1] * C + 32); g.fill();
    }
    const actif = d.branche.length ? (brancheFinie(d) ? null : d.branche) : cheminFini(d) ? null : d.chemin;
    if (actif && actif.length) { const [c, r] = actif[actif.length - 1]; carre(c, r, '#f2c14e', 10); }
    if (this.survol) { const [c, r] = this.survol; g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(c * C + 1, r * C + 1, C - 2, C - 2); }
  }
}
