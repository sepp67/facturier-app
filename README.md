# facturier-app

Application de démonstration pour la génération de factures électroniques au
format **Factur-X** (EN16931), incluant un pipeline complet :

```
Saisie HTML → JSON → XML CII → PDF → Factur-X
```

⚠️ Ce projet est une démonstration pédagogique, pas une solution de
production. Vous pouvez tester la version en ligne sur: [`facturier.lavallee.tech/app/`](https://facturier.lavallee.tech/app/)

Ce dépôt ne contient pas la landing page publique du projet (voir le dépôt
séparé [`facturier-landing`](https://github.com/sepp67/facturier-landing)).
La landing page est consutable en ligne sur [`facturier.lavallee.tech`](https://facturier.lavallee.tech)

## Contenu

```
facturier-app/
├── app/                 # Frontend de saisie (HTML/CSS/JS), servi par FastAPI sur /app
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
├── scripts/             # API FastAPI + pipeline de génération Factur-X
│   ├── api.py
│   ├── generate_cii_xml_from_json.py
│   ├── generate_facturx_from_json.py
│   └── generate_invoice_pdf.py
├── requirements.txt
└── Dockerfile
```

## Routes exposées

| Route | Description |
|---|---|
| `GET /health` | Healthcheck |
| `GET /api` | Informations sur l'API |
| `GET /app/` | Frontend de saisie de facture (fichiers statiques) |
| `POST /api/generate-facturx` | Génère un PDF Factur-X à partir d'un JSON de facture |

## Lancer en local

```bash
docker build -t facturier-app .
docker run --rm -p 8000:8000 facturier-app
```

Accès :
- Frontend : [http://localhost:8000/app/](http://localhost:8000/app/)
- Healthcheck : [http://localhost:8000/health](http://localhost:8000/health)

## Publication de l'image

L'image est publiée automatiquement sur GHCR à chaque push sur `main` ou à
chaque tag `v*`, via `.github/workflows/publish-ghcr.yml`.

**Image publiée :** `ghcr.io/sepp67/facturier-app:latest`

## Déploiement

Le déploiement en staging et production est géré exclusivement par le dépôt
[devops_staging_prod_infra](https://github.com/sepp67/devops_staging_prod_infra),
qui route `/app/*` vers ce service via le reverse proxy Caddy.

Ce dépôt ne contient pas de logique de déploiement, de rôle Ansible, ni de
variables d'environnement.
