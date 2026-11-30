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

## Lot 2 (fait, 2026-11-30) : chiffres réglés par Thibault avec la page
| | PV × | Vies | Attente (s) | Or de départ × |
|---|---|---|---|---|
| Facile | 0,75 | 30 | 60 | 1,3 |
| Normal | 1,2 | 20 | 40 | 1 |
| Difficile | 1,7 | 10 | 30 | 1 |

Prestiges : PV = 1,8 × 1,33^k (P1 2,39 ; P5 7,5 ; P10 31), effectif + 10 % par niveau, or des monstres + 25 % par niveau,
vies = max(1, 10 − k) (P1 9 … P9 et P10 1), attente = max(20, 30 − k).
`tools/hall/regles.json` : vies maximales des prestiges alignées (9 à 1) ; la version des règles reste 1.
Joueur automatique (30 tours) : Prairie, Facile gagne (30 vies), Normal perd vague 18, Difficile vague 8, P1 vague 6 ;
Désert, Normal vague 10, Difficile 5. Les tests d'équilibre visent donc Facile pour « gagne » et Normal pour « tient jusqu'à la vague N ».
