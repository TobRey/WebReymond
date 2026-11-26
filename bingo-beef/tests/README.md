# Tests (nicht Teil der ZIP)

- `engine_sim.php [N]` – simuliert N komplette Matches mit zufälligen Käufen/Kopfgeldern und prüft Regeln/Invarianten.
- `e2e.js`, `e2e_game.js` – Playwright: zwei unabhängige Browser-Sessions (iPhone + iPad) gegen Apache unter verschachtelter URL. Braucht `DATA=<privater Speicherordner>` und `BASE`.
- `layouts.js` – Screenshots verschiedener Geräte/Phasen.
- `tweak.php` – Testwerkzeug, das einen Raumzustand unter Sperre verändert (für deterministische Szenarien).
