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

## Avenant 1 — réglages des tours et bouton de vidage du hall (2026-12-01, validé par Thibault)

Demande de Thibault : régler dans `admin.html` les chiffres de **toutes les tours** (les nouvelles de la spec 026, Poison et Phare, puis
Garnison et Tour d'or, ont des valeurs de départ à essayer en jouant), refuser les envois au hall tant que les chiffres sont modifiés,
et un **bouton de vidage** du hall dans la page.

### Réglages des tours
- `src/data/tours.js` : les chiffres de chaque tour (prix, améliorations, cadence, portée, dégâts, zone, effets numériques) vont dans
  `REGLAGES_TOURS_DEFAUT` (copie profonde de `TOURS` au chargement). `appliquerReglagesTours(r)` réécrit `TOURS` en place ;
  `reglagesToursValides` rejette tout nombre absurde (retour à la valeur du dépôt) ; `reglagesToursModifies()` dit si un chiffre diffère.
  Textes, noms, touches et effets (qui est quoi) ne sont jamais réglables : seulement des **nombres**.
- `admin.html` : section « Tours » sur le modèle de la difficulté : une tour par bloc, un champ par nombre, niveaux 1, 2 et
  spécialisations a / b, ultimes des six tours d'origine ; « Enregistrer et appliquer », « Revenir aux valeurs du dépôt », JSON à copier.
- Stockage : `localStorage` (`tours-du-royaume-reglages-tours`), lu au démarrage par `main.js` avec les réglages de difficulté.
- **Refus des envois** : `reglagesModifies()` de la difficulté **ou** `reglagesToursModifies()` vaut vrai → mêmes garde-fous que
  le lot 1 (rien d'enregistré : étoiles, records, déblocages ; hall non proposé ; bandeau rouge « Réglages d'essai »).
  Le refus est donc **côté jeu**, avant tout envoi. Le serveur n'a rien à vérifier de plus.
- Le joueur automatique et `npm run simulate` lisent les valeurs du dépôt (jamais le `localStorage`).

### Bouton « Vider le hall of fame »
Le serveur du hall (spec 018) n'a aucune commande d'effacement par le réseau : on n'en ajoute une qu'avec ces garde-fous,
car elle touche aussi le classement des enfants.
- Nouvelle route `POST /api/admin/vider` sur le serveur Python du hall (`tools/hall/hall.py`), qui efface **tous les classements**
  (adultes et enfants) d'un coup, comme `python3 hall.py vider <classement> --oui` quatre fois.
- **Jeton** : fichier `/var/lib/tower/hall/admin.jeton` (droits 600, créé par `installer.sh`, 32 octets aléatoires). La route exige
  l'en-tête `X-Jeton-Admin` identique (comparaison en temps constant) ; sans fichier de jeton, la route répond 404. Le jeton ne
  figure jamais dans le dépôt ni dans la page : Thibault le colle dans un champ de `admin.html` (gardé en mémoire de l'onglet, pas dans `localStorage`).
- **nginx** : `tower-hall.conf` bloque `/api/admin/` (réponse 404) pour le public. La route n'est atteignable que depuis la machine
  elle-même : `tools/serveur.py` (port 8028, `localhost`) la renvoie à 127.0.0.1:8029, donc le bouton ne marche que depuis thnas
  (ou un tunnel SSH vers 8028), jamais depuis internet.
- **Confirmation** : le bouton demande de taper `VIDER`, puis affiche le nombre d'entrées effacées. Une sauvegarde du fichier
  `hall.db` est copiée à côté (`hall.db.avant-vidage-AAAA-MM-JJ`) avant l'effacement, pour pouvoir revenir en arrière.
- Le bouton n'est ni proposé ni actif dans le jeu lui-même : seulement dans `admin.html` (non déployé).
- Journal : le serveur note le vidage (date, nombre d'entrées), sans aucune donnée de joueur.

### Critères d'acceptation
1. [x] Les six tours d'origine, le Poison et le Phare lisent leurs chiffres dans `REGLAGES_TOURS_DEFAUT` ; après `appliquerReglagesTours`, `TOURS` change et `reglagesToursModifies()` vaut vrai. — *Test.*
2. [x] Un nombre absurde (négatif, `NaN`, texte, trop grand) est rejeté et la valeur du dépôt reste. — *Test.*
3. [x] Avec des tours modifiées, une partie gagnée n'enregistre rien et n'ouvre pas le hall ; avec les valeurs du dépôt, tout fonctionne comme avant. — *Test (`bilanPartie`, `scoreHall`).*
4. [x] `POST /api/admin/vider` sans jeton, avec un mauvais jeton, ou sans fichier de jeton : refusé (403 / 404), rien d'effacé ; avec le bon jeton : tous les classements sont vides et une copie de la base existe. — *Tests du serveur.*
5. [~] Par nginx public, `/api/admin/vider` répond 404 ; depuis `localhost:8028`, le bouton vide le hall local d'essai (`HALL_DB=/tmp/h.db`). — *Manipulation.*
6. [x] `npm test` et `npm run simulate` : repères inchangés. — *Tests.*

### Décisions de Thibault
- Réglages de **toutes** les tours dans `admin.html`.
- Envois au hall refusés tant que les chiffres sont modifiés.
- Vidage du hall par un bouton de la page admin (manuel, jamais automatique).
- Le vidage efface **aussi les classements des enfants** (confirmé).

### Question ouverte
- (aucune)

### Livraison de l'avenant 1 (2026-12-01)
- **Fait** : `src/data/reglages-tours.js` (`REGLAGES_TOURS_DEFAUT` = table plate chemin → nombre, 245 nombres ; `reglagesToursValides`,
  `appliquerReglagesTours`, `differencesTours`, `reglagesToursModifies` ; bornes par nom de champ, compteurs arrondis, cadence ≥ 0,05 s) ;
  stockage `tours-du-royaume-reglages-tours` (seulement les différences) ; `main.js` les applique au démarrage et ferme records, étoiles
  et hall comme pour la difficulté ; `scoreHall` renvoie aussi `[]` (défense dans la logique). `admin.html` : section « Tours » (une
  tour par bloc repliable, niveaux 1 à 4), JSON des seules différences, état commun avec la difficulté, bouton « Vider le hall of fame »
  (jeton en mémoire de l'onglet, confirmation `VIDER`). Serveur : `POST /api/admin/vider` (`hall.py`, jeton `admin.jeton` à côté de la base,
  404 sans fichier, 403 mauvais jeton, 400 sans confirmation, copie `hall.db.avant-vidage-AAAA-MM-JJ` avant l'effacement, journal sans
  donnée de joueur) ; `installer.sh` crée le jeton ; `tower-hall.conf` renvoie 404 pour `/api/admin/` ; `tools/serveur.py` transmet le jeton
  et lit `HALL_PORT`. Tests : `tests/reglages-tours.test.js`, `tools/hall/test_hall.py` (classe `Vidage`).
- **À faire sur thnas** : relancer `sudo bash /var/lib/tower/source/tools/hall/installer.sh` (crée le jeton, pose la règle nginx), puis
  `sudo cat /var/lib/tower/hall/admin.jeton`. Le critère 5 (404 en public, bouton depuis le serveur) se vérifie là, à la main : essai local
  fait avec un hall d'essai (`HALL_PORT=8039 HALL_DB=/tmp/h.db`), vidage et copie corrects.
- **Piège** : sur thnas le port 8029 est le **vrai** hall. Pour essayer en local, toujours `HALL_PORT=8039 HALL_DB=…` pour le hall **et** pour
  `tools/serveur.py`, sinon un envoi d'essai arrive en production.

