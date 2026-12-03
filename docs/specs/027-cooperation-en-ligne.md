---
numero: 027
titre: Coopération à deux en ligne
depot: autre (thmans-pixel/tower)
statut: validée
date: 2026-12-03
---

# 027 — Coopération à deux en ligne

## Le besoin, en une phrase
Thibault veut que deux joueurs, chacun sur son appareil, défendent **la même partie** en ligne, avec un code de salon à
4 lettres et sans discussion.

## Ce que ça change pour qui
- Léo / Arthur : jouer ensemble, d'une pièce à l'autre ou avec un copain ; un hall of fame « à deux ».
- L'hôte (celui qui crée la partie) : son appareil calcule la partie, il choisit la carte, la difficulté et le partage
  de l'or, et il accepte ou refuse l'invité.
- Thibault (admin) : un second petit service à installer une fois sur thnas (`sudo`), puis mis à jour par la commande de
  mise en ligne habituelle.
- Le jeu seul ne change pas.

## Hors périmètre
- Duel « envoie des monstres » : spec 028, écrite après des essais de la coopération en famille.
- Plus de deux joueurs, discussion, messages ou dessins entre joueurs, liste de salons publics, spectateurs.
- Reprise de la partie par l'invité si l'hôte disparaît.
- Course contre un fantôme jouée à deux, et code de course tiré d'une partie à deux.
- Listes « à deux » pour la meilleure tour et le défi de la semaine.

## Règles

### Salon
- Bouton « Jouer à deux » à l'écran titre : « Créer » ou « Rejoindre ».
- Chaque joueur donne un pseudo (mêmes règles et mêmes filtres que le hall, spec 018 et son avenant 1) et la case enfant
  de sa progression.
- Le filtre protège **celui qui lit** : les invitations à se contacter (Snap, Discord…) sont refusées à tous ; si l'un des
  deux est un enfant, les **deux** pseudos doivent passer les filtres des enfants, avant tout affichage (refus avec un
  message qui ne dit ni lequel gêne ni qui est un enfant).
- L'hôte reçoit un code de 4 lettres. L'invité le tape ; l'hôte voit son pseudo et **accepte ou refuse**. Rien de la
  partie n'est envoyé avant l'accord.
- Une personne refusée (sa connexion internet) ne peut plus déranger ce salon. Une demande sans réponse expire après
  60 secondes. À la **troisième** demande sans accord (refusée, expirée ou retirée), le salon ferme : nouveau code.
- Un salon resté **15 minutes** sans invité accepté ferme (le délai repart de zéro si un invité accepté s'en va).
- Un salon contient deux joueurs au plus. Il disparaît quand la partie est quittée, ou après 5 minutes sans l'hôte.

### Partie
- **Tous les modes** : campagne, cartes aléatoires, cartes dessinées, mutateurs, mode infini, boss rush, labyrinthe,
  défi de la semaine. L'hôte choisit parmi ce que **sa** progression a débloqué.
- L'or total, les vagues, les vies et la difficulté sont **ceux du solo**.
- Les pouvoirs Météores et Renforts ont **une recharge commune** ; chacun peut les lancer.
- La population du labyrinthe est commune.

### Partage de l'or (choisi à la création)
- **Bourse commune** (coché d'avance) : un seul or ; chacun peut poser, améliorer, vendre, régler tout.
- **Chacun sa bourse** :
  - l'or de départ, l'or des monstres, les bonus de fin de vague et d'appel en avance sont partagés en deux ; l'unité
    en trop va à tour de rôle à l'un puis à l'autre ;
  - chaque tour et chaque mur a un propriétaire, repéré par sa couleur ; seul lui peut l'améliorer, le vendre, changer
    son ciblage, son talent, déplacer sa garnison ou lancer son pouvoir ;
  - la récompense de « tour de la vague », le revenu de la Tour d'or et le prix de vente vont au propriétaire ;
  - mutateur Budget fixe : la somme de départ est coupée en deux ;
  - bouton **« Donner 50 »** : chacun peut donner 50 or à l'autre, sans limite de fois tant qu'il les a ; l'autre voit le
    don arriver.

### Temps
- **Vagues** : « Prêt » ; la vague part quand les deux sont prêts (la première comprise), sinon au bout du compte à
  rebours. Le bonus d'appel en avance se calcule au moment du second « Prêt ».
- **Pause** : chacun peut mettre en pause et reprendre ; l'écran dit qui.
- **Vitesse** : la baisser est immédiat ; la monter attend l'accord de l'autre.

### Coupure
- Si une connexion coupe, la partie se met en pause. L'invité peut revenir **pendant 5 minutes** (avec le même code,
  sans nouvel accord depuis le même onglet ou après rechargement).
- L'hôte peut choisir de **continuer seul** : il reçoit l'or et les tours de l'invité ; la partie n'est alors classée
  nulle part (ni à deux, ni seul), mais une victoire débloque toujours.
- Si l'hôte ne revient pas dans les 5 minutes, la partie est perdue.

### Ce qui compte
- Une victoire en campagne débloque cartes, difficultés et prestiges **chez les deux joueurs**. Les records locaux du
  solo (infini, labyrinthe, mutateurs, boss rush, défi) ne changent pas.
- **Hall « à deux »**, trois classements à part des classements solo : campagne (vies restantes), infini (vagues
  tenues), labyrinthe (vagues pour gagner), par carte et difficulté comme en solo. Une seule liste pour les deux partages
  de l'or ; la ligne indique lequel.
- Si **l'un des deux est un enfant**, l'équipe va chez les enfants et les deux pseudos suivent les filtres des enfants.
- L'envoi demande l'accord **des deux** joueurs.
- Cartes aléatoires et dessinées, mutateurs, boss rush, réglages modifiés : jamais classés (comme en solo).

## Conception
- **L'hôte calcule seul.** L'invité ne fait pas tourner la simulation : il envoie ses gestes (`poser`, `ameliorer`,
  `vendre`, `cibler`, pouvoirs, murs, don, « Prêt », pause, vitesse) et reçoit des **instantanés** de la partie (10 par
  seconde) avec les événements, qu'il affiche en lissant les déplacements.
- `src/sim/coop.js` (pur, testé sous Node) : joueurs, bourses, propriétaires, votes, liste blanche des gestes. Toute
  commande de l'invité y est vérifiée par l'hôte comme un clic local ; un geste inconnu ou mal formé est ignoré.
- `src/sim/instantane.js` (pur) : partie → message → partie affichable. La carte est envoyée une fois à l'entrée.
- `src/ui/salon.js` : seul nouveau fichier qui parle au réseau ; tout texte reçu n'entre dans la page que par
  `textContent`.
- **Serveur de salons** `tools/salon/` : Python sans dépendance, WebSocket, `127.0.0.1:8030`, nginx `/api/salon`,
  service `tower-salon`. Il ne fait que **relayer** : salons en mémoire, **rien sur disque**, aucune adresse IP écrite,
  pas de journal d'accès. Limites en mémoire : essais de code par adresse (10 par minute), salons ouverts (20 au total,
  3 par adresse), taille et débit des messages ; origine de la page vérifiée.
- `tools/serveur.py` renvoie aussi `/api/salon` en local (port réglable, pour ne pas toucher au vrai service).
- **Hall** : `tools/hall/` reçoit les classements `campagne2`, `infini2`, `labyrinthe2` (deux pseudos, partage de l'or) ;
  `retirer-pseudo` agit sur les deux pseudos.

## Risques
- **Enfants / vie privée** : un inconnu peut deviner un code ; il n'entre pas sans accord, ne peut rien écrire à part
  son pseudo filtré, et les essais sont limités. Deux pseudos d'enfants sont liés sur une ligne du hall : accord des deux.
  Relecture `gardien-enfants` obligatoire aux lots 1 et 6.
- **Nouveau service exposé à internet** sur le serveur de la maison : verrouillage systemd comme `tower-hall`, relecture
  au lot 1.
- **Fluidité** : en mode infini tardif, les instantanés grossissent ; à mesurer au lot 2 (objectif : moins de 100 ko/s,
  jouable en 4G).
- **Hôte sur téléphone** : onglet en arrière-plan ou écran éteint = coupure.
- **Triche** : comme en solo, le hall croit ce que l'appareil de l'hôte envoie, dans les bornes de `regles.json`.
- **Ordre de mise en ligne** : serveurs avant le jeu (la même commande copie le jeu puis relance les services).

## Étapes (une PR par lot)
1. Serveur de salons, installation, écran « Jouer à deux » : créer, rejoindre, accepter.
2. Partie à deux en bourse commune, campagne et cartes aléatoires : gestes, instantanés, « Prêt », pause, vitesse.
3. Chacun sa bourse.
4. Coupure, retour de l'invité, continuer seul.
5. Les autres modes : infini, boss rush, mutateurs, cartes dessinées, défi, labyrinthe.
6. Progression des deux joueurs et hall « à deux ».

## État
- Lot 1 fait (salons, installation, écran « Jouer à deux »), relu par `gardien-enfants`. La fermeture « après 5 minutes sans
  l'hôte » et le retour sont faits au lot 4 : jusque-là le salon ferme dès que l'hôte part.
- Lot 2 fait (partie à deux en bourse commune, campagne et cartes aléatoires). En attendant le lot 4 : si l'invité part, la
  partie de l'hôte attend en pause et reprend s'il est de nouveau accepté ; si la liaison de l'hôte coupe, elle est perdue.
  En attendant le lot 6 : une partie à deux n'enregistre ni record ni déblocage et ne va pas au hall.

## Critères d'acceptation
**Lot 1**
1. [~] Un code créé sur un appareil permet à un second de demander à entrer ; refusé, il ne reçoit rien ; accepté, les deux
   voient l'autre pseudo. — *Test serveur + manipulation.*
2. [x] Un troisième joueur, un mauvais code répété, un message trop gros ou une autre origine sont refusés. — *Test.*
3. [x] Le serveur n'écrit aucun fichier. — *Test + relecture.*

**Lot 2**
4. [x] Un instantané relu donne le même affichage que la partie de l'hôte (tours, ennemis, or, vies, vague, pouvoirs). — *Test.*
5. [~] L'invité pose, améliore, vend, cible et lance un pouvoir ; les refus (or, case) lui reviennent avec la raison. — *Test + manipulation.*
6. [x] La vague part aux deux « Prêt » ou au bout du compte ; la vitesse ne monte qu'à deux. — *Test.*
7. [x] Un geste inconnu ou mal formé ne change rien et ne casse pas la partie. — *Test.*

**Lot 3**
8. [ ] La somme des deux bourses suit exactement l'or du solo à gestes égaux. — *Test.*
9. [ ] Un joueur ne peut ni améliorer, ni vendre, ni régler la tour de l'autre. — *Test.*
10. [ ] « Donner 50 » déplace exactement 50 or ; refusé avec moins de 50 ou en bourse commune. — *Test.*

**Lot 4**
11. [ ] Coupure : pause ; retour avant 5 minutes : la partie reprend ; continuer seul : or et tours repris, rien de classé. — *Test + manipulation.*

**Lot 5**
12. [ ] Chaque mode de la liste se lance et se termine à deux ; au labyrinthe, les poses prévues des deux s'appliquent. — *Test + manipulation.*

**Lot 6**
13. [ ] Une victoire débloque chez les deux ; les records solo sont inchangés. — *Test.*
14. [ ] Le hall refuse un envoi sans les deux pseudos valides, range une équipe avec un enfant chez les enfants et lui
    applique les filtres. — *Test serveur.*

**Tous les lots**
15. [ ] `npm test` passe ; `src/sim/` n'importe ni l'affichage ni le réseau ; le jeu seul se comporte comme avant. — *`npm test`, grep.*
16. [ ] Essai réel entre deux appareils, dont un hors du réseau de la maison. — *Manipulation.*

## Décisions de Thibault (2026-12-03)
- Coopération d'abord ; duel en spec 028.
- Partage de l'or au choix à la création, **bourse commune cochée d'avance**.
- Code + accord de l'hôte.
- Vague à deux « Prêt », pause libre ; vitesse : hausse à deux.
- Recharge des pouvoirs commune.
- **Tous les modes**.
- Coupure : pause, retour de l'invité, l'hôte peut finir seul.
- Hall « à deux » : campagne, infini, labyrinthe ; une équipe avec un enfant va chez les enfants.
- Défi de la semaine jouable à deux, non classé ; course contre un fantôme laissée en solo.
- Envoi au hall « à deux » avec l'accord des deux joueurs.
- Lot 1, après relecture : le filtre des pseudos de salon protège celui qui lit.
- Lot 1, après relecture : refus définitif, demande qui expire après 60 s, salon fermé à la troisième demande sans accord.
- Lot 1, après relecture : un salon sans invité accepté ferme au bout de 15 minutes.
- Continuer seul : la partie n'est classée nulle part ; une victoire débloque.
- Don d'or : bouton « Donner 50 » en mode chacun sa bourse.
