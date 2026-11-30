# Spec 025 — Réglages de la difficulté (page admin.html)

Demande de Thibault (2026-11-30) : monter la difficulté générale (PV bien plus élevés dès Difficile, prestiges atteignables
seulement après des heures d'optimisation des tours), avec une page pour modifier les valeurs lui-même.

## Fait (lot 1)
- `src/data/difficultes.js` : tous les chiffres sont dans `REGLAGES_DEFAUT` (`base` : PV, or, vies, attente de Facile/Normal/Difficile ;
  `prestige` : paramètres de la formule). `appliquerReglages(r)` réécrit `DIFFICULTES` en place, `reglagesValides` rejette tout nombre
  absurde (retour à la valeur du dépôt), `reglagesModifies()` dit si un chiffre diffère du dépôt. Aucun chiffre du jeu n'a changé.
- `admin.html` (à la racine, **non déployé** : `mettre-a-jour.sh` ne copie que le jeu) : champs par difficulté, formule des
  prestiges, tableau P1 à P10 recalculé, « Enregistrer et appliquer », « Revenir aux valeurs du dépôt », JSON à copier/coller.
  À ouvrir avec `python3 tools/serveur.py` : http://localhost:8028/admin.html, puis jouer sur la même adresse.
- Stockage : `localStorage` (`tours-du-royaume-reglages`, `src/ui/sauvegarde.js`), lu au démarrage par `main.js`.
- Garde-fou : tant que `reglagesModifies()`, `bilanPartie` n'enregistre rien (étoiles, records, déblocages) et le hall of fame
  n'est pas proposé ; un bandeau rouge rappelle les réglages d'essai.
- Tests : `tests/reglages.test.js`.

## Lot 2 (à valider)
Nouveaux chiffres. Proposition faite : Normal × 1,15 ; Difficile × 1,6 avec 8 vies ; prestiges 1,6 × 1,25^k ; or inchangé ;
règles du hall (`regles.json`) montées d'une version. Thibault règle avec la page, puis donne le JSON ; contrôle par
`npm run simulate`.
