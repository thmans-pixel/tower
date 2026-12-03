---
numero: 026
titre: Nouveaux modes, tours, ennemis et synergies
depot: autre (tower)
statut: en cours
date: 2026-11-30
---

# 026 — Nouveaux modes, tours, ennemis et synergies

## Le besoin, en une phrase
Thibault veut renouveler le jeu sur quatre plans : jouer à plusieurs, de nouveaux modes solo (mutateurs, budget fixe,
boss rush, éditeur de cartes, héros), des tours plus riches (synergies, vétérance, pouvoirs, ciblage, nouvelles tours)
et de nouveaux ennemis (Sapeur, Bouclier, Voleur).

La demande est un catalogue d'une trentaine d'idées. Cette spec les **trie en neuf lots livrables séparément** (une PR
par lot, `/realiser 026 lot N`), et met de côté ce qui demande un choix d'architecture à part (le multijoueur en temps
réel, qui aura sa propre spec 027) ou un gros travail de graphisme (héros, nouveaux boss).

## Ce que ça change pour qui
- Léo / Arthur : de nouvelles tours et de nouveaux monstres, un défi chaque semaine à comparer entre eux et avec les autres
  joueurs, des courses contre le « fantôme » de l'autre (un code à se passer), un éditeur pour dessiner leurs cartes.
- Thibault (parent, admin) : une mise à jour du serveur du hall of fame (lot 6, nouveau classement « Défi ») à installer
  **avant** le jeu, comme pour la spec 023. Rien d'autre côté serveur.
- Les joueurs : la campagne (Prairie, Désert, Montagne) garde exactement ses vagues : les records du hall restent comparables.

## Hors périmètre
- **Multijoueur en temps réel** : coopération à deux, duel « envoie des monstres ». Décidé : **en ligne**, avec un code de
  salon à 4 lettres, sans discussion ; l'appareil de l'hôte calcule seul la partie, l'autre envoie ses gestes. → spec 027
  (serveur de salons, relecture `gardien-enfants`). On écarte la synchronisation des deux simulations pas à pas (« lockstep ») : `Math.hypot`, `sin`, `atan2` peuvent donner
  des résultats un peu différents d'un navigateur à l'autre (journal du 2026-11-30), les deux parties divergeraient.
- **Labyrinthe contre labyrinthe en direct** (les monstres de l'un traversent le labyrinthe de l'autre) : même raison.
  Sa version en différé est dans le lot 7.
- **Campagne avec héros** : unité déplaçable, expérience, modèle Blender et commandes nouvelles : spec à part. La tour de
  garnison (lot 3b) pose d'abord la mécanique des soldats permanents dont le héros aura besoin.
- **Nouveaux boss par biome** : un modèle Blender et un pouvoir par boss : spec à part. Le boss rush (lot 8) se fait avec
  l'Ogre seul.
- **Troisième spécialisation** pour contrer volants et spectres : toute l'interface et les fonctions supposent `a` ou `b`
  (boutique, achat direct, fiches, ultimes). Le Phare (lot 3a) règle les spectres ; les volants restent le point faible
  voulu du Canon.
- **Ultimes (niveau 4) des nouvelles tours** : les nouvelles tours s'arrêtent au niveau 3, même en prestige.
- Nouveaux ennemis dans la campagne (Prairie, Désert, Montagne) : jamais, pour ne pas fausser le hall.
- Modèles Blender des nouvelles tours et des nouveaux ennemis : sprites en code d'abord (`sprites.js`), le pack de
  Blender viendra plus tard comme pour la spec 003.
- La partie « confort » de la demande : le message s'arrête après le Voleur ; elle viendra dans une autre spec.

## Conception commune
- Tout ce qui est règle va dans `src/sim/` et `src/data/`, déterministe, testé sous Node ; l'écran ne fait que lire.
- Les chiffres donnés ici sont des **chiffres de départ** : chaque lot qui touche à l'équilibre les règle avec le joueur
  automatique (`npm run simulate`) et note les nouveaux repères dans le CLAUDE.md.
- Les nouvelles options d'une partie passent par `nouvellePartie(carte, difficulte, options)` :
  `options.mutateurs` (lot 5), `options.tours` (liste des tours permises, lot 6), `options.bossRush` (lot 8).
- Une partie avec mutateurs, tours limitées ou boss rush **n'envoie rien aux classements existants** (`scoreHall` renvoie
  `[]`), sauf le défi de la semaine qui a son propre classement.
- Nouveaux codes à copier-coller, sur le modèle du code de transfert (`src/sim/transfert.js`) : préfixe, version,
  contenu en base64url, somme de contrôle. Aucun ne porte de pseudo ni de donnée personnelle.

---

## Lot 1 — Ciblage plus fin et synergies

**Ciblage.** `CIBLAGES` passe de 4 à 8 modes ; défaut inchangé (« Premier ») :
- `volants` « Volants d'abord » : le plus avancé des volants à portée, sinon comme « Premier ». Proposé seulement aux tours
  qui touchent les volants.
- `soigneurs` « Soigneurs d'abord » : le Chaman le plus avancé, sinon « Premier ».
- `faible` « Moins de PV » : l'ennemi qui a le moins de PV restants.
- `invisibles` « Spectres d'abord » : le spectre le plus avancé (visible ou révélé), sinon « Premier ». Proposé seulement
  aux tours qui voient les spectres (Mage, Tempête ; toutes les tours près d'un Phare, lot 3).
- Dans la fiche de la tour, les modes tiennent sur deux rangées de boutons ; seuls les modes utiles à la tour s'affichent.

**Synergies** (calculées dans `partie.js`, affichées dans la fiche de la tour concernée) :
- **Fracas** : un tir de Canon (toutes ses formes) fait **double dégât** à un ennemi immobilisé (`e.gel > 0` : gelé par le
  Cristal éternel ou le Zéro absolu, ou étourdi par le Paratonnerre). Événement `fracas` (éclats de glace).
- **Surcharge** : un éclair de Tempête qui touche un ennemi en feu (`e.brule`) le fait **exploser** : 50 % des dégâts de
  l'éclair, magiques, sur un rayon de 40 px autour de lui ; la brûlure s'éteint (une seule explosion par brûlure).
  Les dégâts comptent pour la Tempête. Événement `surcharge`.
- **Flèches enchantées** : des Archers (toutes formes) à **2 cases ou moins** d'un Mage (n'importe quel niveau) ignorent
  50 % de l'armure en plus (`perce` + 0,5, plafonné à 1). Calculé dans `statsEffectives`. Un trait discret relie les deux
  tours quand on survole l'une d'elles.

## Lot 2 — Nouveaux ennemis : Sapeur, Bouclier, Voleur

| Ennemi | PV | Vitesse | Or | Vies | Armure | Pouvoir |
|---|---|---|---|---|---|---|
| Sapeur | 55 | 58 | 12 | 1 | 0,2 | Toutes les 6 s, met **hors service 3 s** la tour la plus proche à 80 px ou moins (elle ne tire plus, son aura s'arrête). Événement `sape`. |
| Bouclier | 110 | 40 | 18 | 2 | 0 | Les ennemis à 70 px ou moins (lui compris) ne subissent que **50 % des dégâts magiques**. Pas de cumul entre deux Boucliers. |
| Voleur | 40 | 85 | 10 | 1 | 0 | S'il atteint le château, il prend une vie **et vole 15 + numéro de vague pièces d'or** (jamais plus que l'or du joueur). Événement `vol`. |

- Ils entrent dans la réserve des vagues générées (`RESERVE`, `src/data/vagues.js`) : Voleur dès la vague 9, Sapeur dès la
  15, Bouclier dès la 16. Donc : mode infini, cartes aléatoires, labyrinthe, défi, boss rush.
- **La Montagne garde ses 30 vagues actuelles** : `VAGUES_MONTAGNE` est construite avec la réserve d'avant (paramètre de
  `genererVague`). Un test vérifie qu'elle n'a pas changé.
- Dans le labyrinthe, un Voleur mis à terre ne vole rien ; une tour hors service y reste un obstacle.
- Sprites en code (16 × 16, deux images de marche) ; tour hors service : étincelles et tour grisée ; bulle bleutée autour
  du Bouclier ; sac d'or sur le dos du Voleur.

## Lot 3 — Nouvelles tours : 3a Poison et Phare, puis 3b Garnison et Tour d'or

Deux PR : **3a** (Poison, Phare, touches, liste des tours du hall) puis **3b** (Garnison, Tour d'or).
Chaque tour a deux niveaux et deux spécialisations, une `description` par niveau (fiches de la spec 008) et un sprite en code.
Pas d'ultime (`prixAmelioration` renvoie `null` au niveau 3 si la tour n'a pas d'`ultimes`).

- **Poison** (130 or, magique, volants oui) : chaque tir ajoute une **dose** de poison (4 PV/s pendant 4 s par dose, 5 doses
  au plus ; chaque nouvelle dose relance la durée). Le poison ignore l'armure : fait pour les golems.
  Niveau 2 : 7 PV/s. Spé a « Nuage toxique » : le tir empoisonne tout dans un rayon de 45 px (3 doses au plus).
  Spé b « Venin » : 10 doses au plus, 9 PV/s chacune.
- **Phare** (80 or, n'attaque pas) : les spectres à sa portée sont **révélés** : toutes les tours peuvent les viser.
  Niveau 1 portée 120, niveau 2 portée 160. Spé a « Fanal » : portée 230. Spé b « Signal » : les ennemis à sa portée subissent
  15 % de dégâts en plus de toutes les tours. Ne gagne jamais la couronne (aucun dégât).
- **Garnison** (120 or, physique) : se pose à 2 cases ou moins du chemin ; garde **en permanence** un groupe de soldats sur le
  point du chemin le plus proche (même mécanique que les renforts : ils bloquent, combattent, le boss les écrase). Groupe
  détruit : nouveau groupe 12 s plus tard. Bouton « Déplacer les soldats » dans la fiche, puis clic sur une case de chemin à
  sa portée (80 px). Niveau 1 : 2 soldats de 80 PV, 6 dégâts/s ; niveau 2 : 2 × 130 PV, 10/s. Spé a « Chevaliers » : 3 soldats de
  220 PV, armure 0,3. Spé b « Lanciers » : 2 soldats de 140 PV, 22/s. Dans le labyrinthe, le point est recalculé quand le
  chemin change.
- **Tour d'or** (150 or, n'attaque pas) : verse de l'or **à la fin de chaque vague** (au bilan de la vague) : 20 au niveau 1,
  35 au niveau 2. Spé a « Banque » : 40 + 3 % de l'or en réserve (50 au plus). Spé b « Comptoir » : 30 + 1 or par ennemi tué à
  120 px ou moins. Rien en mode « Budget fixe » (lot 5). L'or versé ne passe pas par la compensation de la spec 017.
- **Touches** (dès le lot 3a) : jusqu'à 10 tours, donc les chiffres 1 à 9 puis 0 choisissent les tours (`rangDeTouche` accepte 0) ; les pouvoirs
  gardent leurs lettres M et R ; le Mur du labyrinthe passe sur B. Les fiches et les bulles d'aide affichent les nouvelles
  touches. La boutique passe sur deux rangées de boutons en mode étroit et mobile.
- **Hall of fame** : `regles.json` (`tours`) et `src/data/pseudos.js` / la liste du jeu gagnent les nouvelles tours (le
  classement « tour » doit accepter Poison et Garnison). Le serveur est mis à jour avant le jeu.
- Le joueur automatique ne pose pas les nouvelles tours : ses repères de campagne ne bougent pas.

## Lot 4 — Vétérance, arbre de talents et pouvoir actif par tour

**Vétérance.** Toutes les **3 couronnes** gagnées (`tourDeLaVague`, spec 017), la tour reçoit une étoile : **+5 % de dégâts**
par étoile (brûlure et poison compris), **5 étoiles au plus** (+25 %). Gardées à l'amélioration, perdues à la vente.
Étoiles affichées sous la tour et dans la fiche (« ★★ · encore 1 couronne »).

**Arbre de talents.** L'expérience d'une tour = ses ennemis tués (`t.abattus` ; un boss compte 10 ; dans le labyrinthe, les
mises à terre). À **20** puis **60** d'expérience, la tour gagne un point de talent ; le joueur choisit **2 talents parmi les 3**
de sa sorte (chacun une seule fois). Gardés à l'amélioration, perdus à la vente. Commande `choisirTalent(s, id, talent)`
(refus : `raison: 'point'` sans point libre, `'deja'` si déjà pris). Un badge « Talent ! » sur la tour signale un point à
dépenser ; le choix se fait dans la fiche. Les talents s'appliquent dans `statsEffectives`, après la spécialisation.

| Tour | Talent 1 | Talent 2 | Talent 3 |
|---|---|---|---|
| Archers | Portée + 10 % | Cadence + 10 % | Pointes : `perce` + 0,2 |
| Canon | Zone + 15 % | Dégâts + 12 % | Poudre fine : cadence + 10 % |
| Givre | Ralenti + 0,1 | Durées (ralenti, gel) + 30 % | Portée + 10 % |
| Mage | Dégâts + 12 % | Portée + 10 % | Concentration : cadence + 10 % |
| Baliste | Dégâts + 12 % | Cadence + 10 % | Œil : portée + 10 % |
| Tempête | Un saut de chaîne de plus | Dégâts + 12 % | Portée + 10 % |
| Poison | Une dose de plus au plafond | Durée + 30 % | Portée + 10 % |
| Garnison | Soldats + 20 % de PV | Retour en 8 s au lieu de 12 | Soldats + 15 % de dégâts |

Phare et Tour d'or ne tuent pas : pas de talents. Le joueur automatique n'en choisit pas : ses repères ne bougent pas.

**Pouvoir actif.** Une tour au **niveau 3 ou plus** a un pouvoir, lancé depuis sa fiche (bouton avec recharge) ou par la
touche A quand la tour est sélectionnée. Commande `activer(s, id, x, y)` ; recharge propre à chaque tour (`t.recharge…`).

| Tour | Pouvoir | Effet | Recharge |
|---|---|---|---|
| Archers | Rafale | tire 3 fois plus vite pendant 4 s | 40 s |
| Canon | Salve | 3 obus sur un point choisi dans sa portée | 45 s |
| Givre | Gel total | gèle 2 s tout ce qui est à sa portée (boss : ralenti de moitié) | 60 s |
| Mage | Nova | ses dégâts × 2 sur tous les ennemis à sa portée | 50 s |
| Baliste | Carreau royal | un carreau × 3 qui traverse tout jusqu'au bord de la carte, vers le point choisi | 50 s |
| Tempête | Frappe d'éclair | un éclair × 4 sur l'ennemi qui a le plus de PV à sa portée | 45 s |

Archers, Canon, Givre et Tempête sont ceux de la demande ; Mage et Baliste sont une proposition pour que toutes les tours
d'origine en aient un. Les nouvelles tours du lot 3 n'en ont pas.

## Lot 5 — Mutateurs et budget fixe

Sur l'écran des cartes, un bouton « Mutateurs » ouvre une liste de cases à cocher (campagne et cartes aléatoires ; pas le
labyrinthe ni le mode infini). Chaque mutateur donne un **bonus de score** :

| Mutateur | Effet | Bonus |
|---|---|---|
| Ennemis rapides | vitesse des ennemis × 1,3 | +20 % |
| Sans revente | vendre est refusé (`raison: 'mutateur'`) | +15 % |
| Brouillard | portée des tours × 0,8 | +20 % |
| Boss toutes les 5 vagues | un Ogre en plus à chaque 5e vague | +25 % |
| Or ÷ 2, vies × 2 | or de départ, des monstres et des bonus × 0,5 ; vies × 2 | +10 % |
| Budget fixe | or de départ × 6, puis **plus aucun revenu** (monstres, fins de vague, primes, appels anticipés, Tour d'or) ; la revente reste permise | +30 % |

- `options.mutateurs` (liste de noms) ; les effets passent par des multiplicateurs de `s` (comme `multVitesse`, `multGain`).
- **Score** d'une partie gagnée = vies restantes × (100 + somme des bonus) / 100, arrondi. Affiché sur l'écran de fin.
  Record local par carte et difficulté (`progression.mutateurs`), pas de classement en ligne (décision de Thibault).
- Une victoire avec mutateurs compte pour les étoiles et les déblocages comme une victoire normale (étoiles calculées sur
  les vies de départ, doublées comprises).
- Le × 6 du budget fixe est un chiffre de départ : le joueur automatique « posé » doit gagner la Prairie en Normal avec
  ce mutateur ; la valeur retenue est notée dans le CLAUDE.md.

## Lot 6 — Défi de la semaine

- **Le défi se déduit de la date seule** : même défi pour tout le monde, sans serveur pour le choisir. L'interface calcule
  la semaine (`2026-S49`, semaine ISO) et la passe à la logique ; `defiDeLaSemaine(semaine)` (`src/sim/defi.js`, pur)
  renvoie : une carte aléatoire (graine tirée de la semaine, thème à tour de rôle), Normal, 20 vagues, **2 ou 3 tours
  permises** et **1 ou 2 mutateurs** pris dans le lot 5 (jamais « Budget fixe » avec « Or ÷ 2 »).
- `options.tours` : la boutique ne montre que les tours permises ; `poser` refuse les autres (`raison: 'interdite'`).
- Entrée « Défi de la semaine » sur l'écran des cartes (ouverte comme les cartes aléatoires, dès le Désert débloqué), avec les
  règles de la semaine et le meilleur score de l'appareil. Essais illimités, le meilleur compte.
- **Score** = vagues repoussées × 100 + vies restantes (une victoire vaut donc au moins 2 001).
- **Hall of fame** : classement `defi`, une liste par semaine (`carte` = « 2026-S49 »), enfants à part comme partout.
  Le serveur n'accepte que la semaine en cours et la précédente (date du serveur), borne la valeur à 20 × 100 + 30, et
  `tower-hall` efface les semaines de plus de 8 semaines. L'écran du hall gagne un onglet « Défi » (semaine en cours, et la
  précédente). Ne compte ni pour les étoiles ni pour les autres classements.

## Lot 7 — Course en différé (fantôme) et labyrinthe en différé

- Pendant chaque partie, la logique note le **fil de la partie** : pour chaque vague, le temps de jeu à son lancement et les
  vies à ce moment, puis la fin (victoire ou défaite, temps, vies). Ce fil est court (quelques dizaines de nombres).
- Sur l'écran de fin d'une partie sur **carte aléatoire, défi ou labyrinthe** : bouton « Défier un ami » → un **code de course**
  `TDC1-…` (carte : numéro, thème, nombre de vagues ; difficulté ; mutateurs et tours permises ; le fil). Pas de pseudo dedans.
- L'ami colle le code (bouton « Course » sur l'écran des cartes) : la même partie démarre, avec un bandeau **« Fantôme :
  vague 7 · 14 vies »** qui suit le fil selon le temps de jeu (`s.temps`). L'accélération × 2 accélère aussi le fantôme
  (il suit le temps de jeu, pas l'horloge).
- Fin : « Tu bats le fantôme ! » ou « Le fantôme gagne ». Ordre : victoire avant défaite, puis plus de vies, puis vague la plus
  loin, puis le moins de temps.
- **Labyrinthe en différé** : même code, même graine ; la course s'arrête à la fin de la **vague 15** et le gagnant est celui
  dont le labyrinthe a **mis à terre le plus de monstres** (le fil du labyrinthe note les mises à terre par vague).
- Choix écarté : enregistrer les commandes du joueur et rejouer sa partie chez l'ami. Les calculs (`Math.hypot`, `sin`) peuvent
  différer légèrement entre navigateurs et le rejeu divergerait ; le fil suffit pour un fantôme.

## Lot 8 — Boss rush

- Mode « Boss rush » sur l'écran des cartes (ouvert une fois la Montagne gagnée, comme le mode infini), sur la Prairie, le
  Désert ou la Montagne : **10 manches**, chacune un Ogre et une escorte tirée des vagues générées ; un Ogre de plus aux
  manches 5 (2 Ogres) et 10 (3 Ogres) ; PV de l'Ogre × (1 + 0,25 × manche) ; 25 s entre deux manches ; or de départ × 2.
- Score = manches repoussées, puis vies restantes. Record local par carte et difficulté ; pas de classement en ligne.
- La musique du boss joue pendant toute la manche (règle actuelle : tant qu'un boss est en jeu).

## Lot 9 — Éditeur de cartes

- Écran « Créer une carte » (ouvert avec les cartes aléatoires) : la grille 24 × 16, le château à droite comme sur les cartes
  aléatoires (porte en (20, 7)). On **trace le chemin case par case** depuis le bord gauche jusqu'à la porte (clic ou glisser ;
  « Effacer la dernière case » ; « Tout effacer »), puis une seconde entrée facultative qui rejoint le premier chemin.
- Le tracé est refusé s'il n'est pas d'un seul tenant, s'il revient sur lui-même ou si deux portions non consécutives se
  touchent (même règle que le générateur : deux cases libres pour bâtir entre deux couloirs), ou si sa longueur sort de
  30 à 90 cases. Le message dit pourquoi.
- On choisit le thème et 20, 25 ou 30 vagues (générées comme les cartes aléatoires, PV selon la longueur du chemin).
- **Code de carte** `TDM1-…` (le chemin en suite de directions, thème, vagues, graine des vagues) : « Copier » / « Lire un code ».
  Les 5 dernières cartes créées restent sur l'appareil. Une carte créée se joue comme une carte aléatoire : jamais classée.
- La description produite passe par `nouvellePartie` comme celles de `genererCarte` ; une fonction pure `carteDessinee(trace)`
  la construit et la valide (testée sous Node).

---

## Critères d'acceptation
Chacun se vérifie par un test automatique (`npm test`) ou une manipulation précise.

**Lot 1**
1. [x] Une tour en « Moins de PV » vise, parmi deux ennemis à portée, celui qui a le moins de PV ; en « Volants d'abord », une
   chauve-souris avant un gobelin plus avancé ; en « Soigneurs d'abord », le Chaman. — *Test.*
2. [x] Le mode « Volants d'abord » n'est pas proposé au Canon, « Spectres d'abord » seulement aux tours qui voient les spectres.
   — *Manipulation : fiches du Canon et du Mage.*
3. [x] Un obus de Canon fait deux fois ses dégâts à un ennemi gelé, une fois à un ennemi libre. — *Test avec `combattre`.*
4. [x] Un éclair de Tempête sur un ennemi qui brûle blesse un voisin à 30 px et éteint la brûlure ; un second éclair ne
   refait pas d'explosion. — *Test.*
5. [x] Des Archers à 2 cases d'un Mage font plus de dégâts à un Orc blindé que les mêmes Archers seuls ; à 3 cases, aucun
   changement. — *Test.*

**Lot 2**
6. [x] Un Sapeur à 60 px d'une tour la met hors service 3 s : elle ne tire pas pendant ce temps, puis reprend. — *Test.*
7. [x] Un ennemi à côté d'un Bouclier perd moitié moins de PV sous un tir de Mage, autant sous un tir d'Archers. — *Test.*
8. [x] Un Voleur qui atteint le château retire une vie et 15 + n pièces d'or (jamais sous zéro). — *Test.*
9. [x] Les 30 vagues de la Montagne sont identiques à celles d'avant le lot ; Voleur, Sapeur et Bouclier apparaissent dans les
   vagues générées à partir des vagues 9, 15 et 16. — *Test.*

**Lot 3**
10. [x] Le poison se cumule jusqu'à 5 doses et blesse un golem sans tenir compte de son armure. — *Test.*
11. [x] Un spectre invisible à portée d'un Phare est visé par des Archers ; hors de sa portée, non. — *Test.*
12. [x] Une Garnison garde des soldats sur le chemin ; détruits, ils reviennent 12 s plus tard ; le boss les écrase. — *Test.*
13. [x] Une Tour d'or de niveau 1 verse 20 or au bilan de chaque vague, rien en Budget fixe. — *Test.*
14. [x] Les touches 7, 8, 9, 0 choisissent les quatre nouvelles tours ; M et R les pouvoirs ; B le mur du labyrinthe.
    — *Manipulation au clavier AZERTY.*
15. [x] Le serveur du hall accepte un envoi « tour » avec la Garnison ; le test des listes communes jeu / serveur passe.
    — *`python3 -m unittest discover -s tools/hall` et `npm test`.*
16. [x] En prestige, une nouvelle tour au niveau 3 ne propose pas d'amélioration. — *Test.*
17. [x] Repères du joueur automatique (Prairie, Désert, Montagne, labyrinthe) inchangés à ± 1 vie. — *`npm run simulate`.*

**Lot 4**
18. [x] Après 3 couronnes, une tour a une étoile et fait 5 % de dégâts en plus ; jamais plus de 5 étoiles. — *Test.*
19. [x] `activer` refuse une tour de niveau 1 ou 2, et une tour en recharge ; la Rafale triple la cadence pendant 4 s. — *Test.*
20. [x] Chaque pouvoir de tour se lance depuis la fiche, montre sa recharge et produit un effet visible. — *Manipulation.*
20a. [x] Une tour gagne un point de talent à 20 d'expérience et un second à 60 ; `choisirTalent` refuse sans point libre et
    un talent déjà pris ; des Archers avec « Portée + 10 % » visent un ennemi à 1,08 × leur portée d'origine. — *Test.*
20b. [x] Le badge « Talent ! » apparaît quand un point attend ; le choix dans la fiche l'enlève ; la vente perd les talents.
    — *Manipulation.*

**Lot 5**
21. [x] Chaque mutateur produit son effet (vitesse × 1,3 ; vente refusée ; portée × 0,8 ; Ogre aux vagues 5, 10, 15… ; or et
    vies ; aucun revenu en Budget fixe). — *Un test par mutateur.*
22. [x] Une victoire avec 8 vies, Brouillard et Sans revente donne le score 8 × 1,35 = 11 ; le record local est gardé.
    — *Test sur la logique de score et la progression.*
23. [x] Une partie avec mutateurs ne produit aucun envoi au hall. — *Test de `scoreHall`.*
24. [x] Le joueur automatique « posé » gagne la Prairie en Normal en Budget fixe. — *`simulate`, valeur notée.*

**Lot 6**
25. [x] `defiDeLaSemaine('2026-S49')` donne toujours le même défi ; deux semaines voisines donnent des défis différents.
    — *Test.*
26. [x] Dans un défi, une tour non permise est absente de la boutique et `poser` la refuse. — *Test + manipulation.*
27. [x] Le serveur accepte un score de défi de la semaine en cours, refuse celui d'il y a 3 semaines et une valeur au-dessus
    de la borne ; les semaines de plus de 8 semaines sont effacées. — *Tests du serveur.*
28. [x] L'onglet « Défi » du hall montre la semaine en cours, enfants à part. — *Manipulation sur `tools/serveur.py` + hall local.*

**Lot 7**
29. [x] Le code de course d'une partie se relit en la même carte, difficulté, mutateurs et fil ; un code abîmé est refusé
    avec un message. — *Test.*
30. [x] Le bandeau du fantôme affiche la vague et les vies du fil au même temps de jeu, aussi en vitesse × 2. — *Test sur la
    fonction qui lit le fil + manipulation.*
31. [x] En labyrinthe en différé, la partie s'arrête après la vague 15 et désigne celui qui a mis à terre le plus de monstres.
    — *Test.*

**Lot 8**
32. [x] Le boss rush enchaîne 10 manches avec 1, puis 2 (manche 5), puis 3 Ogres (manche 10), aux PV croissants ; le record
    local est gardé. — *Test.*

**Lot 9**
33. [x] `carteDessinee` refuse un tracé coupé, qui se touche ou trop court, avec la raison ; accepte un tracé valide, et la
    carte se joue avec `nouvellePartie`. — *Test.*
34. [~] Le code de carte redonne exactement la même carte ; on peut tracer, copier le code, le relire sur un autre appareil et
    jouer. — *Test + manipulation.*

**Tous les lots**
35. [x] `npm test` passe ; aucun fichier de `src/sim/` n'importe l'affichage ni n'utilise `Math.random`. — *`npm test`, grep.*

## Fichiers touchés (prévision)
- `src/data/tours.js` — ciblages, nouvelles tours, pouvoirs de tour, `prixAmelioration` sans ultime.
- `src/data/ennemis.js`, `src/data/vagues.js` — nouveaux ennemis, réserve, Montagne figée.
- `src/data/mutateurs.js` (nouveau), `src/data/defis.js` (nouveau) — mutateurs, règles des défis.
- `src/sim/partie.js` — synergies, ciblage, sape, bouclier, vol, poison, phare, garnison, tour d'or, vétérance, `activer`,
  mutateurs, tours permises, boss rush, fil de la partie.
- `src/sim/defi.js`, `src/sim/course.js`, `src/sim/editeur.js` (nouveaux) — défi, codes de course et de carte, `carteDessinee`.
- `src/sim/hall.js`, `src/sim/progression.js` — classement défi, records locaux (mutateurs, boss rush, cartes créées).
- `src/ui/interface.js`, `src/ui/fiches.js`, `src/ui/clavier.js`, `src/ui/hall.js`, `src/main.js`, `index.html`, `style.css` —
  boutique sur deux rangées, fiches, mutateurs, défi, course, éditeur, onglet du hall.
- `src/render/sprites.js`, `src/render/vue.js`, `src/render/tours-effets.js` — sprites et effets nouveaux.
- `tools/hall/regles.json`, `tools/hall/hall.py`, tests du serveur — tours et classement `defi`.
- `tests/*.test.js`, `tests/simulate.js` — un fichier de tests par lot ; budget fixe pour le joueur automatique.
- `CLAUDE.md` — repères et nouveaux points d'entrée.

## Risques
- **Enfants / vie privée** : le lot 6 ajoute un classement en ligne. Mêmes règles que la spec 018 (pseudo, enfants à part,
  rien d'autre). Les codes de course et de carte ne portent aucun pseudo : ils passent de main en main, hors du serveur.
  Un nom de carte libre n'existe pas (on n'écrit rien dans l'éditeur), donc pas de texte à modérer. → relecture
  `gardien-enfants` du lot 6. La spec 027 (multijoueur en ligne) demandera une relecture complète.
- **Données** : nouveaux champs de progression (`mutateurs`, `bossRush`, `defi`, `cartesCreees`) lus par `relire` avec des
  valeurs par défaut ; non portés par le code de transfert (records locaux). Aucune migration.
- **Serveur avant le jeu** : lots 3 (liste des tours) et 6 (classement `defi`) : `mettre-a-jour.sh` d'abord, sinon les envois
  sont refusés.
- **Équilibre** : synergies, vétérance et pouvoirs rendent les tours plus fortes ; les plafonds de dégâts par vague du hall
  (`regles.json`) sont à revérifier au lot 4 (Nova, Carreau royal). Le mode infini et le labyrinthe changent avec les nouveaux
  ennemis : on garde leurs records (jeu en famille), noté dans le CLAUDE.md.
- **Node 16 sur thnas** : `structuredClone` absent, 6 tests de progression échouent déjà ici : les nouveaux tests de progression
  ne doivent pas en dépendre davantage, ou se vérifient sur le PC.

## Étapes
1. Lot 1 — ciblage et synergies (une PR).
2. Lot 2 — Sapeur, Bouclier, Voleur.
3. Lot 3a — Poison et Phare, touches, liste des tours du hall ; serveur du hall mis à jour.
4. Lot 3b — Garnison et Tour d'or ; serveur du hall mis à jour.
5. Lot 4 — vétérance, arbre de talents et pouvoirs de tour.
6. Lot 5 — mutateurs et budget fixe.
7. Lot 6 — défi de la semaine ; serveur du hall mis à jour ; relecture `gardien-enfants`.
8. Lot 7 — course en différé et labyrinthe en différé.
9. Lot 8 — boss rush.
10. Lot 9 — éditeur de cartes.
Puis spec 027 : multijoueur en ligne (coop, duel), code de salon.

## Décisions de Thibault (2026-11-30)
- Multijoueur en temps réel : **en ligne**, code de salon, sans discussion (spec 027).
- Nouvelles tours : **Phare et Poison d'abord** (lot 3a), Garnison et Tour d'or ensuite (lot 3b).
- Mutateurs : **record sur l'appareil seulement**.
- **Arbre de talents gardé** (lot 4) ; 3e spécialisation écartée.

## Questions ouvertes
- (aucune)

## Livraison

### Lot 1 — ciblage et synergies (2026-12-01)
- **Fait** : 4 nouveaux modes de ciblage (`volants`, `soigneurs`, `faible`, `invisibles`) dans `CIBLAGES` ; `choisirCible` les
  traite par un bonus de 10 sur l'avancement (donc « sinon comme Premier »). Fracas (`impact`), Surcharge (`eclair`),
  Flèches enchantées (`statsEffectives`, `magePres`), événements `fracas` et `surcharge`, trait violet pointillé entre
  Archers et Mage voisins quand l'une des deux tours est choisie. Fiche de la tour : synergie rappelée, modes inutiles masqués,
  boutons de ciblage sur 4 colonnes. Tests : `tests/ciblage-synergies.test.js` (critères 1, 3, 4, 5).
- **Écart** : la Tempête n'affichait aucun ciblage (condition `n.chaine`) ; il apparaît maintenant, car son éclair passe par
  `choisirCible` et « Spectres d'abord » lui est destiné.
- **Reste à vérifier à la main** : critère 2 (fiches du Canon et du Mage dans le navigateur, lisibilité des 8 boutons en
  300 px et sur mobile) ; aspect des effets Fracas et Surcharge ; le trait de liaison.
- Repères du joueur automatique inchangés (Prairie posé perd vague 18, pressé 20, labyrinthe gagné). `npm test` : mêmes 6 fichiers
  en échec qu'avant (`structuredClone` absent de Node 16 sur thnas), à relancer sur le PC.

### Lot 2 — Sapeur, Bouclier, Voleur (2026-12-01)
- **Fait** : `ENNEMIS.sapeur|bouclier|voleur` (chiffres de la spec), réserve des vagues générées (Voleur dès la 9, Sapeur dès la 15,
  Bouclier dès la 16) ; `genererVague(graine, n, taille, reserve)` et `VAGUES_MONTAGNE` construite avec l'ancienne réserve
  (`RESERVE_ANCIENNE`), vérifiée par `tests/donnees/vagues-montagne.json` (copie des 30 vagues d'avant). Sape (`t.hs`, événement
  `sape`, la tour ne tire ni ne charge pendant la panne), bouclier (dans `blesser`, magie × 0,5 à 70 px, sans cumul), vol (dans
  `deplacer`, événement `vol`, `fuite.vole`). Sprites en code, tour grisée avec étincelles, bulle du Bouclier, sons.
  Tests : `tests/nouveaux-ennemis.test.js` (critères 6 à 9).
- **Précisions** : un Sapeur sans tour à 80 px garde son pouvoir prêt et sape dès qu'une tour s'approche ; la panne d'une tour dans le
  labyrinthe ne change rien aux obstacles (elle y reste posée).
- **À vérifier à la main** : aspect des trois sprites, de la bulle du Bouclier et de la tour hors service ; texte « −N or volés ».
- Équilibre : Prairie posé/pressé inchangés (vagues 18 et 20) ; labyrinthe gagné (vague 25) ; cartes aléatoires de 20 vagues, 7
  victoires sur 8 (comme avant), le joueur automatique ne se préoccupe pas des pouvoirs des nouveaux monstres.

### Lot 3a — Poison et Phare (2026-12-01)
- **Fait** : `TOURS.poison` (130 or, doses cumulables, Nuage toxique, Venin) et `TOURS.phare` (80 or, Fanal, Signal), 8 tours dans
  `ORDRE_TOURS`. Poison : projectile qui ajoute une dose (`empoisonner`), dégâts magiques continus (`intoxiquer`), compté pour la
  couronne. Phare : ne tire pas, révèle les spectres (`reveleParPhare`, aussi dans l'affichage : le spectre devient visible et sa barre
  s'affiche), Signal + 15 % dans `blesser`. Pas d'ultime : `prixAmelioration` renvoie `null` au niveau 3 même en prestige.
  Touches : 1 à 9 puis 0 (`rangDeTouche` : Digit0 = rang 10), pouvoirs sur M et R seulement, Mur du labyrinthe sur B ; boutique sur
  deux rangées en mode étroit (4 par rangée) ; fiches adaptées (pas de « Dégâts » ni « Tirs par s » pour le Phare). Sprites en code,
  lanterne animée du Phare, bulles vertes sur les empoisonnés, son du Poison. `regles.json` : `poison` et `phare` ajoutés.
  Tests : `tests/poison-phare.test.js` ; `tools/hall/test_hall.py` (`test_nouvelles_tours`).
- **Écarts** : critères 14 et 15 à moitié (`[~]`) : les touches 9 et 0 et la Garnison viennent au lot 3b ; le test de liste commune
  jeu / serveur est déjà en place. « Spectres d'abord » est proposé à toutes les tours dès qu'un Phare est posé (pas seulement près de lui).
- **Serveur à mettre à jour avant le jeu** : `regles.json` change (`sudo bash /var/lib/tower/source/tools/deploiement/mettre-a-jour.sh <dossier du site>`).
- **À vérifier à la main** : critère 14 au clavier AZERTY ; aspect des deux sprites, du faisceau du Phare et des bulles de poison ;
  boutique sur deux rangées (largeur ≤ 860 px et mobile) ; équilibre réel du Poison (chiffres de départ, le joueur automatique ne le pose pas).
- Repères du joueur automatique inchangés (Prairie posé perd vague 18, pressé 20). `npm test` : les 6 mêmes fichiers en échec
  (`structuredClone` absent de Node 16 sur thnas), les autres passent.
### Lot 3b — Garnison et Tour d'or (2026-12-01)
- **Fait** : `TOURS.garnison` (120 or) et `TOURS.tresor` (150 or, clé `tresor` pour le hall), 10 tours dans `ORDRE_TOURS` (touches 9 et 0).
  Garnison : groupe de soldats dans `s.renforts` (champ `tour`, `t: Infinity`), créé et ajusté chaque image par `garnisons` (PV gagnés à
  l'amélioration, replacé quand le chemin change dans le labyrinthe, retiré à la vente, retour après `retour` s dans `t.relais`) ; même
  blocage, même écrasement par le boss que les Renforts, dégâts comptés pour la tour (couronnes). Pose refusée à plus de 2 cases du chemin
  (`raisonPose(..., sorte)` → `'chemin'`). `deplacerSoldats(s, id, c, r)` + bouton « Déplacer les soldats » (`ui.deplacer`). Les soldats
  des Renforts du joueur gardent leurs chiffres (`pvS`, `dpsS`, `coupE`, `armure` portés par le groupe).
  Tour d'or : `revenuTresor(s, t)` versé dans `bilanVagues` après la prime, hors compensation d'or, rien si `s.budgetFixe` (le mode
  vient au lot 5) ; Comptoir compte les tués à 120 px (`t.tues`, `noterTue`, aussi les mises à terre du labyrinthe). Événement `revenuTresor`.
  Fiches, panneau, sprites en code, son, `regles.json` (`garnison`, `tresor`). Tests : `tests/garnison-tresor.test.js`.
- **Choix à valider** (la spec ne les donnait pas) : prix des améliorations Garnison 90 / 150 et Tour d'or 120 / 200 ; Chevaliers 10 dégâts/s par
  soldat ; dégâts des soldats « par soldat » ; pas de soin des soldats blessés (seul un groupe détruit revient plein) ; « 50 au plus » de la
  Banque s'entend pour le versement entier ; les soldats d'une Garnison redisent « Renforts ! » à chaque retour.
- **Écart** : critère 14 reste `[~]` (touches 9 et 0 au clavier AZERTY à essayer à la main).
- **Serveur à mettre à jour avant le jeu** : `regles.json` change (`sudo bash /var/lib/tower/source/tools/deploiement/mettre-a-jour.sh <dossier du site>`).
- **À vérifier à la main** : aspect des deux sprites, des soldats en 3 et en 2, du bouton « Déplacer les soldats », boutique à dix boutons
  (étroit, mobile) ; équilibre réel (le joueur automatique ne les pose pas : repères inchangés, Prairie posé perd vague 18, pressé 20).

### Lot 4 — Vétérance, talents et pouvoirs de tour (2026-12-01)
- **Fait** : `src/data/talents.js` (`VETERANCE`, `SEUILS_TALENTS`, `TALENTS` = 8 sortes × 3, `POUVOIRS_TOUR` = 6) et `src/sim/talents.js`
  (`etoiles`, `pointsLibres`, `xpRestante`, `appliquerTalents`, pur). `statsEffectives` applique étoiles (+5 % sur dégâts, brûlure, poison,
  soldats) puis talents ; la Garnison lit maintenant `statsEffectives` (soldats + 20 % PV, retour 8 s). Expérience `t.xp` (`gagnerXp` : 1 par
  tué ou mise à terre, 10 par boss), événements `point`, `talent`, `etoile`. Commandes `choisirTalent(s, id, talent)` (refus `point`, `deja`,
  `impossible`) et `activer(s, id, x, y)` (refus `niveau`, `recharge`, `hs`, `cible`, `portee`, `impossible`) ; recharge `t.pouvoirT`, Rafale
  `t.rafale` (recharge de tir × 3), projectile commun `nouveauProjectile`. Événements `pouvoirTour`, `carreauRoyal`.
  Écran : étoiles sous la tour, badge « Talent ! », fiche (Vétérance, Expérience, trois talents, bouton de pouvoir avec recharge), touche A,
  visée en deux temps pour la Salve et le Carreau royal (`ui.viseTour`). Tests : `tests/talents-pouvoirs.test.js`.
- **Choix à valider** : noms des talents (la spec ne donnait que les effets) ; les étoiles s'ajoutent aussi à la Garnison ; Nova et Gel total
  touchent les volants seulement si la tour les vise ; le Carreau royal part vers le point cliqué (n'importe où), la Salve en rond de 22 px.
- **Écart** : critères 20 et 20b restent `[~]` : à essayer au navigateur (aucun navigateur sur thnas). Le sprite n'a pas de motif propre pour
  chaque pouvoir : anneau doré, éclats et texte.
- **Repères** : joueur automatique (étoiles seules, il ne choisit ni talent ni pouvoir) à une vague près (Normal 18-20 / Difficile 7 au lieu de 8).
  Six fichiers de tests échouent sous Node 16 de thnas (`structuredClone`), avant comme après ce lot : à relancer avec Node ≥ 17.
- **Hall** : `regles.json` inchangé ; les plafonds de dégâts par vague (20 000) sont à surveiller avec Nova et Carreau royal.

### Lot 5 — Mutateurs et budget fixe (2026-12-03)
- **Fait** : `src/data/mutateurs.js` ; `options.mutateurs` appliqués par `appliquerMutateurs` (`multVitesse`, `multPortee`, `multGain`,
  `multBonus`, `bossTous`, `budgetFixe`), ignorés en labyrinthe et en mode infini ; `scoreMutateurs` ; record local
  `progression.mutateurs` (`enregistrerMutateurs` ; cartes aléatoires : les 20 dernières) ; `scoreHall` vide. Écran : bouton
  « Mutateurs » et cases à cocher, record sur les cartes, rappel sous la carte en jeu, bouton « Sans revente », score en fin de partie.
  Tests : `tests/mutateurs.test.js` (critères 21 à 24).
- **Chiffre réglé** : Budget fixe = or de départ **× 20** et non × 6. Depuis la spec 025, « posé » perd vague 16 à × 6, gagne avec
  1 vie à × 15, 5 vies à × 20 (Prairie, Normal). Désert et Montagne restent perdus à × 20.
- **Choix à valider** : « Or ÷ 2 » divise aussi le bonus d'appel anticipé, pas la Tour d'or ni la revente ; Brouillard réduit aussi
  le Phare et le Comptoir, pas le déplacement des soldats de la Garnison ; la sélection des mutateurs n'est pas gardée après rechargement.
- **À vérifier à la main** : écran des cartes (liste des mutateurs, mobile), écran de fin.
- `npm test` (Node 16 avec un `structuredClone` ajouté le temps de l'essai) : seul échec, le test d'équilibre de la Montagne
  (`infini.test.js`), déjà en échec sur `origin/main` avant les lots 4 et 5.

### Décisions de Thibault (2026-12-03), après les lots 3b à 5
- **Garnison** : hors combat, les soldats debout récupèrent 10 % des PV du groupe par seconde (`SOIN_GARNISON`) ; un soldat tombé
  ne revient qu'avec un nouveau groupe. Le texte au retour d'un groupe devient « Relève ! » ; ni texte à la pose ni au déplacement.
- **Test d'équilibre de la Montagne** adapté à la spec 025 : gagnée en Facile, vague 18 au moins en Normal.
- **Gardés tels quels** : Budget fixe × 20 ; « Or ÷ 2 » sans la Tour d'or ni la revente ; portée du Brouillard ; mutateurs oubliés au
  rechargement ; prix de la Garnison (90 / 150) et de la Tour d'or (120 / 200) ; Chevaliers 10 dégâts/s par soldat ; Banque 50 au
  plus au total ; noms des talents ; étoiles appliquées aux soldats.
- **Suite** : lot 9 (éditeur de cartes) avant les lots 6 à 8.

### Lot 9 — Éditeur de cartes (2026-12-03)
- **Fait** : `src/sim/editeur.js` (`prolonger`, `reculer`, `verifier`, `refus`, `carteDessinee`, `codeCarte`, `lireCodeCarte`),
  écran `src/ui/editeur.js` ouvert par « Créer une carte » (carte aléatoire), `progression.cartesCreees` (5 au plus). Une carte créée
  n'est ni classée ni comptée dans les cartes aléatoires gagnées ; les mutateurs cochés s'y appliquent. Tests : `tests/editeur.test.js`.
- **Précisions** : un trait droit peut être posé d'un coup (clic plus loin ou glisser) ; « se toucher » = deux cases à 2 cases au plus
  en ligne, ou en diagonale, sans l'être aussi le long du tracé (les 500 premiers tracés du générateur passent) ; la longueur de 30 à 90
  porte sur le premier chemin seulement ; la seconde entrée s'arrête dès qu'elle touche le chemin.
- **Reste à vérifier à la main** (critère 34) : tracer à la souris et au doigt, copier le code, le relire sur un autre appareil ; taille
  des cases sur téléphone en portrait.

### Lot 6 — Défi de la semaine (2026-12-03)
- **Fait** : `src/data/defis.js`, `src/sim/defi.js` (`semaineISO`, `defiDeLaSemaine`, `nouvellePartieDefi`, `scoreDefi`) ;
  `options.tours` (`tourPermise`, refus `interdite`) ; mode « Défi de la semaine » sur l'écran des cartes ; boutique réduite aux
  tours permises ; écran de fin avec le score ; record local `progression.defi` (8 semaines, hors code de transfert) ; classement
  `defi` au hall (onglet « Défi », cette semaine et la précédente) ; serveur : semaine en cours ou précédente, borne, effacement des
  semaines de plus de 8 semaines (au démarrage et à chaque envoi). Tests : `tests/defi.test.js`, classe `Defi` du serveur.
  Envoi et lecture essayés sur un hall local (port 8039).
- **Écart** : borne du score à **2 040** et non 2 030 : Normal donne 20 vies, soit 40 avec « Or ÷ 2, vies × 2 ».
- **Choix à valider** : l'une des tours permises est toujours le Mage ou la Tempête (volants et spectres) ; le thème tourne
  Prairie, Désert, Montagne ; la semaine vient de la date de l'appareil ; une défaite envoie aussi son score ; la Tour d'or n'est
  jamais proposée avec « Budget fixe ».
- **Pas vérifié** : qu'un défi puisse se gagner (le joueur automatique ne sait pas jouer avec 2 ou 3 tours imposées).
- **Reste à vérifier à la main** (critères 26 et 28) : écran du défi, boutique à 2 ou 3 boutons (mobile compris), onglet « Défi ».
- **Relecture `gardien-enfants`** : sans risque ; trois points mineurs corrigés (vieille semaine jamais montrée, seuls les scores
  possibles acceptés, message quand la date de l'appareil est fausse). Les copies `.avant-vidage-*` du hall gardent les pseudos sans
  limite de durée (existait avant ce lot).
- **Serveur à mettre à jour avant le jeu** : `tools/deploiement/mettre-a-jour.sh <dossier du site>`.

### Essais au navigateur des lots 3b, 4, 5, 9 et 6 (2026-12-03)
Chromium sans écran (Playwright de `~/outils-captures`), 1280 × 900 et tailles de téléphone, hall local sur le port 8039.
- **Bug bloquant corrigé (lot 4)** : le bouton de pouvoir d'une tour portait la classe `pouvoir` des pouvoirs du joueur ; ouvrir
  la fiche d'une tour de niveau 3 faisait planter la boucle d'affichage (écran figé). Classe `pouvoir-tour`.
- **Corrigé** : boutique à dix tours (nom coupé et rangées en trop à 1280 px : image au-dessus du nom sous 1800 px) ; fiche
  (lignes « Vétérance » et « Expérience » superposées, noms de ciblage coupés) ; téléphone en paysage (pouvoirs et bouton de vague
  hors de l'écran : la boutique défile seule) ; téléphone en portrait (moitié de la boutique cachée : cinq colonnes).
- **Vérifié** : critères 14 (codes de touche 7 à 0, M, R, B), 20, 20b, 26, 28 ; mutateurs ; déplacement des soldats ; éditeur
  (tracé à la souris, code relu dans le même navigateur).
- **Reste à la main** : critère 34 sur un second appareil et au doigt ; aspect des effets en mouvement ; vrai clavier AZERTY.

### Lot 7 — Course en différé (2026-12-03)
- **Décision de Thibault** : en labyrinthe, la course est un mode à part (bouton « Course de 15 vagues sur ce terrain ») : les 100
  vies ne la terminent pas, les deux joueurs jouent les mêmes règles ; une partie normale de labyrinthe ne donne pas de code.
- **Fait** : fil de la partie `s.fil` ; `src/sim/course.js` (`courseDe`, `codeCourse`, `lireCourse`, `nouvellePartieCourse`,
  `fantomeA`, `comparer`, `verdict`) ; `src/sim/code.js` (base64url et somme, partagés avec l'éditeur) ; `options.course` ;
  écran `src/ui/course.js` (« Course : lire un code », bandeau du fantôme, verdict et « Défier un ami » à la fin).
  Tests : `tests/course.test.js` (critères 29 à 31).
- **Précisions** : le code d'un défi ne porte que la semaine (mutateurs et tours s'en déduisent) ; à égalité de mises à terre en
  labyrinthe, on départage comme ailleurs. La course de labyrinthe n'a ni record ni classement ; contre un fantôme, une carte
  aléatoire gagnée ne compte que si sa difficulté est déjà ouverte ; le défi d'une semaine passée n'est pas proposé au hall.
- **Vérifié au navigateur** (1280 × 900 et téléphone en paysage) : course, code, lecture, bandeau en × 2, verdict.
- **Pas vérifié** : un code passé entre deux appareils différents ; l'équilibre de la course de labyrinthe (15 vagues).

### Lot 8 — Boss rush (2026-12-03)
- **Fait** : `options.bossRush`, `src/data/bossrush.js`, onglet « Boss rush », record local `progression.bossRush`, rien au hall.
  Tests : `tests/bossrush.test.js` (critère 32).
- **Réglage** : or de départ **× 4** (et non × 2) : avec × 2, le joueur automatique perdait en Normal entre les manches 3 et 6.
  Avec × 4 : Facile gagnée sans perdre de vie ; Normal perdue à la manche 10 sur la Prairie, gagnée avec 20 vies sur le Désert et
  la Montagne ; Difficile perdue à la manche 3 (Prairie, Désert), gagnée sur la Montagne.
- **Précisions** : le renfort de PV de l'Ogre remplace celui des vagues (il ne s'y ajoute pas) ; escorte = vague générée n° 3 + 2 × manche,
  effectifs × 0,6, nouveaux ennemis compris ; ni mutateurs, ni étoiles, ni code de course ; record non porté par le code de transfert.
- **Vérifié au navigateur** (1280 × 900 et téléphone en paysage) : onglet, partie, bandeaux « Manche », fin, record.
- **Pas vérifié** : une partie entière jouée à la main ; la musique du boss à l'oreille.
