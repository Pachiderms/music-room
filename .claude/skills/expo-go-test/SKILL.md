---
name: expo-go-test
description: Lance l'app Music Room (base, backend, Metro) pour la tester sur un téléphone avec Expo Go, vérifie que tout est joignable et guide l'utilisateur pour résoudre les problèmes de connexion. À utiliser pour « tester avec Expo Go », « lancer l'app sur mon téléphone », ou quand Expo Go affiche une erreur (Failed to download remote update, NitroModules).
---

# Test mobile avec Expo Go

But : l'utilisateur ouvre l'app sur son téléphone via Expo Go et peut se connecter au back-end.
Tu lances toi-même ce qui est possible, tu fais vérifier le reste avec `scripts/expo-go-check.sh`, et tu dis à l'utilisateur **exactement** ce qu'il doit faire lui-même (PowerShell administrateur, téléphone).

## Règles à respecter
- **Secrets** : n'affiche jamais `JWT_SECRET`, `SEED_PASSWORD`, ni un mot de passe PostgreSQL (`CLAUDE.md`). Pour le mot de passe du compte de seed, dis à l'utilisateur d'ouvrir `backend/.env`.
- **Coût 0 €** : pas de `--tunnel` (ngrok), pas de service tiers.
- **Pas de `pkill -f`** : le motif peut correspondre à ton propre shell et le tuer. Arrête une tâche de fond avec TaskStop, ou par PID.
- **Pas de `CI=1`** pour Metro : le rechargement à chaud serait désactivé.
- Les processus longs (backend, Metro) se lancent avec `run_in_background`, jamais avec `&` ni `sleep`.
- **Demande avant toute commande destructive** : `make clean` efface la base de développement.

## Déroulé

1. **Mettre à jour** : `git checkout main && git pull`, puis lire `docs/avancement.md`. Si la branche de travail contient des modifications non commitées, ne pas les écraser (les signaler).
2. **Fichiers d'environnement** : `make env` (crée les `.env` manquants, n'écrase rien, n'affiche aucune valeur).
3. **Adresse LAN** : `scripts/expo-go-check.sh` la détecte (Wi-Fi Windows sous WSL, sinon première adresse de la machine). Sous WSL, l'IP de `hostname -I` n'est pas toujours celle que voit le téléphone : en mode « mirrored » (`wslinfo --networking-mode`), c'est l'IP Wi-Fi de Windows.
4. **Base de données** : `docker compose up -d postgres mailpit`, puis `cd backend && npx prisma migrate deploy`.
   - Erreur **P1000** (authentification refusée) : le volume PostgreSQL existe déjà avec un autre mot de passe que le `.env` généré. **Arrête-toi et demande** : soit l'utilisateur retrouve l'ancien mot de passe, soit `make clean` (efface comptes, playlists, votes), puis relancer la base, `prisma migrate deploy` et `npx prisma db seed`.
5. **URL du back-end pour le mobile** : mettre `EXPO_PUBLIC_API_URL=http://<ip>:3000` dans `mobile/.env` (ignoré par git).
6. **Backend** : `cd backend && npm run dev` en arrière-plan. Garde l'emplacement de sa sortie : le journal sert à prouver que le téléphone se connecte (`BACKEND_LOG`).
7. **Metro** : `cd mobile && REACT_NATIVE_PACKAGER_HOSTNAME=<ip> npx expo start --lan --port 8081` en arrière-plan.
8. **Diagnostic** : `BACKEND_LOG=<fichier de sortie du backend> scripts/expo-go-check.sh`. Chaque ligne est `OK`, `KO` (avec l'action à faire) ou `!!` (avertissement). Corrige ce que tu peux ; pour le reste, utilise le tableau ci-dessous. Relance jusqu'à obtenir « Tout est prêt ».
9. **Guider l'utilisateur** (une seule liste, courte) :
   - Le téléphone est sur le **même Wi-Fi** que le PC.
   - Installer **Expo Go** puis ouvrir `exp://<ip>:8081` (« Enter URL manually », ou scanner un QR code depuis un terminal interactif).
   - Il doit voir l'écran de connexion, **sans bouton Google** (normal dans Expo Go).
   - Connexion par e-mail et mot de passe. Pour s'inscrire : le mail de vérification arrive dans Mailpit, `http://localhost:8025` sur le PC.
10. **Preuve** : après sa tentative, relance le script avec `BACKEND_LOG` ; la ligne « Téléphone » passe à OK quand le journal contient une requête `android` ou `ios`. Sinon, le téléphone n'atteint pas le port 3000.

## Dépannage

| Symptôme | Cause probable | Action |
| --- | --- | --- |
| `Failed to download remote update` (Expo Go) | Le téléphone n'atteint pas Metro : pare-feu Hyper-V de WSL, autre réseau, isolation des clients du point d'accès | **Utilisateur**, PowerShell administrateur : `New-NetFirewallHyperVRule -Name MusicRoomWSL -DisplayName "MusicRoom WSL" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 8081,3000`. **Ne pas** recommander `DefaultInboundAction Allow` (ouvre tous les ports, dont PostgreSQL). Vérifier que le téléphone est sur le même Wi-Fi, et que le Wi-Fi n'isole pas les clients (réseau d'école ou public : utiliser un partage de connexion du téléphone ou du PC) |
| `[runtime not ready]: Failed to get NitroModules` | Module Google natif chargé de façon stricte (absent d'Expo Go) | Se mettre sur un `main` contenant `loadOptional` (PR #21). Pour Google Sign-In : `make android-build` (build de développement) |
| Le manifeste n'annonce pas l'IP LAN | Metro lancé sans `REACT_NATIVE_PACKAGER_HOSTNAME` | Relancer Metro avec la variable (TaskStop sur l'ancien) |
| Écran de connexion visible mais « Network request failed » | `EXPO_PUBLIC_API_URL` faux ou port 3000 bloqué | Corriger `mobile/.env`, **redémarrer Metro** (les variables sont lues au démarrage), vérifier la règle de pare-feu sur le port 3000 |
| Aucune requête du téléphone dans le journal | Le téléphone n'atteint pas le backend | Même cause que ci-dessus ; tester depuis le navigateur du téléphone : `http://<ip>:3000/api/x` doit répondre 404 |
| Wi-Fi Windows classé « Public » (`!!`) | Profil réseau restrictif | Seulement si les contrôles sont OK mais que le téléphone n'arrive pas à se connecter : passer le réseau en « Privé » |
| P1000 | Voir étape 4 | Demander avant `make clean` |
| `Metro is running in CI mode` | Lancé avec `CI=1` | Relancer sans |
| Bouton Google absent | Normal dans Expo Go | Utiliser un build de développement pour tester Google |
| Expo Go refuse le projet (version du SDK) | Expo Go et SDK 57 incompatibles | Mettre à jour Expo Go ; sinon build de développement |

## Fin de session
Dis ce qui tourne (Metro, backend, conteneurs) et comment l'arrêter : TaskStop pour Metro et le backend, `make down` pour les conteneurs. Une règle de pare-feu Hyper-V créée par l'utilisateur peut être retirée avec `Remove-NetFirewallHyperVRule -Name MusicRoomWSL`.
