// La partie à deux, côté jeu (spec 027, lot 2). L'hôte calcule : il applique les gestes des deux joueurs et envoie des
// instantanés. L'invité ne fait pas tourner la simulation : il envoie ses gestes et affiche ce qu'il reçoit. La
// connexion elle-même reste dans src/ui/salon.js.
import { HOTE, INVITE, nouvelleCoop, appliquerGeste, suivreCoop, enPause, vitesseSuivante } from '../sim/coop.js';
import { instantane, alleger, entreePartie, partieRecue, appliquerInstantane } from '../sim/instantane.js';
import { bonusAppel, peutAppeler } from '../sim/partie.js';

const RYTHME = 100;        // ms entre deux instantanés en combat (10 par seconde)
const CALME = 500;         // en pause ou partie finie
const PRESSE = 50;         // réponse à un geste de l'invité : au plus tôt 50 ms après le dernier envoi
const OCTETS_MS = 90;      // débit visé : moins de 100 ko/s, les gros instantanés partent moins souvent
const OCTETS_MS_MAX = 150; // plafond des envois pressés (le serveur coupe à 200 ko/s)

export class Deux {
  /**
   * `actions` : { relayer(texte), demarrer(partie) (invité : la partie commence), attendre() (invité : l'hôte choisit
   * une carte), refuser(message) (invité : partie illisible) }.
   */
  constructor(actions) {
    this.a = actions;
    this.numero = 0;          // numéro de la partie : un geste ou un instantané d'une partie précédente est ignoré
    this.oublier();
  }

  oublier() {
    clearTimeout(this.minuteur);
    this.actif = false;       // deux joueurs reliés par un salon
    this.hote = false;
    this.autre = '';
    this.partie = null;
    this.coop = nouvelleCoop();
    this.interrompue = false; // l'invité est parti : la partie de l'hôte attend
    this.attentes = new Map();   // invité : numéro de geste → suite à donner à la réponse
    this.reponses = [];          // hôte : réponses à joindre au prochain instantané
    this.evenements = [];
    this.geste = 0;
    this.envoye = 0;
    this.taille = 0;
    this.minuteur = null;
  }

  get invite() { return this.actif && !this.hote; }

  get moi() { return this.hote ? HOTE : INVITE; }

  relier(hote, autre) {
    this.actif = true;
    this.hote = hote;
    this.autre = autre;
    this.interrompue = false;
  }

  // ---------------------------------------------------------------- hôte

  /** Une partie commence (ou reprend pour un invité revenu) : on envoie la carte, puis son état. */
  commencer(partie) {
    if (this.partie !== partie) { this.coop = nouvelleCoop(); this.numero++; }
    this.partie = partie;
    this.interrompue = false;
    this.reponses = [];
    this.evenements = [];
    this.a.relayer(JSON.stringify({ k: 'entree', j: this.numero, ...entreePartie(partie) }));
    this.envoyer();
  }

  /** L'hôte revient aux cartes : l'invité attend la suivante. */
  quitterPartie() {
    if (!this.hote) return;
    clearTimeout(this.minuteur);
    this.minuteur = null;
    if (!this.partie) return;
    this.partie = null;
    if (!this.interrompue) this.a.relayer(JSON.stringify({ k: 'attente' }));
  }

  /** L'invité est parti : la partie reste là, en pause, jusqu'à ce qu'un invité soit de nouveau accepté. */
  interrompre() {
    this.interrompue = true;
    this.autre = '';
    this.coop.proposition = null;
    this.coop.prets = [false, false];
    if (this.coop.pause === INVITE) this.coop.pause = HOTE;
    else if (this.coop.pause === null) this.coop.pause = HOTE;
  }

  /** Événements de la partie de l'hôte, à transmettre. */
  noter(evs) {
    if (this.hote && this.partie && !this.interrompue) this.evenements.push(...evs);
  }

  envoyer() {
    clearTimeout(this.minuteur);
    this.minuteur = null;
    if (!this.partie || this.interrompue) return;
    suivreCoop(this.coop, this.partie);
    const m = instantane(this.partie, this.coop, this.evenements.splice(0));
    const texte = alleger({ k: 'e', j: this.numero, r: this.reponses.splice(0, 40), ...m });
    this.taille = texte.length;
    this.envoye = performance.now();
    this.a.relayer(texte);
  }

  /** Un geste vient de changer quelque chose : envoyer sans attendre le tour suivant (même page en arrière-plan). */
  presser() {
    if (this.minuteur) return;
    const attente = this.envoye + Math.max(PRESSE, this.taille / OCTETS_MS_MAX) - performance.now();
    this.minuteur = setTimeout(() => this.envoyer(), Math.max(0, attente));
  }

  /** Appelé à chaque image. */
  tic(maintenant) {
    if (!this.hote || !this.partie || this.interrompue) return;
    suivreCoop(this.coop, this.partie);
    const rythme = this.partie.fin || enPause(this.coop) ? CALME : RYTHME;
    if (maintenant - this.envoye >= Math.max(rythme, this.taille / OCTETS_MS)) this.envoyer();
  }

  /** La page de l'hôte passe en arrière-plan : sa partie ne peut plus avancer, l'invité le voit. */
  absence(cachee) {
    if (!this.hote) return;
    this.coop.absent = cachee;
    this.presser();
  }

  // ---------------------------------------------------------------- les deux

  /** Geste du joueur de cet appareil ; `suite(reponse)` est appelée dès qu'on sait s'il a été accepté. */
  ordre(geste, suite = () => {}) {
    if (!this.partie || this.interrompue) return;
    if (this.hote) {
      const r = appliquerGeste(this.coop, this.partie, HOTE, geste);
      this.presser();
      suite(r);
    } else {
      const n = ++this.geste;
      this.attentes.set(n, suite);
      if (this.attentes.size > 50) this.attentes.delete(this.attentes.keys().next().value);
      this.a.relayer(JSON.stringify({ k: 'g', j: this.numero, n, g: geste }));
    }
  }

  /** Message de l'autre joueur : tout y est contrôlé avant usage. */
  recevoir(d) {
    if (!this.actif || !d || typeof d !== 'object') return;
    if (this.hote) {
      if (d.k !== 'g' || !this.partie || d.j !== this.numero || !Number.isInteger(d.n)) return;
      const r = appliquerGeste(this.coop, this.partie, INVITE, d.g);
      if (this.reponses.length < 200) this.reponses.push([d.n, r.ok ? 1 : 0, r.raison || '']);
      this.presser();
      return;
    }
    if (d.k === 'attente') {
      this.partie = null;
      this.attentes.clear();
      this.a.attendre();
    } else if (d.k === 'entree') {
      const partie = partieRecue(d);
      if (!partie || !Number.isInteger(d.j)) return this.a.refuser('Les deux appareils n’ont pas la même version du jeu : rechargez la page sur les deux.');
      this.partie = partie;
      this.numero = d.j;
      this.coop = nouvelleCoop();
      this.attentes.clear();
      this.a.demarrer(partie);
    } else if (d.k === 'e' && this.partie && d.j === this.numero) {
      const lu = appliquerInstantane(this.partie, d);
      if (!lu) return;
      this.coop = lu.coop;
      for (const x of Array.isArray(d.r) ? d.r.slice(0, 40) : []) {
        if (!Array.isArray(x)) continue;
        const suite = this.attentes.get(x[0]);
        if (!suite) continue;
        this.attentes.delete(x[0]);
        suite({ ok: x[1] === 1, raison: typeof x[2] === 'string' ? x[2] : '' });
      }
    }
  }

  pretOui() { return !this.coop.prets[this.moi]; }

  vitesseVoulue() { return vitesseSuivante(this.coop, this.moi); }

  get enPause() { return this.interrompue || enPause(this.coop); }

  /** Ce que les barres et la carte affichent de particulier à deux (textes posés avec textContent). */
  affichage() {
    const c = this.coop, s = this.partie, moi = this.moi, autre = `« ${this.autre} »`;
    const r = { vitesse: '×' + c.vitesse, appel: null, pause: null, avis: '' };
    if (s && peutAppeler(s)) {
      const bonus = s.compte !== null && !s.budgetFixe ? ` · +${bonusAppel(s)} or` : '';
      const dans = s.compte !== null ? ` · ${Math.ceil(s.compte)} s` : '';
      const vague = s.vague + 1;
      if (c.prets[moi]) r.appel = `Prêt ✔ · on attend ${autre}${dans}`;
      else if (c.prets[1 - moi]) r.appel = `${autre} est prêt · Prêt pour la vague ${vague}${dans}${bonus}`;
      else r.appel = `Prêt pour la vague ${vague}${dans}${bonus}`;
    }
    if (this.interrompue) r.pause = 'Pause : l’autre joueur est parti';
    else if (c.absent) r.pause = moi === HOTE ? 'Pause' : `Pause : l’écran de ${autre} est en arrière-plan`;
    else if (c.pause !== null) r.pause = c.pause === moi ? 'Pause (vous)' : `Pause : ${autre}`;
    const p = c.proposition;
    if (p && !s?.fin) {
      if (p.par === moi) r.avis = `Vitesse ×${p.v} demandée : on attend ${autre}`;
      else { r.avis = `${autre} propose la vitesse ×${p.v} : bouton vitesse (ou F) pour accepter`; r.vitesse = `×${p.v} ?`; }
    }
    return r;
  }
}
