# Dinokal

App web de suivi du poids, des repas et des mensurations, pour une perte, une prise ou une recomposition.

- `app/` : l'app (HTML, CSS et JavaScript, sans dépendance)
  - `calc.js` : tous les calculs, sans accès à l'écran
  - `foods.js` : table Ciqual, chargée à la première ouverture de Repas
  - `cloud.js` : compte et sauvegarde en ligne (Supabase)
  - `js/` : un fichier par écran (`jour.js`, `repas.js`…), chargés dans l'ordre de `index.html` ; `start.js` lance l'app
- `tests/` : à lancer avec `node --test tests/`
  - `calc.test.js` : calculs
  - `ui.test.mjs` + `ui.html` : écrans, dans Chrome sans fenêtre (ignoré si Chrome n'est pas installé)

Les données restent sur l'appareil de chaque personne.

Aliments : [table Ciqual, Anses](https://ciqual.anses.fr) (Licence Ouverte) et [Open Food Facts](https://fr.openfoodfacts.org) (ODbL).
L'app donne des repères pour adultes en bonne santé et ne remplace pas un avis médical.
