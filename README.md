# Vigie

Website monitoring and incident dashboard. TypeScript, Fastify and embedded PostgreSQL (PGlite).

## Démarrage

Installer Node.js 24 avec npm. Ouvrir un terminal dans le dossier du projet. Lancer Guichet dans un autre terminal en premier.

```sh
npm ci
npm run check
npm test
npm run build
npm start
```

Ouvrir http://127.0.0.1:3001 et laisser le terminal ouvert. Ctrl+C arrête le serveur. Un seul processus par dossier data. Les données persistent entre les lancements.

## Démonstration et architecture

Consulter /status pour les données JSON. Arrêter Guichet, attendre trois contrôles en échec puis le relancer. La première réussite clôture l’incident. Le tableau se rafraîchit toutes les 15 secondes. Le serveur contrôle /health chaque minute et accepte les réponses 2xx sans suivre les redirections.

targets.json est réservé à l’administrateur. Utiliser uniquement des URL autorisées sans secrets. TARGETS accepte le même objet JSON pour Docker. Contrôles séquentiels avec délai de 10 secondes par cible. Un cycle en cours bloque le suivant. Les 60 derniers contrôles par service sont affichés. Pas de purge automatique.

DISCORD_WEBHOOK est une variable privée facultative. Sans webhook, les alertes vont au terminal. En cas d’erreur Discord, le programme journalise l’échec sans réessayer.

7 tests de transition et un scénario HTTP incluant un dépassement de délai, deux cycles concurrents et 5 pannes accélérées. Chaque séquence 503, 503, 503, 503, 200 produit une seule ouverture et une seule clôture. Les tests remplacent Discord par un collecteur local.

## Docker et intégration continue

Construire avec `docker build -t vigie .`. Port 3001, volume /app/data. Dans Docker, régler TARGETS pour joindre Guichet par son nom de service au lieu de 127.0.0.1. Le workflow suppose que ce dossier est la racine du dépôt GitHub. Docker et la CI distante ne sont pas validés localement.
