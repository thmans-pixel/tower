## 2026-11-30 — thnas — audit et idées de modes multijoueurs
Fait : audit (tests, simulation, hall, code de la logique) et propositions de modes multi, rien de codé.
État : fini (réponse dans la conversation, aucune spec écrite).
Fichiers : JOURNAL.md seulement.
Piège : Node 16 sur thnas n'a pas structuredClone → 6 tests de progression/transfert échouent ici ; Math.hypot/sin/atan2 dans src/sim empêchent un multi en lockstep fiable entre navigateurs.
Prochaine étape : choisir un mode multi, puis faire rédiger la spec 026 par l'architecte.
