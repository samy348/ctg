# CTG

Prototype web de visualisation de monitorings foetaux (CTG/ERCF) à partir de données simulées.

## Fonctionnalités

- Courbes SVG du rythme cardiaque foetal et de l’activité utérine
- Lecture animée, pause, rejeu et nouvelle simulation
- Indicateurs techniques et détection simplifiée d’événements
- Export CSV de la fenêtre visible
- Interface responsive, sans dépendance externe

## Lancer localement

Prérequis : Node.js 22 ou supérieur.

```bash
npm start
```

Puis ouvrir [http://127.0.0.1:8080](http://127.0.0.1:8080). Le serveur écoute uniquement sur l’interface locale.

## Vérifications

```bash
npm test
npm run check
```

> Prototype non clinique : les données sont simulées et les indicateurs ne constituent pas une interprétation médicale.
