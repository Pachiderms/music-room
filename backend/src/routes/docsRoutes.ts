import express, { Router } from 'express';
import helmet from 'helmet';
import { getAbsoluteFSPath } from 'swagger-ui-dist';
import { join } from 'node:path';
import { openApiDocument } from '../openapi';

// Documentation interactive, servie par le back-end lui-même : aucun CDN ni service tiers.
const page = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Music Room : API</title>
<link rel="stylesheet" href="/api/docs/swagger-ui.css">
</head>
<body>
<div id="swagger-ui"></div>
<script src="/api/docs/swagger-ui-bundle.js"></script>
<script src="/api/docs/init.js"></script>
</body>
</html>`;

// Script séparé : la politique de sécurité (CSP) interdit les scripts en ligne.
// validatorUrl: null évite l'envoi de la spécification à un validateur externe.
const init = `SwaggerUIBundle({ url: '/api/openapi.json', dom_id: '#swagger-ui', validatorUrl: null });`;

const router = Router();

router.get('/openapi.json', (_req, res) => {
  res.json(openApiDocument());
});

// L'API est servie en HTTP sur le réseau local : sans cela, le navigateur demanderait
// les fichiers de la page en HTTPS.
router.use('/docs', helmet.contentSecurityPolicy({ directives: { upgradeInsecureRequests: null } }));
router.get('/docs', (_req, res) => {
  res.type('html').send(page);
});
router.get('/docs/init.js', (_req, res) => {
  res.type('js').send(init);
});
// Seuls les deux fichiers nécessaires sont exposés, pas tout le paquet.
for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js']) {
  router.use(`/docs/${file}`, express.static(join(getAbsoluteFSPath(), file)));
}

export default router;
