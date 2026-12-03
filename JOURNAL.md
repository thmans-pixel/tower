## 2026-11-30 — thnas — audit et idées de modes multijoueurs
Fait : audit (tests, simulation, hall, code de la logique) et propositions de modes multi, rien de codé.
État : fini (réponse dans la conversation, aucune spec écrite).
Fichiers : JOURNAL.md seulement.
Piège : Node 16 sur thnas n'a pas structuredClone → 6 tests de progression/transfert échouent ici ; Math.hypot/sin/atan2 dans src/sim empêchent un multi en lockstep fiable entre navigateurs.
Prochaine étape : choisir un mode multi, puis faire rédiger la spec 026 par l'architecte.

## 2026-12-01 — thnas — spec 026 lot 1 : ciblage et synergies
Fait : 8 modes de ciblage, Fracas, Surcharge, Flèches enchantées (+ fiches, effets, trait Archers-Mage), tests dédiés.
État : fini (lot 1 sur 9 ; spec 026 reste « en cours »).
Fichiers : src/sim/partie.js, src/data/tours.js, src/ui/interface.js, src/render/vue.js, style.css, tests/ciblage-synergies.test.js.
Piège : Tempête n'avait pas de ciblage dans la fiche (`n.chaine`) ; Node 16 → 6 fichiers de tests échouent déjà (structuredClone).
Prochaine étape : voir le rendu dans le navigateur (critère 2), puis `/realiser 026 lot 2`.

## 2026-12-01 — thnas — spec 026 lot 2 : Sapeur, Bouclier, Voleur
Fait : 3 ennemis (sape, bouclier magique, vol d'or), réserve de vagues, Montagne figée par fixture JSON, sprites/effets/sons, tests.
État : fini (lot 2 sur 9 ; branche empilée sur le lot 1, PR #54).
Fichiers : src/data/ennemis.js, src/data/vagues.js, src/sim/partie.js, src/render/{sprites,vue}.js, src/audio/son.js, tests/nouveaux-ennemis.test.js.
Piège : en test, `avancer` recalcule x/y des ennemis depuis leur trajet : poser le Sapeur par `d` + `positionSur`, pas par x/y.
Prochaine étape : voir les sprites dans le navigateur, puis `/realiser 026 lot 3` (3a Poison et Phare).

## 2026-12-01 — thnas — spec 026 lot 3a : Poison et Phare
Fait : 2 tours (doses de poison cumulables ; Phare qui révèle les spectres, Signal +15 %), touches 1-9 puis 0, M/R/B, boutique sur 2 rangées, hall (`regles.json`), tests.
État : fini (lot 3a ; reste 3b Garnison + Tour d'or ; branche empilée sur le lot 1, PR vers `spec-026-lot-1-ciblage-synergies`).
Fichiers : src/data/tours.js, src/sim/partie.js, src/ui/{clavier,fiches,interface}.js, src/main.js, src/render/{sprites,vue}.js, tools/hall/regles.json, tests/poison-phare.test.js.
Piège : `degats: 0` obligatoire sur le Phare (sinon NaN dans les fiches) ; les tours sans `ultimes` exigent la garde dans `prixAmelioration` ; serveur du hall à mettre à jour avant le jeu.
Prochaine étape : voir le rendu dans le navigateur (AZERTY, 2 rangées), puis `/realiser 026 lot 3` pour 3b.

## 2026-12-01 — thnas — spec 025 avenant 1 : réglages des tours et vidage du hall
Fait : `reglages-tours.js` (245 nombres réglables), section « Tours » dans admin.html, envois au hall refusés si chiffres modifiés, `POST /api/admin/vider` (jeton, 404 public, copie avant effacement), tests JS et Python.
État : fini (branche empilée sur le lot 3a ; reste à relancer `installer.sh` sur thnas).
Fichiers : src/data/reglages-tours.js, src/sim/hall.js, src/main.js, admin.html, tools/hall/{hall.py,installer.sh,tower-hall.conf}, tools/serveur.py, tests/reglages-tours.test.js.
Piège : 8029 est le vrai hall sur thnas : un essai local y a écrit une entrée « Alice » (à retirer avec `sudo tower-hall liste` puis `retirer <n>`) ; ne jamais `pkill -f` par motif.
Prochaine étape : valider l'avenant en jeu, puis `/realiser 026 lot 3` (3b).

## 2026-12-01 — thnas — spec 026 lot 3b : Garnison et Tour d'or
Fait : 2 tours (soldats permanents déplaçables, retour 12 s ; revenu de fin de vague, Banque et Comptoir), touches 9 et 0, fiches, sprites, son, hall (`regles.json`), tests.
État : fini (lot 3 complet ; branche empilée sur le 3a ; reste le lot 4 et suivants).
Fichiers : src/data/tours.js, src/sim/partie.js, src/main.js, src/ui/{fiches,interface}.js, src/render/{sprites,vue}.js, src/audio/son.js, tests/garnison-tresor.test.js.
Piège : les soldats de la Garnison sont des groupes de `s.renforts` avec `tour` ; leurs chiffres vivent dans le groupe (`pvS`, `dpsS`, `coupE`, `armure`). Prix d'amélioration et Chevaliers 10/s inventés : à valider.
Prochaine étape : essayer au navigateur (AZERTY 9 et 0, Déplacer les soldats), relancer `mettre-a-jour.sh` du hall, puis `/realiser 026 lot 4`.

## 2026-12-01 — thnas — spec 026 lot 4 : vétérance, talents, pouvoirs de tour
Fait : étoiles (+5 %/3 couronnes), talents (3 par sorte, points à 20 et 60 tués), pouvoirs actifs des 6 tours d'origine (touche A, recharge, visée Salve/Carreau), écran et fiche, tests.
État : fini côté logique ; rendu non essayé (pas de navigateur sur thnas) ; branche empilée sur le lot 3b.
Fichiers : src/data/talents.js, src/sim/{talents,partie}.js, src/ui/interface.js, src/main.js, src/render/vue.js, style.css, tests/talents-pouvoirs.test.js.
Piège : Node 16 de thnas sans `structuredClone` : 6 fichiers de tests échouent avant comme après (à lancer avec Node ≥ 17). Noms des talents inventés : à valider.
Prochaine étape : essayer au navigateur (badge, étoiles, Salve, Carreau royal), puis `/realiser 026 lot 5` (mutateurs, budget fixe).


## 2026-12-03 — thnas — spec 026 lot 5 : mutateurs et budget fixe
Fait : 6 mutateurs (cases à cocher), score et record local, rien au hall, tests ; Budget fixe réglé à × 20 (× 6 perdait vague 16).
État : fini côté logique ; écran non essayé (pas de navigateur) ; branche empilée sur le lot 4, non poussée.
Fichiers : src/data/mutateurs.js, src/sim/{partie,progression,hall}.js, src/main.js, src/ui/interface.js, src/render/vue.js, index.html, style.css, tests/mutateurs.test.js.
Piège : `infini.test.js` (équilibre Montagne) échoue depuis la spec 025 ; Node 16 : `NODE_OPTIONS=--require` d'un petit `structuredClone` fait passer les autres.
Prochaine étape : essayer au navigateur les lots 4 et 5, PR des lots 3b, 4, 5, puis `/realiser 026 lot 6` (défi, relecture gardien-enfants).

## 2026-12-03 — thnas — spec 026 : décisions sur 3b-5, PR #59 à #62, lot 9 (éditeur de cartes)
Fait : soin des soldats hors combat, « Relève ! », test Montagne adapté ; PR empilées #59 à #62 ; éditeur de cartes (tracé, seconde entrée, code TDM1, 5 dernières cartes), tests.
État : lot 9 fini côté logique, écran essayé avec une page simulée seulement ; branche spec-026-lot-9-editeur non poussée.
Fichiers : src/sim/{editeur,generateur,progression}.js, src/ui/{editeur,interface}.js, src/main.js, index.html, style.css, tests/editeur.test.js.
Piège : fusionner les PR dans l'ordre #59, #60, #61, #62 ; hall à mettre à jour avant le jeu (`mettre-a-jour.sh`).
Prochaine étape : essayer au navigateur (lots 3b, 4, 5, 9), PR du lot 9, puis lot 6, 7 ou 8.

## 2026-12-03 — thnas — spec 026 lot 6 : défi de la semaine
Fait : défi tiré de la semaine ISO, tours limitées, écran, record local, classement « defi » au hall ; relecture gardien-enfants (3 points mineurs corrigés).
État : fini côté logique et serveur (npm test avec `structuredClone` ajouté, 46 tests du hall) ; écran non essayé ; branche spec-026-lot-6-defi empilée sur le lot 9, rien de poussé.
Fichiers : src/{data/defis,sim/defi,sim/partie,sim/hall,sim/progression,ui/interface,ui/hall,main}.js, style.css, tools/hall/, tests/defi.test.js.
Piège : borne du score 2040 (pas 2030) ; hall à mettre à jour avant le jeu (`tools/deploiement/mettre-a-jour.sh <dossier du site>`).
Prochaine étape : essayer au navigateur (lots 3b, 4, 5, 9, 6), PR des lots 9 puis 6, puis lot 7 ou 8.

## 2026-12-03 — thnas — spec 026 : essais au navigateur des lots 3b-6 et 9, corrections
Fait : essais Chromium ; corrigé l'écran figé à l'ouverture d'une tour de niveau 3 (lot 4, présent dans main, pas en ligne), boutique à 10 tours, fiche, téléphone.
État : fini ; npm test 27/27 (structuredClone ajouté), 46 tests du hall ; rien de poussé.
Fichiers : src/ui/interface.js, style.css, docs/specs/026-modes-tours-ennemis.md.
Piège : ne pas mettre main en ligne avant la fusion de ce correctif ; navigateur disponible dans ~/outils-captures.
Prochaine étape : PR du lot 9 puis du lot 6 (porte le correctif), critère 34 sur un second appareil, puis lot 7.

## 2026-12-03 — thnas — spec 026 : PR #63 et #64, lot 7 (course contre un fantôme)
Fait : PR #63 (rattrapage lots 4-5 + lot 9) et #64 (lot 6 + correctif) ; lot 7 codé, testé et essayé au navigateur (course de labyrinthe à part, décision de Thibault).
État : lot 7 fini, branche spec-026-lot-7-course non poussée ; npm test 28/28 (structuredClone ajouté).
Fichiers : src/sim/{course,code,partie,editeur,hall}.js, src/ui/{course,interface}.js, src/main.js, index.html, style.css, tests/course.test.js.
Piège : #60 à #62 avaient été fusionnées dans leurs branches de base : sans #63, les lots 4 et 5 ne sont pas dans main (le bug d'écran figé non plus).
Prochaine étape : fusionner #63 puis #64, PR du lot 7, hall à mettre à jour avant le jeu, puis lot 8 (boss rush).


## 2026-12-03 — thnas — spec 026 lot 8 : boss rush
Fait : mode boss rush (10 manches, record local, rien au hall), or de départ réglé à × 4 au lieu de × 2 ; essais au navigateur.
État : fini ; npm test 29/29 (structuredClone ajouté) ; spec 026 entièrement codée ; branche spec-026-lot-8-boss-rush empilée sur le lot 7, rien de poussé.
Fichiers : src/data/bossrush.js, src/sim/{partie,progression,hall}.js, src/ui/interface.js, src/main.js, src/render/vue.js, tests/{bossrush.test,simulate}.js.
Piège : en Difficile le joueur automatique perd à la manche 3 sur Prairie et Désert ; à juger à la main.
Prochaine étape : PR du lot 7 puis du lot 8 (base main), hall à mettre à jour avant le jeu, puis spec 027 (multijoueur) à concevoir.

## 2026-12-03 — thnas — spec 026 : PR #65 (lot 7) et #66 (lot 8)
Fait : tests relancés sur les deux branches (28/28 et 29/29 avec structuredClone, 46 du hall), branches poussées, deux PR vers main.
État : fini ; #65 et #66 ouvertes, rien de mis en ligne.
Fichiers : JOURNAL.md.
Piège : fusionner #65 avant #66 ; tools/deploiement/mettre-a-jour.sh copie le jeu puis relance le hall dans le même passage.
Prochaine étape : fusionner #65 puis #66, mise en ligne (sudo, par Thibault), critère 34 sur un second appareil, puis spec 027 (multijoueur) à concevoir.

## 2026-12-03 — thnas — mémo de mise en ligne et préférences permanentes
Fait : commande de mise en ligne et webapp my_webapp__4 ajoutées au CLAUDE.md ; ~/.claude/CLAUDE.md créé (questions une par une et argumentées, commandes complètes).
État : fini ; #65 et #66 fusionnées ; en ligne encore 944e81e au moment d'écrire.
Fichiers : CLAUDE.md, JOURNAL.md, ~/.claude/CLAUDE.md (hors dépôt).
Piège : ~/.claude/CLAUDE.md ne vaut que sur thnas ; pour le PC et le nuage, le porter dans claude-maison.
Prochaine étape : lancer la mise en ligne, critère 34 sur un second appareil, puis spec 027 (multijoueur) à concevoir.

## 2026-12-03 — thnas — mise en ligne : date lisible
Fait : la ligne « En ligne : version … » affiche la date et l'heure de la version en jj/mm/aaaa hh:mm:ss ; version.json inchangé (le jeu le lit).
État : fini (syntaxe vérifiée, script non lancé) ; ajouté à la PR #67 ; abbb3dd est en ligne.
Fichiers : tools/deploiement/mettre-a-jour.sh, JOURNAL.md.
Piège : le script se met à jour en cours de route : le nouveau format n'apparaît qu'au deuxième lancement après fusion.
Prochaine étape : fusionner #67, critère 34 sur un second appareil, puis spec 027 (multijoueur) à concevoir.

## 2026-12-03 — thnas — spec 027 : coopération à deux, rédigée
Fait : 13 questions tranchées une par une avec Thibault ; spec docs/specs/027-cooperation-en-ligne.md écrite (6 lots), rien de codé.
État : partiel, statut « à valider » (tous les choix tranchés, dont « Donner 50 » ; reste la validation du texte) ; branche spec-027-cooperation, non poussée.
Fichiers : docs/specs/027-cooperation-en-ligne.md, JOURNAL.md.
Piège : nouveau service exposé (tower-salon, 8030) : relecture gardien-enfants aux lots 1 et 6, installation sudo une fois.
Prochaine étape : validation de la spec par Thibault, PR, puis lot 1 ; critère 34 de la spec 026 sur un second appareil.

## 2026-12-03 — thnas — spec 027 lot 1 : salons à deux
Fait : spec validée (PR #68) ; lot 1 codé (tools/salon/, src/ui/salon.js) ; relecture gardien-enfants, corrections, 3 choix de Thibault notés dans la spec.
État : partiel (lot 1 prêt à fusionner ; critère 1 à essayer sur deux appareils) ; salons 32, hall 46, npm test 29/29, deux navigateurs.
Fichiers : tools/salon/, src/ui/salon.js, index.html, tools/hall/hall.py (clé IPv6 /64), tools/serveur.py, mettre-a-jour.sh, spec 027.
Piège : npm test sous Node 16 demande le contournement structuredClone ; 8030 sera le VRAI service (essais : SALON_PORT=8040).
Prochaine étape : fusion, mise en ligne, `sudo bash /var/lib/tower/source/tools/salon/installer.sh`, essai à deux, puis lot 2.

## 2026-12-03 — thnas — spec 027 lot 2 : partie à deux, bourse commune
Fait : coop.js, instantane.js, deux.js ; gestes de l'invité, « Prêt », pause, vitesse à deux ; campagne et cartes aléatoires.
État : partiel (npm test 30/30, partie complète entre deux navigateurs sans écran ; critères 1 et 5 à essayer sur deux appareils) ; committé, non poussé.
Fichiers : src/sim/coop.js, src/sim/instantane.js, src/ui/deux.js, src/ui/salon.js, src/main.js, tests/coop.test.js, spec 027.
Piège : provisoire jusqu'aux lots 4 et 6 : liaison de l'hôte coupée = partie perdue ; à deux ni record ni déblocage ; serveurs inchangés.
Prochaine étape : PR, fusion, mise en ligne, essai à deux appareils ; puis lot 3 (chacun sa bourse).
