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
