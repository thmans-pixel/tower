// Barres, panneau de tour, écrans : tout le texte à l'écran. Ne touche pas à l'état : les boutons appellent les
// fonctions passées par main.js.
import { BOSS_RUSH } from '../data/bossrush.js';
import { TOURS, ORDRE_TOURS, CIBLAGES, statsTour, prixDirect } from '../data/tours.js';
import { ENNEMIS, VOIENT_INVISIBLE } from '../data/ennemis.js';
import { T, W, COLS, ROWS } from '../sim/const.js';
import { composition, peutAppeler, bonusAppel, prixAmelioration, prixRevente, statsEffectives, enVague, magePres, revenuTresor, scoreMutateurs, tourPermise } from '../sim/partie.js';
import { spriteTour } from '../render/sprites.js';
import { spriteMur } from '../render/labyrinthe.js';
import { LABYRINTHE, ZONES } from '../data/labyrinthe.js';
import { etiquetteRang } from './clavier.js';
import { POUVOIRS, ORDRE_POUVOIRS } from '../data/pouvoirs.js';
import { ficheTour, fichePouvoir, encadreNiveau2, ficheSpecialisation } from './fiches.js';
import { DIFFICULTES, ORDRE_DIFFICULTES, ORDRE_PRESTIGES, estPrestige } from '../data/difficultes.js';
import { estDebloquee, meilleuresEtoiles, infiniJouable, aleatoireOuvert, difficulteOuverte, cleMutateurs, ORDRE_CARTES } from '../sim/progression.js';
import { MUTATEURS, ORDRE_MUTATEURS, bonusMutateurs } from '../data/mutateurs.js';
import { scoreDefi } from '../sim/defi.js';
import { THEMES, LONGUEURS } from '../sim/generateur.js';
import { codeProgression, lireCode } from '../sim/transfert.js';
import { CARTES } from '../data/cartes.js';
import { scoreInfini, classement, populationLabyrinthe } from '../sim/partie.js';
import { TALENTS, POUVOIRS_TOUR } from '../data/talents.js';
import { etoiles, couronnesRestantes, xpRestante, pointsLibres } from '../sim/talents.js';

const $ = (id) => document.getElementById(id);
const nb = (n) => Math.round(n).toLocaleString('fr-FR');
const dec = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d });
/** Pouvoir actif d'une tour de niveau 3 ou plus (spec 026, lot 4) : bouton avec recharge, touche A. */
function fichePouvoirTour(t, ui) {
  const p = POUVOIRS_TOUR[t.sorte];
  if (!p || t.aRetirer) return '';
  if (t.niveau < 2) return `<div class="encadre"><div class="etiquette">Pouvoir : ${p.nom}</div><p>${p.resume}. Disponible au niveau 3.</p></div>`;
  const attente = t.pouvoirT > 0;
  const vise = ui.viseTour === t.id;
  const texte = attente ? `${p.nom} · ${Math.ceil(t.pouvoirT)} s` : vise ? 'Cliquez sur la carte…' : `${p.nom} · prêt`;
  return `<div class="encadre"><div class="etiquette">Pouvoir actif · touche A</div><p>${p.description} Recharge ${p.recharge} s.</p></div>
    <button class="action pouvoir-tour${vise ? ' actif' : ''}" data-act="pouvoir" ${attente ? 'disabled' : ''}>${texte}</button>`;
}

/** Talents d'une tour : trois choix, deux au plus, un point à 20 puis 60 d'expérience. */
function ficheTalents(t) {
  const liste = TALENTS[t.sorte];
  if (!liste || t.aRetirer) return '';
  const libres = pointsLibres(t), pris = t.talents || [];
  return `<div class="etiquette">Talents${libres ? ` · ${libres} point${libres > 1 ? 's' : ''} à dépenser` : ''}</div><div class="talents">` +
    liste.map((x) => `<button class="talent${pris.includes(x.id) ? ' pris' : ''}" data-act="talent" data-talent="${x.id}" ${pris.includes(x.id) || !libres ? 'disabled' : ''}>
      <b>${pris.includes(x.id) ? '✔ ' : ''}${x.nom}</b><small>${x.description}</small></button>`).join('') + '</div>';
}

/** Ce que contient une progression, en une phrase. */
function resumeProgression(p) {
  const cartes = ORDRE_CARTES.filter((c) => p.debloquees.includes(c)).map((c) => CARTES[c].nom).join(', ');
  const etoiles = Object.values(p.etoiles).reduce((t, e) => t + Object.values(e).reduce((a, b) => a + b, 0), 0);
  const records = ORDRE_CARTES.filter((c) => p.infini[c]).map((c) => `${CARTES[c].nom} ${p.infini[c]}`);
  const alea = Object.values(p.aleatoires).reduce((a, b) => a + b, 0);
  const laby = ORDRE_DIFFICULTES.filter((d) => (p.labyrinthe || {})[d]).map((d) => `${DIFFICULTES[d].nom} ${p.labyrinthe[d]} vagues`);
  return [`cartes ouvertes : ${cartes}`, `${etoiles} étoile${etoiles > 1 ? 's' : ''}`,
    records.length ? `records du mode infini : ${records.join(', ')}` : '',
    alea ? `${alea} carte${alea > 1 ? 's' : ''} aléatoire${alea > 1 ? 's' : ''} gagnée${alea > 1 ? 's' : ''}` : '',
    laby.length ? `records du labyrinthe : ${laby.join(', ')}` : ''].filter(Boolean).join(' · ') + '.';
}

/** Fiche du mur (boutique du labyrinthe). */
const ficheMur = (or) => `<h4>Mur <span class="prix${or !== null && or < LABYRINTHE.prixMur ? ' manque' : ''}">${LABYRINTHE.prixMur} or</span></h4>
  <p>Ferme une case : les monstres doivent le contourner. Il ne tire pas. Dessinez votre labyrinthe avec, sans jamais boucher tout le passage.</p>
  <ul class="specs"><li>Revendu au prix plein.</li><li>Glissez la souris enfoncée pour tracer une ligne ; recliquez sur un mur pour le retirer.</li>
  <li>Pendant une vague, il est seulement prévu : il sera bâti à la fin.</li></ul>`;

const COUL = { gob: '#5fae3a', loup: '#8c8f99', orc: '#9aa3ad', bat: '#6d5585', cham: '#9b5fc0', slime: '#8be04e', slime_petit: '#8be04e', golem: '#7f8288', spectre: '#cfe3f0', sapeur: '#e8c13a', bouclier: '#3a6fc4', voleur: '#3b3350', ogre: '#c0392b' };

const rangDe = (s, t) => classement(s).find((x) => x.id === t.id).rang;

/** Meilleur score avec mutateurs d'une carte (spec 026) : affiché s'il existe, ou dès que des mutateurs sont cochés. */
function recordMutateurs(prog, carte, difficulte, choisis) {
  const n = ((prog.mutateurs || {})[cleMutateurs(carte)] || {})[difficulte];
  return n || choisis.length ? `<span class="record">Record mutateurs : ${n || 'aucun'}</span>` : '';
}

function recordBossRush(prog, carte, difficulte) {
  const x = ((prog.bossRush || {})[carte] || {})[difficulte];
  return `<span class="record">Record : ${x ? `${x.manches} manche${x.manches > 1 ? 's' : ''}${x.vies ? ` · ${x.vies} vies` : ''}` : 'aucun'}</span>`;
}

export class Interface {
  constructor(actions) {
    this.a = actions;
    this.cache = {};
    this.signature = '';
    // Fiche au survol (spec 008) : bouton survolé à la souris ; sur écran tactile, la tour choisie.
    this.survol = null;
    this.tactile = false;
    this.sigFiche = '';
    document.addEventListener('pointerdown', (e) => { this.tactile = e.pointerType !== 'mouse'; }, true);
    this.creerBoutique();
    this.creerPouvoirs();
    $('appel').onclick = () => actions.appel();
    $('b-pause').onclick = () => actions.pause();
    // Menu ☰ du téléphone (spec 015) : les commandes du haut dans une liste déroulante.
    const nav = document.querySelector('.commandes');
    $('b-plus').onclick = (e) => { e.stopPropagation(); nav.classList.toggle('ouvert'); $('b-plus').setAttribute('aria-expanded', String(nav.classList.contains('ouvert'))); };
    nav.addEventListener('click', (e) => { if (e.target.closest('button') && e.target.id !== 'b-son') nav.classList.remove('ouvert'); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.commandes')) nav.classList.remove('ouvert'); });
    $('b-vitesse').onclick = () => actions.vitesse();
    // Réglages du son (spec 014) : deux curseurs et une coupure générale.
    const boite = $('reglages-son');
    $('b-son').onclick = (e) => {
      e.stopPropagation();
      boite.hidden = !boite.hidden;
      $('b-son').setAttribute('aria-expanded', String(!boite.hidden));
      const v = actions.volumes();
      $('vol-musique').value = Math.round(v.musique * 100);
      $('vol-effets').value = Math.round(v.effets * 100);
    };
    boite.onclick = (e) => e.stopPropagation();
    document.addEventListener('click', () => { boite.hidden = true; $('b-son').setAttribute('aria-expanded', 'false'); });
    $('vol-musique').oninput = (e) => actions.volume('musique', e.target.value / 100);
    $('vol-effets').oninput = (e) => actions.volume('effets', e.target.value / 100);
    $('vol-effets').onchange = () => actions.essaiSon();
    $('b-muet').onclick = () => actions.son();
    $('b-effets').onclick = () => actions.effets();
    $('b-barres').onclick = () => actions.barres();
    $('b-classement').onclick = () => actions.classement();
    $('classement').onclick = (e) => { const l = e.target.closest('[data-tour]'); if (l) actions.choisirTour(Number(l.dataset.tour)); };
    $('b-recommencer').onclick = () => actions.recommencer();
    $('b-menu').onclick = () => actions.menu();
    $('b-jouer').onclick = () => actions.ecran('cartes');
    $('b-retour').onclick = () => actions.ecran('titre');
    $('case-enfant').onchange = (e) => actions.enfant(e.target.checked);
    $('b-effacer').onclick = () => this.question('Effacer toute la progression (cartes débloquées, étoiles, scores) ?', () => actions.effacer());
    $('b-rejouer').onclick = () => actions.rejouer();
    $('b-vivaldi').onclick = () => actions.vivaldi();
    $('b-fin-cartes').onclick = () => actions.ecran('cartes');
    $('b-non').onclick = () => { $('question').hidden = true; };
    this.preparerTransfert(actions);
    $('panneau').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'fermer') actions.deselectionner();
      else if (act === 'ameliorer') actions.ameliorer(b.dataset.variante);
      else if (act === 'vendre') actions.vendre();
      else if (act === 'annuler-vente') actions.annulerVente();
      else if (act === 'cibler') actions.cibler(b.dataset.mode);
      else if (act === 'deplacer') actions.deplacer();
      else if (act === 'talent') actions.talent(b.dataset.talent);
      else if (act === 'pouvoir') actions.pouvoirTour();
    });
  }

  creerBoutique() {
    const zone = $('boutique');
    zone.innerHTML = ORDRE_TOURS.map((s, i) => {
      const d = TOURS[s];
      return `<button class="outil" data-sorte="${s}" aria-label="${d.nom}, ${d.prix} or, touche ${etiquetteRang(i + 1)}">
        <img alt="" src="${spriteTour(s, 0).toDataURL()}">
        <span class="nom">${d.nom}</span>
        <span class="prix"><i class="ico piece"></i>${d.prix}</span>
        <kbd>${etiquetteRang(i + 1)}</kbd><span class="serie">en série</span></button>`;
    }).join('') + `<button class="outil" data-sorte="mur" hidden aria-label="Mur, ${LABYRINTHE.prixMur} or, touche B">
        <img alt="" src="${spriteMur().toDataURL()}">
        <span class="nom">Mur</span>
        <span class="prix"><i class="ico piece"></i>${LABYRINTHE.prixMur}</span>
        <kbd>B</kbd></button>` + `<div class="niveau-pose" role="group" aria-label="Niveau de pose">
        <button data-niv="1" class="actif" title="Poser une tour de niveau 1">Niveau 1</button>
        <button data-niv="a" title="Acheter d’un coup une tour de niveau 3, première spécialisation">Niv. 3 · A</button>
        <button data-niv="b" title="Acheter d’un coup une tour de niveau 3, seconde spécialisation">Niv. 3 · B</button></div>` + '<button id="b-serie" class="serie-mobile" hidden aria-label="Poser plusieurs fois la même tour">×n</button>';
    zone.querySelector('.niveau-pose').addEventListener('click', (e) => { const b = e.target.closest('button[data-niv]'); if (b) this.a.niveauPose(b.dataset.niv); });
    $('b-serie').onclick = (e) => { e.stopPropagation(); if (this.choisie) this.a.verrouiller(this.choisie); };
    // Appui long (tablette) : verrouille la tour pour en poser plusieurs à la suite ; un nouvel appui long la libère.
    let minuteur = null, appuiLong = false;
    zone.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.outil');
      if (!b) return;
      appuiLong = false;
      // Sur téléphone (spec 015), l'appui long ouvre la fiche de la tour ; ailleurs, il verrouille la pose en série.
      minuteur = setTimeout(() => {
        appuiLong = true;
        if (document.body.classList.contains('mobile')) this.ouvrirFiche(b.dataset.sorte);
        else if (b.dataset.sorte !== 'mur') this.a.verrouiller(b.dataset.sorte);   // le mur se pose toujours en série
      }, 500);
    });
    for (const fin of ['pointerup', 'pointerleave', 'pointercancel']) zone.addEventListener(fin, () => clearTimeout(minuteur));
    zone.addEventListener('contextmenu', (e) => { if (e.target.closest('.outil')) e.preventDefault(); });
    this.survolable('.outil', (b) => ({ cle: 't:' + b.dataset.sorte, b }));
    zone.addEventListener('click', (e) => {
      const b = e.target.closest('.outil');
      if (!b) return;
      if (appuiLong) { appuiLong = false; return; }
      this.a.construire(b.dataset.sorte);
    });
  }

  creerPouvoirs() {
    const zone = $('pouvoirs');
    zone.innerHTML = ORDRE_POUVOIRS.map((n, k) => {
      const p = POUVOIRS[n];
      const touches = p.touche.toUpperCase();
      return `<button class="pouvoir" data-pouvoir="${n}" aria-label="${p.nom}, touches ${touches}">
        <b>${p.nom}</b><span class="etat">Prêt</span><kbd>${touches}</kbd><i class="charge"></i></button>`;
    }).join('');
    this.survolable('.pouvoir', (b) => ({ cle: 'p:' + b.dataset.pouvoir, b }));
    zone.addEventListener('click', (e) => {
      const b = e.target.closest('.pouvoir');
      if (b) this.a.pouvoir(b.dataset.pouvoir);
    });
  }

  /** Labyrinthe : bulle d'aide au-dessus de la case (c, r), ou cachée si `info` est vide. */
  majAide(info, k) {
    const b = $('aide-case');
    const sig = info ? k.c + ',' + k.r : '';
    if (sig === this.sigAide) return;
    this.sigAide = sig;
    b.hidden = !info;
    if (!info) return;
    b.innerHTML = `<b>${info.titre}</b>${info.pour ? `<small>${info.pour}</small>` : ''}<span>${info.texte}</span>`;
    // Centrée sur la case sans sortir de la carte ; près du haut, la bulle passe sous la case.
    const cadre = b.parentElement, demi = (b.offsetWidth / 2 / cadre.clientWidth) * 100 + 1;
    b.style.left = Math.max(demi, Math.min(100 - demi, ((k.c + 0.5) / COLS) * 100)) + '%';
    const dessous = (k.r / ROWS) * cadre.clientHeight < b.offsetHeight + 14;
    b.classList.toggle('dessous', dessous);
    b.style.top = ((dessous ? k.r + 1 : k.r) / ROWS * 100) + '%';
  }

  /** Survol à la souris d'un bouton du bas : retient lequel, la fiche suit à la prochaine image. */
  survolable(selecteur, quoi) {
    for (const b of document.querySelectorAll(selecteur)) {
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.survol = quoi(b); });
      b.addEventListener('pointerleave', () => { if (this.survol?.b === b) this.survol = null; });
    }
  }

  /** Fiche d'une tour en feuille au bas de l'écran (téléphone, appui long sur son icône). */
  ouvrirFiche(sorte) {
    const f = $('fiche');
    this.ficheOuverte = true;
    f.innerHTML = '<button class="fermer" aria-label="Fermer">✖</button>' + (sorte === 'mur' ? ficheMur(this.or ?? null) : ficheTour(sorte, '', this.or ?? null).replace(/<div class="touches">.*?<\/div>/s, ''));
    f.classList.add('feuille');
    f.style.left = ''; f.style.bottom = '';
    f.hidden = false;
    f.querySelector('.fermer').onclick = () => this.fermerFiche();
  }

  fermerFiche() {
    const f = $('fiche');
    this.ficheOuverte = false;
    f.classList.remove('feuille');
    f.hidden = true;
    this.sigFiche = '';
  }

  /** Fiche au-dessus du bouton survolé (ou de la tour choisie au toucher), redessinée seulement si elle change. */
  majFiche(s, ui) {
    const f = $('fiche');
    this.or = s ? s.or : null;
    this.choisie = ui.construction;
    const bs = $('b-serie');   // bouton ×n du téléphone : visible quand une tour est choisie
    if (bs) { bs.hidden = !ui.construction || ui.construction === 'mur';   // le mur se pose toujours en série
      bs.classList.toggle('actif', !!ui.construction && ui.verrou === ui.construction); }
    if (this.ficheOuverte) return;
    let v = this.survol;
    // Sur écran tactile, pas de fiche au choix d'une tour : sur un téléphone elle couvrait la carte et empêchait de bâtir.
    if (!v || !v.b) { if (!f.hidden) { f.hidden = true; this.sigFiche = ''; } return; }
    const [genre, nom] = v.cle.split(':');
    const direct = genre === 't' && ui.niveauPose !== '1';
    const prix = nom === 'mur' ? LABYRINTHE.prixMur : genre === 't' ? (direct ? prixDirect(nom) : TOURS[nom].prix) : 0;
    const manque = genre === 't' && s ? Math.max(0, prix - s.or) : 0;
    const sig = v.cle + '|' + manque + '|' + ui.niveauPose;
    if (sig !== this.sigFiche) {
      this.sigFiche = sig;
      if (nom === 'mur') f.innerHTML = ficheMur(s ? s.or : null);
      else if (genre === 't') f.innerHTML = ficheTour(nom, etiquetteRang(ORDRE_TOURS.indexOf(nom) + 1), s ? s.or : null) + (direct ? `<div class="encadre"><div class="etiquette">Pose directe</div><p>Niveau 3 : ${TOURS[nom].specialisations[ui.niveauPose].nom}, ${prix} or d’un coup${s && s.labyrinthe ? ' · 3 places de population' : ''}.</p></div>` : '');
      else {
        f.innerHTML = fichePouvoir(nom, POUVOIRS[nom].touche.toUpperCase());
      }
      f.hidden = false;
      // Au-dessus du bouton, sans sortir de l'écran.
      const r = v.b.getBoundingClientRect();
      const l = f.offsetWidth;
      f.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - l - 8, r.left + r.width / 2 - l / 2))) + 'px';
      f.style.bottom = Math.round(window.innerHeight - r.top + 8) + 'px';
    }
  }

  /** Icônes de la boutique : modèles de Blender (niveau 1) quand le pack est chargé. */
  iconesModeles(modeles) {
    for (const img of document.querySelectorAll('.outil img')) {
      const m = modeles.tours['tour_' + img.closest('.outil').dataset.sorte + '_1'];
      if (m) img.src = m.img.src;
    }
  }

  montrerEcran(nom) {
    $('ecran-titre').hidden = nom !== 'titre';
    $('ecran-cartes').hidden = nom !== 'cartes';
    $('editeur').hidden = true;
    $('course').hidden = true;
    $('fin').hidden = true; $('question').hidden = true;   // aussi en entrant en jeu : « Rejouer » ne doit pas laisser le voile de fin
  }

  /** Écran des cartes : difficulté, puis une carte par case, avec ses étoiles ou son cadenas. */
  /** `mode` : 'campagne', 'aleatoire', 'infini' ou 'bossrush' ; `alea` : réglages et vignette de la carte aléatoire. */
  listeCartes(cartes, vignette, prog, mode = 'campagne', alea = null, laby = null, mutateurs = [], defi = null, deux = null) {
    this.listeMutateurs(mode, mutateurs);
    if (deux !== null) $('bloc-mutateurs').hidden = true;   // à deux : mutateurs au lot 5
    $('bandeau-deux').hidden = deux === null;
    $('bandeau-deux').textContent = deux === null ? '' : `À deux avec « ${deux} » : choisissez la carte.`;
    const diff = prog.difficulte;
    $('case-enfant').checked = !!prog.enfant;
    const infini = mode === 'infini', rush = mode === 'bossrush';
    const modes = $('choix-mode');
    const offerts = [['campagne', 'Campagne', 'cartes à gagner'],
      ...(aleatoireOuvert(prog) ? [['aleatoire', 'Carte aléatoire', 'un chemin neuf'], ['defi', 'Défi de la semaine', 'le même pour tous']] : []),
      ...(prog.infiniOuvert ? [['infini', 'Mode infini', 'vagues sans fin'], ['bossrush', 'Boss rush', `${BOSS_RUSH.manches} manches d’Ogres`]] : []),
      ['labyrinthe', 'Labyrinthe', 'votre parcours']].filter(([m]) => deux === null || m === 'campagne' || m === 'aleatoire');
    modes.hidden = offerts.length < 2;
    modes.innerHTML = offerts.map(([m, nom, sous]) =>
      `<button data-mode="${m}" class="${m === mode ? 'actif' : ''}" aria-pressed="${m === mode}">${nom}<small>${sous}</small></button>`).join('');
    for (const b of modes.querySelectorAll('button')) b.onclick = () => this.a.mode(b.dataset.mode);
    // Facile, Normal, Difficile, puis les prestiges ouverts et le prochain, grisé (spec 022).
    const offertes = [...ORDRE_DIFFICULTES, ...ORDRE_PRESTIGES.filter((d) => difficulteOuverte(prog, d) || difficulteOuverte(prog, ORDRE_PRESTIGES[ORDRE_PRESTIGES.indexOf(d) - 1] || 'normal'))];
    $('choix-difficulte').innerHTML = offertes.map((d) => {
      const x = DIFFICULTES[d], ouverte = difficulteOuverte(prog, d);
      const sous = x.prestige ? `${x.vies} vies · PV ×${x.pv} · monstres ×${x.nombre}` : `${x.vies} vies`;
      return `<button data-diff="${d}" class="${d === diff ? 'actif' : ''}${x.prestige ? ' prestige' : ''}" aria-pressed="${d === diff}"${ouverte ? '' : ' disabled'}>${ouverte ? '' : '🔒 '}${x.nom}<small>${ouverte ? sous : x.prestige === 1 ? 'gagnez en Difficile' : 'gagnez le prestige précédent'}</small></button>`;
    }).join('');
    for (const b of $('choix-difficulte').querySelectorAll('button')) b.onclick = () => this.a.difficulte(b.dataset.diff);
    $('choix-difficulte').hidden = mode === 'defi';
    const zone = $('liste-cartes');
    zone.innerHTML = '';
    if (mode === 'defi' && defi) { this.ecranDefi(zone, prog, defi); return; }
    if (mode === 'aleatoire' && alea) { this.ecranAleatoire(zone, prog, alea, mutateurs); return; }
    if (mode === 'labyrinthe' && laby) { this.ecranLabyrinthe(zone, prog, laby); return; }
    const etoiles = (n) => '<span class="etoiles">' + [1, 2, 3].map((i) => (i <= n ? '★' : '<span class="eteinte">★</span>')).join('') + '</span>';
    for (const id of ORDRE_CARTES) {
      const c = cartes[id];
      const ouverte = infini || rush ? infiniJouable(prog, id) : estDebloquee(prog, id);
      const jouable = ouverte && c.ouverte;
      const b = document.createElement('button');
      b.className = 'carte-choix';
      b.disabled = !jouable;
      if (jouable && vignette) { const v = vignette(id); if (v) b.appendChild(v); }
      else b.insertAdjacentHTML('beforeend', `<div class="vide">${ouverte ? 'Bientôt' : 'Verrouillée'}</div>`);
      const texte = !c.ouverte ? 'Carte à venir.'
        : !ouverte ? (infini || rush ? 'Gagnez cette carte pour l’ouvrir ici.' : 'Gagnez la carte précédente pour l’ouvrir.')
          : infini ? 'Des vagues sans fin, de plus en plus fortes.' : rush ? `${BOSS_RUSH.manches} manches, au moins un Ogre à chacune. Or de départ × ${BOSS_RUSH.or}.` : `${c.resume} ${c.vagues.length} vagues.`;
      const note = !jouable ? '' : rush ? recordBossRush(prog, id, diff) : infini ? `<span class="record">Record : ${prog.infini[id] ? prog.infini[id] + ' vagues' : 'aucun'}</span>` : etoiles(meilleuresEtoiles(prog, id, diff));
      const mut = jouable && !infini && !rush ? recordMutateurs(prog, id, diff, mutateurs) : '';
      b.insertAdjacentHTML('beforeend', `<b>${c.nom}</b>${note}${mut}<span>${texte}</span>`);
      if (jouable) b.onclick = () => this.a.carte(id);
      zone.appendChild(b);
    }
  }

  /** Mutateurs (spec 026, lot 5) : un bouton qui ouvre les cases à cocher, en campagne et sur les cartes aléatoires. */
  listeMutateurs(mode, choisis) {
    const bloc = $('bloc-mutateurs'), b = $('b-mutateurs'), liste = $('liste-mutateurs');
    bloc.hidden = mode !== 'campagne' && mode !== 'aleatoire';
    b.textContent = choisis.length ? `Mutateurs : ${choisis.length} · score + ${bonusMutateurs(choisis)} %` : 'Mutateurs';
    b.classList.toggle('actif', !!choisis.length);
    b.onclick = () => { liste.hidden = !liste.hidden; b.setAttribute('aria-expanded', String(!liste.hidden)); };
    liste.innerHTML = ORDRE_MUTATEURS.map((m) => {
      const x = MUTATEURS[m];
      return `<label><input type="checkbox" data-mutateur="${m}"${choisis.includes(m) ? ' checked' : ''}><span><b>${x.nom} · + ${x.bonus} %</b><small>${x.effet}</small></span></label>`;
    }).join('');
    for (const c of liste.querySelectorAll('input')) c.onchange = () => this.a.mutateur(c.dataset.mutateur, c.checked);
  }

  /** Carte aléatoire : décor, longueur, numéro (graine), aperçu, puis Jouer. */
  ecranAleatoire(zone, prog, alea, mutateurs = []) {
    const noms = { prairie: 'Prairie', desert: 'Désert', montagne: 'Montagne' };
    const gagnees = prog.aleatoires[prog.difficulte] || 0;
    zone.innerHTML = `<div class="alea">
      <div class="alea-apercu"></div>
      <div class="alea-reglages">
        <div class="etiquette">Décor</div>
        <div class="difficultes">${Object.keys(THEMES).map((t) => `<button data-theme="${t}" class="${t === alea.theme ? 'actif' : ''}">${noms[t]}</button>`).join('')}</div>
        <div class="etiquette">Longueur</div>
        <div class="difficultes">${LONGUEURS.map((n) => `<button data-long="${n}" class="${n === alea.longueur ? 'actif' : ''}">${n} vagues</button>`).join('')}</div>
        <div class="etiquette">Numéro de la carte</div>
        <div class="alea-numero"><input id="num-carte" type="number" inputmode="numeric" min="1" max="99999" value="${alea.graine}" aria-label="Numéro de la carte">
          <button id="b-hasard" class="petit">Au hasard</button></div>
        <p class="alea-note">Même numéro, même carte : donnez-le à quelqu’un pour qu’il la joue aussi.</p>
        <button id="b-jouer-alea" class="grand">Jouer la carte n° ${alea.graine}</button>
        <button id="b-creer-carte" class="petit">Créer une carte</button>
        <p class="alea-note">Cartes aléatoires gagnées en ${DIFFICULTES[prog.difficulte].nom} : ${gagnees}</p>
        ${recordMutateurs(prog, { aleatoire: { theme: alea.theme, graine: alea.graine, nbVagues: alea.longueur } }, prog.difficulte, mutateurs)}
      </div></div>`;
    if (alea.vignette) zone.querySelector('.alea-apercu').appendChild(alea.vignette);
    for (const b of zone.querySelectorAll('[data-theme]')) b.onclick = () => this.a.alea({ theme: b.dataset.theme });
    for (const b of zone.querySelectorAll('[data-long]')) b.onclick = () => this.a.alea({ longueur: Number(b.dataset.long) });
    $('b-hasard').onclick = () => this.a.alea({ graine: 'hasard' });
    $('num-carte').onchange = (e) => {
      const n = Math.max(1, Math.min(99999, Math.floor(Number(e.target.value) || 1)));
      this.a.alea({ graine: n });
    };
    $('b-jouer-alea').onclick = () => this.a.jouerAleatoire();
    $('b-creer-carte').onclick = () => this.a.creerCarte();
  }

  /** Défi de la semaine (spec 026, lot 6) : les règles tirées pour la semaine et le meilleur score de l'appareil. */
  ecranDefi(zone, prog, { regles: d, vignette }) {
    const meilleur = prog.defi[d.semaine];
    const [annee, numero] = d.semaine.split('-S');
    zone.innerHTML = `<div class="alea">
      <div class="alea-apercu"></div>
      <div class="alea-reglages">
        <div class="etiquette">Semaine ${Number(numero)} · ${annee}</div>
        <p class="alea-note">${CARTES[d.theme].nom} · ${DIFFICULTES[d.difficulte].nom} · ${d.carte.vagues.length} vagues</p>
        <div class="etiquette">Tours permises</div>
        <ul class="defi-regles">${d.tours.map((t) => `<li><b>${TOURS[t].nom}</b></li>`).join('')}</ul>
        <div class="etiquette">Mutateurs</div>
        <ul class="defi-regles">${d.mutateurs.map((m) => `<li><b>${MUTATEURS[m].nom}</b> : ${MUTATEURS[m].effet}</li>`).join('')}</ul>
        <p class="alea-note">Score : 100 points par vague repoussée, plus les vies restantes. Essais illimités, le meilleur compte.</p>
        <span class="record">Meilleur score : ${meilleur ? nb(meilleur) : 'aucun'}</span>
        <button id="b-jouer-defi" class="grand">Jouer le défi</button>
      </div></div>`;
    if (vignette) zone.querySelector('.alea-apercu').appendChild(vignette);
    $('b-jouer-defi').onclick = () => this.a.jouerDefi();
  }

  /** Labyrinthe (spec 016) : les règles en bref, l'aperçu du terrain tiré au sort, puis Jouer. */
  ecranLabyrinthe(zone, prog, laby) {
    zone.innerHTML = `<div class="alea">
      <div class="alea-apercu"></div>
      <div class="alea-reglages">
        <p class="alea-note"><b>Construisez vous-même le parcours des monstres.</b></p>
        <ul class="regles">
          <li>Posez des <b>murs</b> et des tours : les monstres prennent le plus court chemin par les drapeaux, dans l’ordre.</li>
          <li>Un monstre mis à terre se relève… et vous donne <b>1 vie</b>. Celui qui atteint la sortie vous en coûte.</li>
          <li>Gagnez en atteignant <b>${LABYRINTHE.objectif} vies</b> (départ : ${DIFFICULTES[prog.difficulte].vies}).</li>
          <li>Téléporteurs : les monstres ne les prennent que si vos murs ne leur laissent pas d’autre passage ; ils entrent par le bleu et ressortent par le rouge de la même forme.</li>
        </ul>
        <button id="b-jouer-laby" class="grand">Jouer ce terrain</button>
        <button id="b-autre-laby" class="petit">Un autre terrain</button>
        <button id="b-course-laby" class="petit">Course de ${LABYRINTHE.vaguesCourse} vagues sur ce terrain</button>
        <p class="alea-note">La course sert à défier un ami : les ${LABYRINTHE.objectif} vies ne la terminent pas, on compte les mises à terre.</p>
        <p class="alea-note">Le terrain est tiré au sort à chaque partie.<br>Record en ${DIFFICULTES[prog.difficulte].nom} : <b>${(prog.labyrinthe || {})[prog.difficulte] ? `gagné en ${prog.labyrinthe[prog.difficulte]} vague${prog.labyrinthe[prog.difficulte] > 1 ? 's' : ''}` : 'aucun'}</b></p>
      </div></div>`;
    if (laby.vignette) zone.querySelector('.alea-apercu').appendChild(laby.vignette);
    $('b-jouer-laby').onclick = () => this.a.jouerLabyrinthe();
    $('b-autre-laby').onclick = () => this.a.autreLabyrinthe();
    $('b-course-laby').onclick = () => this.a.courseLabyrinthe();
  }

  /** Fenêtre « Transférer ma progression » (spec 010). `actions.progression()` lit, `actions.reunir(q)` fusionne. */
  preparerTransfert(actions) {
    let lue = null;
    const resultat = (html) => { $('code-resultat').innerHTML = html; };
    $('b-transfert').onclick = () => {
      $('code-mien').value = codeProgression(actions.progression());
      $('code-autre').value = '';
      resultat(''); lue = null; $('b-reunir').hidden = true;
      $('transfert').hidden = false;
    };
    $('b-fermer-transfert').onclick = () => { $('transfert').hidden = true; };
    $('b-copier').onclick = async () => {
      const champ = $('code-mien');
      try { await navigator.clipboard.writeText(champ.value); } catch { champ.select(); document.execCommand?.('copy'); }
      $('b-copier').textContent = 'Copié !';
      setTimeout(() => { $('b-copier').textContent = 'Copier'; }, 1500);
    };
    $('code-mien').onfocus = (e) => e.target.select();
    const lire = () => {
      const r = lireCode($('code-autre').value);
      lue = r.ok ? r.progression : null;
      $('b-reunir').hidden = !r.ok;
      resultat(r.ok ? `Ce code contient : ${resumeProgression(r.progression)}`
        : '<b class="erreur">Code illisible</b> : vérifiez qu’il est recopié en entier, sans faute.');
    };
    $('b-lire-code').onclick = lire;
    $('code-autre').onkeydown = (e) => { if (e.key === 'Enter') lire(); };
    $('b-reunir').onclick = () => {
      if (!lue) return;
      actions.reunir(lue);
      $('code-mien').value = codeProgression(actions.progression());
      $('b-reunir').hidden = true; lue = null;
      resultat('<b class="succes">Progressions réunies.</b> Votre code ci-dessus est à jour.');
    };
  }

  /** Bouton de l'écran des cartes : airs synthétisés ou Vivaldi. */
  majVivaldi(actif) {
    const b = $('b-vivaldi');
    b.textContent = actif ? 'Musique : Vivaldi' : 'Musique : synthé';
    b.setAttribute('aria-pressed', String(actif));
    b.classList.toggle('actif', actif);
  }

  question(texte, oui) {
    $('question-texte').textContent = texte;
    $('question').hidden = false;
    $('b-oui').onclick = () => { $('question').hidden = true; oui(); };
  }

  /** `bilan` : { etoiles, nouvelles: [noms de cartes], infini } — ce que la partie a débloqué. */
  fin(s, bilan = {}) {
    $('fin-titre').textContent = s.fin === 'victoire' ? (s.courseLaby ? 'Course terminée !' : s.bossRush ? 'Boss rush réussi !' : 'Victoire !') : s.labyrinthe ? 'Plus de vies…' : s.infini ? 'Fin de la partie sans fin' : 'Le château est tombé';
    const et = $('fin-etoiles');
    et.hidden = s.fin !== 'victoire' || !!s.labyrinthe || !!s.defi || s.bossRush;
    et.innerHTML = [1, 2, 3].map((i) => (i <= (bilan.etoiles || 0) ? '★' : '<span class="eteinte">★</span>')).join('');
    const msg = [...(bilan.nouvelles || []).map((n) => `Nouvelle carte : ${n} !`), ...(bilan.infini ? ['Mode infini débloqué !'] : []),
      ...(bilan.record ? ['Nouveau record !'] : []), ...(bilan.note ? [bilan.note] : [])];
    $('fin-nouveau').hidden = !msg.length;
    $('fin-nouveau').textContent = msg.join(' ');
    const lignes = [
      ['Difficulté', DIFFICULTES[s.difficulte]?.nom || ''],
      ...(s.defi ? [['Défi', `semaine ${Number(s.defi.slice(6))}`], ['Score', nb(scoreDefi(s))]] : s.carte.def.aleatoire ? [['Carte', `n° ${s.carte.def.aleatoire.graine}`]] : []),
      ...(s.carte.def.dessinee ? [['Carte', 'créée à la main']] : []),
      s.labyrinthe ? ['Vagues jouées', s.courseLaby ? `${s.vague} / ${s.nbVagues}` : String(s.vague)] : s.bossRush ? ['Manches repoussées', `${scoreInfini(s)} / ${s.nbVagues}`] : s.infini ? ['Vagues repoussées', String(scoreInfini(s))] : ['Vague atteinte', `${s.vague} / ${s.nbVagues}`],
      s.labyrinthe ? ['Vies', s.courseLaby ? String(s.vies) : `${s.vies} / ${s.labyrinthe.objectif}`] : ['Vies restantes', `${s.vies} / ${s.viesDepart}`],
      [s.labyrinthe ? 'Mises à terre' : 'Ennemis abattus', nb(s.abattus)],
      ['Or gagné', nb(s.orGagne)],
      ...(s.mutateurs.length ? [['Mutateurs', s.mutateurs.map((m) => MUTATEURS[m].nom).join(', ')]] : []),
      ...(!s.defi && s.mutateurs.length && s.fin === 'victoire' ? [['Score', `${nb(scoreMutateurs(s))} (${s.vies} vies + ${bonusMutateurs(s.mutateurs)} %)`]] : []),
      ['Durée', `${Math.floor(s.temps / 60)} min ${String(Math.floor(s.temps % 60)).padStart(2, '0')} s`],
    ];
    $('fin-bilan').innerHTML = lignes.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    const podium = s.tours.length ? classement(s).slice(0, 3) : [];
    $('fin-podium').hidden = !podium.length;
    $('fin-podium').innerHTML = podium.length ? '<h3>Les meilleures tours</h3><ol>' + podium.map((x) => `<li><b>${x.rang}</b><img alt="" src="${spriteTour(x.sorte, x.niveau).toDataURL()}"><span class="nom">${x.nom}</span><span class="deg">${nb(x.degats)}</span><span class="cour">${x.couronnes ? '♛ ' + x.couronnes : ''}</span></li>`).join('') + '</ol>' : '';
    $('fin-hall').hidden = $('fin-course').hidden = true;   // rouverts par le hall et la course s'il y a lieu
    $('fin').hidden = false;
  }

  majChamp(id, val) {
    if (this.cache[id] === val) return;
    this.cache[id] = val;
    $(id).textContent = val;
  }

  /** Mise à jour des barres, appelée à chaque image : n'écrit dans la page que ce qui a changé. */
  maj(s, ui, opts) {
    if (!s) return;
    const maze = !!s.labyrinthe;
    this.majChamp('vies', maze && !s.courseLaby ? `${s.vies} / ${s.labyrinthe.objectif}` : String(s.vies));
    if (this.cache.maze !== maze) { this.cache.maze = maze; document.body.classList.toggle('labyrinthe', maze); }
    // L'or défile jusqu'à sa nouvelle valeur au lieu de sauter (spec 012, lot C).
    if (this.orAffiche === undefined || Math.abs(s.or - this.orAffiche) > 5000 || opts.nouvelle) this.orAffiche = s.or;
    const ecart = s.or - this.orAffiche;
    if (ecart) this.orAffiche += Math.sign(ecart) * Math.max(1, Math.ceil(Math.abs(ecart) * 0.18));
    if (Math.sign(s.or - this.orAffiche) !== Math.sign(ecart)) this.orAffiche = s.or;
    this.majChamp('or', nb(this.orAffiche));
    this.majChamp('vague', maze && !s.courseLaby ? String(s.vague) : s.infini ? `${s.vague} · sans fin` : `${s.vague}/${s.nbVagues}`);
    const cp = $('compteur-pop');
    cp.hidden = !maze;
    if (maze) {
      const pop = populationLabyrinthe(s);
      this.majChamp('pop', `${pop} / ${s.labyrinthe.popMax}`);
      cp.classList.toggle('plein', pop >= s.labyrinthe.popMax);
    }
    if (!opts.deux) this.majChamp('b-vitesse', '×' + opts.vitesse);
    this.majChamp('b-pause', opts.pause ? 'Reprendre' : 'Pause');
    this.majChamp('b-son', opts.son ? 'Son' : 'Muet');
    this.majChamp('b-muet', opts.son ? 'Tout couper' : 'Remettre le son');
    this.majChamp('b-effets', opts.reduits ? 'Effets −' : 'Effets');
    $('b-barres').classList.toggle('actif', !!opts.barres);
    $('b-classement').classList.toggle('actif', !!ui.classement);
    this.majClassement(s, ui);
    $('pause').hidden = !opts.pause;
    const deux = opts.deux;
    this.majChamp('pause', deux?.pause || 'Pause');
    if (deux) this.majChamp('b-vitesse', deux.vitesse);
    $('b-vitesse').classList.toggle('actif', !!deux && deux.vitesse.endsWith('?'));
    $('avis-deux').hidden = !deux?.avis || !!opts.pause;
    this.majChamp('avis-deux', deux?.avis || '');

    const appel = $('appel');
    let texte, attente = false;
    if (s.fin) texte = 'Partie terminée';
    else if (s.lancement || (maze && s.ennemis.length)) texte = maze ? `Vague ${s.vague} en cours… préparez la suite` : `Vague ${s.vague} en cours…`;
    else if (s.vague === 0) { texte = 'Lancer la vague 1'; attente = true; }
    else if (s.vague >= s.nbVagues) texte = 'Dernière vague !';
    else if (s.compte === null) texte = `Vague ${s.vague} terminée`;
    else texte = `Vague ${s.vague + 1} dans ${Math.ceil(s.compte)} s · appeler ${s.budgetFixe ? 'maintenant' : `+${bonusAppel(s)} or`}`;
    if (deux?.appel) texte = deux.appel;   // à deux : « Prêt »
    if (s.bossRush) texte = texte.replace('la vague', 'la manche').replace('Vague', 'Manche').replace('Dernière vague', 'Dernière manche');
    this.majChamp('appel', texte);
    this.majChamp('titre-vague', s.bossRush ? 'Manche' : 'Vague');
    appel.disabled = !peutAppeler(s);
    appel.classList.toggle('attente', attente);

    const prochaine = s.vague + 1;
    const cleApercu = prochaine + '|' + s.carte.def.id + '|' + s.carte.def.graine + '|' + !!s.infini + '|' + s.bossRush + '|' + s.mutateurs.join();   // la partie change : l'aperçu aussi
    if (this.cache.apercu !== cleApercu) {
      this.cache.apercu = cleApercu;
      const comp = composition(s, prochaine);
      $('apercu').innerHTML = comp.length
        ? `<span>Prochaine :</span>` + comp.map(({ sorte, nombre }) =>
          `<span class="puce"><i style="background:${COUL[sorte]}"></i>${nombre} ${nombre > 1 ? ENNEMIS[sorte].pluriel : ENNEMIS[sorte].nom}</span>`).join('')
        : '<span>Plus aucune vague après celle-ci.</span>';
      if (s.mutateurs.length) $('apercu').insertAdjacentHTML('beforeend', `<span class="puce" title="${s.mutateurs.map((m) => MUTATEURS[m].effet).join(' ')}">Mutateurs : ${s.mutateurs.map((m) => MUTATEURS[m].nom).join(', ')}</span>`);
    }

    for (const b of document.querySelectorAll('#pouvoirs .pouvoir')) {
      const n = b.dataset.pouvoir, reste = s.pouvoirs ? s.pouvoirs[n] : 0;
      const texte = reste > 0 ? Math.ceil(reste) + ' s' : ui.pouvoir === n ? 'Visez…' : 'Prêt';
      const etat = b.querySelector('.etat');
      if (etat.textContent !== texte) etat.textContent = texte;
      b.disabled = reste > 0 || !!s.fin;
      b.classList.toggle('actif', ui.pouvoir === n);
      b.querySelector('.charge').style.width = (reste > 0 ? (1 - reste / POUVOIRS[n].recharge) * 100 : 0).toFixed(0) + '%';
    }

    // Barre de vie du boss, tant qu'il est en jeu.
    const boss = s.ennemis.find((e) => ENNEMIS[e.sorte].boss);
    const barre = $('barre-boss');
    if (boss) {
      barre.hidden = false;
      this.majChamp('nom-boss', ENNEMIS[boss.sorte].nom);
      $('jauge-boss').style.width = Math.max(0, (boss.pv / boss.pvMax) * 100).toFixed(1) + '%';
    } else if (!barre.hidden) barre.hidden = true;

    for (const b of document.querySelectorAll('.outil')) {
      const sorte = b.dataset.sorte;
      const cachee = sorte === 'mur' ? !maze : !tourPermise(s, sorte);   // défi : seules les tours de la semaine
      if (b.hidden !== cachee) b.hidden = cachee;
      b.classList.toggle('actif', ui.construction === sorte);
      b.classList.toggle('verrou', ui.verrou === sorte);
      const px = sorte === 'mur' ? LABYRINTHE.prixMur : ui.niveauPose === '1' ? TOURS[sorte].prix : prixDirect(sorte);
      b.classList.toggle('trop-cher', s.or < px);
      const el = b.querySelector('.prix');
      if (el && el.dataset.px !== String(px)) { el.dataset.px = px; el.lastChild.textContent = px; }
    }
    for (const b of document.querySelectorAll('.niveau-pose button')) b.classList.toggle('actif', b.dataset.niv === ui.niveauPose);
    this.majPanneau(s, ui);
    this.majFiche(s, ui);
  }

  /** Panneau « Classement » : les tours de la plus forte à la plus faible (spec 017). */
  majClassement(s, ui) {
    const p = $('classement');
    if (!ui.classement || !s.tours) { if (!p.hidden) { p.hidden = true; this.sigClassement = ''; } return; }
    const l = classement(s);
    const sig = l.map((x) => [x.id, x.niveau, Math.round(x.degats), x.couronnes].join(':')).join('|') + '|' + ui.selection;
    if (sig === this.sigClassement && !p.hidden) return;
    this.sigClassement = sig;
    p.hidden = false;
    p.innerHTML = '<button class="fermer" data-act="fermer-classement" aria-label="Fermer">×</button><h3>Classement des tours<small>Dégâts totaux · ♛ vagues remportées</small></h3>' +
      (l.length ? '<ol>' + l.map((x) => `<li data-tour="${x.id}" class="${x.id === ui.selection ? 'choisie' : ''}"><b>${x.rang}</b><img alt="" src="${spriteTour(x.sorte, x.niveau).toDataURL()}"><span class="nom">${x.nom}<small>niveau ${x.niveau + 1}</small></span><span class="deg">${nb(x.degats)}</span><span class="cour">${x.couronnes ? '♛ ' + x.couronnes : ''}</span></li>`).join('') + '</ol>'
        : '<p class="petit-texte">Aucune tour pour le moment.</p>');
    p.querySelector('.fermer').onclick = () => this.a.classement();
  }

  majPanneau(s, ui) {
    const p = $('panneau');
    const t = ui.selection && s.tours.find((x) => x.id === ui.selection);
    if (!t) { if (!p.hidden) { p.hidden = true; this.signature = ''; } return; }
    const d = TOURS[t.sorte], n = statsEffectives(s, t);
    const zone = s.labyrinthe ? s.carte.zoneEn(t.c, t.r) : null;
    const zoneTour = zone && ZONES[zone.sorte].cible === 'tour' ? ZONES[zone.sorte] : null;
    const vague = !!s.labyrinthe && enVague(s);
    const suiv = t.niveau === 0 ? statsEffectives(s, { ...t, niveau: 1 }) : null;   // flèches vers le niveau 2 seulement
    const prix = prixAmelioration(t, s), vente = prixRevente(t);
    const sig = [t.id, t.niveau, t.variante, t.ciblage, Math.round(t.degats), t.abattus, t.couronnes, s.tours.length, rangDe(s, t), prix !== null && s.or >= prix, s.fin, vague, !!t.aRetirer, !!s.labyrinthe && populationLabyrinthe(s) + 1 > s.labyrinthe.popMax, ui.deplacer === t.id, t.sorte === 'tresor' ? revenuTresor(s, t) : 0, t.xp || 0, (t.talents || []).length, Math.ceil(t.pouvoirT || 0), ui.viseTour === t.id].join('|');
    if (sig === this.signature && !p.hidden) return;
    this.signature = sig;
    const fleche = (a, b, f) => (b !== undefined && b !== a ? ` <em>→ ${f(b)}</em>` : '');
    const cases = (px) => dec(px / T);
    const cad = (c) => dec(1 / c);
    const pct = (r) => Math.round(r * 100) + ' %';
    const lignes = [
      ...(n.phare || n.passif || !n.degats ? [] : [[n.chaine ? 'Dégâts (1er)' : 'Dégâts', nb(n.degats) + (n.salve ? ` × ${n.salve}` : '') + fleche(n.degats, suiv?.degats, nb)]]),
      ...(n.phare || n.passif ? [] : [['Tirs par s', cad(n.cadence) + fleche(n.cadence, suiv?.cadence, cad)]]),
      ...(n.portee ? [[n.garnison ? 'Déplacement (cases)' : n.revenu ? 'Comptoir (cases)' : 'Portée (cases)', (n.porteeMin ? cases(n.porteeMin) + ' à ' : '') + cases(n.portee) + fleche(n.portee, suiv?.portee, cases)]] : []),
    ];
    if (n.garnison) {
      const g = n.garnison, gs = suiv?.garnison;
      lignes.push(['Soldats', `${g.soldats} × ${g.pv} PV` + fleche(g.pv, gs?.pv, (v) => v + ' PV')],
        ['Dégâts par soldat', g.dps + '/s' + fleche(g.dps, gs?.dps, (v) => v + '/s')]);
      if (g.armure) lignes.push(['Armure', pct(g.armure)]);
      lignes.push(['Retour', g.retour + ' s après leur chute']);
    }
    if (n.revenu) {
      lignes.push(['Versement', `${revenuTresor(s, t)} or à la fin de la vague` + fleche(revenuTresor(s, t), suiv ? revenuTresor(s, { ...t, niveau: 1 }) : undefined, (v) => v + ' or')]);
      if (n.revenu.part) lignes.push(['Banque', `${n.revenu.base} + ${pct(n.revenu.part)} de l’or en réserve, ${n.revenu.plafond} au plus`]);
      if (n.revenu.parTue) lignes.push(['Comptoir', `+ 1 or par ennemi tué à ${cases(n.revenu.rayon)} cases ou moins`]);
      if (s.budgetFixe) lignes.push(['Budget fixe', 'ne verse rien']);
    }
    if (n.poison) lignes.push(['Poison', `${n.poison.dps}/s par dose, ${n.poison.doses} doses au plus` + fleche(n.poison.dps, suiv?.poison?.dps, (d) => d + '/s')]);
    if (n.phare) lignes.push(['Révèle', 'les spectres à sa portée, pour toutes les tours']);
    if (n.signal) lignes.push(['Signal', `+ ${pct(n.signal)} de dégâts subis à sa portée`]);
    if (n.zone) lignes.push(['Zone (cases)', dec(n.zone / T) + fleche(n.zone, suiv?.zone, (z) => dec(z / T))]);
    if (n.ralenti) lignes.push(['Ralentit', pct(n.ralenti) + (n.aura ? ', toute la portée' : '') + fleche(n.ralenti, suiv?.ralenti, pct)]);
    if (n.gel) lignes.push(['Gèle', dec(n.gel) + ' s']);
    if (n.etourdit) lignes.push(['Étourdit', dec(n.etourdit) + ' s']);
    if (n.brulure) lignes.push(['Brûlure', `${n.brulure.dps}/s pendant ${n.brulure.duree} s`]);
    if (n.chaine) lignes.push(['Chaîne', `${n.chaine.nombre} ennemis, −${pct(n.chaine.baisse)} par saut`]);
    if (n.rebond) lignes.push(['Rebond', (n.rebond.nombre > 1 ? n.rebond.nombre + ' fois, ' : '') + pct(n.rebond.facteur) + ' des dégâts']);
    if (n.critique) lignes.push(['Critique', `1 tir sur ${n.critique.tous}, × ${n.critique.facteur}`]);
    if (n.fragilise) lignes.push(['Fragilise', '+ ' + pct(n.fragilise) + ' de dégâts subis']);
    if (n.gelZone) lignes.push(['Gèle aussi', 'les voisins (' + cases(n.gelZone) + ' case)']);
    if (n.second) lignes.push(['Second obus', dec(n.second) + ' s plus tard']);
    if (n.brulure && n.brulure.propage) lignes.push(['Propage', 'la brûlure aux voisins']);
    if (n.brulure && n.brulure.explose) lignes.push(['Explosion', `${n.brulure.explose.degats} aux voisins d’un brûlé tué`]);
    if (n.execute) lignes.push(['Achève', 'sous ' + pct(n.execute) + ' de PV (pas le boss)']);
    if (n.etourdirBoss) lignes.push(['Étourdit le boss', dec(n.etourdirBoss) + ' s']);
    if (n.transperce) lignes.push(['Transperce', cases(n.transperce) + ' cases']);
    if (n.perce) lignes.push(['Ignore', pct(n.perce) + ' de l’armure']);
    if (t.sorte === 'archers') lignes.push(['Flèches enchantées', magePres(s, t) ? 'actives : un Mage est tout près' : 'avec un Mage à 2 cases ou moins : ignorent 50 % d’armure en plus']);
    if (t.sorte === 'canon') lignes.push(['Fracas', 'double dégât aux ennemis gelés ou étourdis']);
    if (t.sorte === 'tempete') lignes.push(['Surcharge', 'l’éclair fait exploser un ennemi en feu']);
    if (!n.phare && !n.passif) lignes.push(['Vise', n.volants ? 'sol et air' : 'sol seulement']);
    if (zoneTour) lignes.push(['Zone', `${zoneTour.nom} : ${zoneTour.portee ? 'portée + 25 %' : zoneTour.degats ? 'dégâts + 25 %' : 'cadence − 25 %'}`]);
    if (s.labyrinthe) lignes.push(['Population', `${t.niveau + 1} place${t.niveau ? 's' : ''}`]);
    lignes.push(['Rang', `${rangDe(s, t)}${rangDe(s, t) === 1 ? 'er' : 'e'} sur ${s.tours.length}`], ['Vagues remportées', t.couronnes ? '♛ ' + t.couronnes : '0']);
    const nbEt = etoiles(t), reste = couronnesRestantes(t);
    lignes.push(['Vétérance', (nbEt ? '★'.repeat(nbEt) + ' · ' : '') + (reste === null ? 'maximum (+25 %)' : `encore ${reste} couronne${reste > 1 ? 's' : ''} (+5 % par étoile)`)]);
    if (TALENTS[t.sorte]) { const xr = xpRestante(t); lignes.push(['Expérience', nb(t.xp || 0) + (xr === null ? '' : ` · encore ${xr} pour un talent`)]); }
    lignes.push(['Dégâts totaux', nb(t.degats)], [s.labyrinthe ? 'Mises à terre' : 'Abattus', nb(t.abattus)]);
    const ultime = t.niveau === 3 ? d.ultimes[t.variante] : null;
    const maxi = estPrestige(s.difficulte) ? 4 : 3;
    const titre = ultime ? `${ultime.nom}<small>Niveau 4, ultime — ${d.nom}</small>` : t.niveau === 2 ? `${d.specialisations[t.variante].nom}<small>Niveau 3 — ${d.nom}</small>` : `${d.nom}<small>Niveau ${t.niveau + 1} sur ${maxi}</small>`;
    const rappel = ultime ? `<p class="desc">${ultime.description}</p>` : t.niveau === 2 ? `<p class="desc">${d.specialisations[t.variante].description}</p>` : '';
    const pleine = !!s.labyrinthe && populationLabyrinthe(s) + 1 > s.labyrinthe.popMax;   // spec 024 : un niveau de plus = une place de plus
    const bloque = (prix !== null && (s.or < prix || pleine)) || s.fin ? 'disabled' : '';
    let amelioration;
    if (prix === null) amelioration = '<button class="action" disabled>Niveau maximum</button>';
    else if (t.niveau === 1) {
      amelioration = '<div class="etiquette">Niveau 3 : choisissez une spécialisation</div><div class="choix">' +
        ['a', 'b'].map((v) => `<button class="action ameliorer specialite" data-act="ameliorer" data-variante="${v}" ${bloque}>
          ${ficheSpecialisation(t.sorte, v, prix)}</button>`).join('') + '</div><p class="petit-texte">Choix définitif.</p>';
    } else if (t.niveau === 2) {
      const u = d.ultimes[t.variante];
      amelioration = `<div class="encadre"><div class="etiquette">Niveau 4, ultime : ${u.nom}</div><p>${u.description}</p></div><button class="action ameliorer" data-act="ameliorer" ${bloque}>Ultime · ${prix} or</button>`;
    } else amelioration = `${encadreNiveau2(t.sorte)}<button class="action ameliorer" data-act="ameliorer" ${bloque}>Améliorer · ${prix} or</button>${pleine ? '<p class="petit-texte">Population maximale atteinte : vendez un mur ou une tour.</p>' : ''}`;
    p.innerHTML = `<button class="fermer" data-act="fermer" aria-label="Fermer">×</button>
      <h3>${titre}</h3>
      ${rappel}
      <dl class="stats">${lignes.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
      ${n.aura || n.phare || n.passif ? '' : `<div class="etiquette">Ciblage</div>
      <div class="ciblage">${Object.entries(CIBLAGES).filter(([m]) => (m !== 'volants' || n.volants) && (m !== 'invisibles' || VOIENT_INVISIBLE.includes(t.sorte) || s.tours.some((x) => x.sorte === 'phare'))).map(([m, l]) =>
        `<button data-act="cibler" data-mode="${m}" class="${t.ciblage === m ? 'actif' : ''}">${l}</button>`).join('')}</div>`}
      ${t.sorte === 'garnison' && !t.aRetirer ? `<button class="action${ui.deplacer === t.id ? ' actif' : ''}" data-act="deplacer">${ui.deplacer === t.id ? 'Cliquez une case du chemin…' : 'Déplacer les soldats'}</button>` : ''}
      ${fichePouvoirTour(t, ui)}
      ${ficheTalents(t)}
      ${amelioration}
      ${t.aRetirer ? `<button class="action" data-act="annuler-vente">Annuler la vente</button>`
        : s.mutateurs.includes('sansRevente') ? '<button class="action vendre" disabled>Sans revente (mutateur)</button>'
          : `<button class="action vendre" data-act="vendre" ${s.fin ? 'disabled' : ''}>${vague ? 'Vendre à la fin de la vague' : 'Vendre'} · +${vente} or</button>`}`;
    p.classList.toggle('gauche', t.x > W / 2);
    p.hidden = false;
  }
}
