---
name: expo-go-stop
description: Arrête ce que le test Expo Go a lancé (Metro, backend, conteneurs), vérifie que les ports sont libres, et propose en option un nettoyage (mobile/.env, règle de pare-feu Windows). À utiliser pour « j'ai fini de tester », « arrête Expo Go », « nettoie », « libère les ports ».
---

# Arrêt et nettoyage après un test Expo Go

Contraire du skill `expo-go-test`. Le travail est fait par `scripts/expo-go-stop.sh`, que tu peux aussi lui conseiller de lancer à la main.

## Règles à respecter
- **Jamais `pkill -f`** : le motif peut correspondre à ton propre shell. Le script tue par PID, et seulement les processus dont le répertoire courant est dans ce dépôt.
- **Un processus hors du dépôt n'est jamais touché** : le script le signale (PID, nom) et laisse le port occupé. Ne le tue pas toi-même sans demander.
- **Jamais de `make clean` sans demande explicite** : il supprime la base (comptes, playlists, votes). Le nettoyage de ce skill ne l'inclut pas.
- Ne jamais afficher de secret. Les `.env` ne sont pas supprimés.

## Déroulé

1. **Tâches de fond suivies** : si Metro ou le backend ont été lancés par toi avec `run_in_background`, arrête-les d'abord avec TaskStop (arrêt propre).
2. **Simulation** : `scripts/expo-go-stop.sh --dry-run` (ajoute `--clean` si l'utilisateur veut le nettoyage). Montre ce qui serait fait.
3. **Arrêt réel** : `scripts/expo-go-stop.sh` arrête Metro et le backend (y compris l'observateur `tsx watch` orphelin), lance `docker compose down` (les données de la base sont conservées), puis vérifie les ports 3000, 8081, 5432 et 8025.
4. **Nettoyage (option)** : `scripts/expo-go-stop.sh --clean` remet en plus `EXPO_PUBLIC_API_URL` de `mobile/.env` à sa valeur par défaut (fichier ignoré par git) et signale la règle de pare-feu Windows.
5. **Rapport** : dis ce qui a été arrêté, l'état des ports, et ce que l'utilisateur doit faire lui-même.

## Ce que seul l'utilisateur peut faire
- **Retirer la règle de pare-feu Hyper-V** (ports 8081 et 3000 ouverts au réseau local), dans PowerShell administrateur :
  `Remove-NetFirewallHyperVRule -Name MusicRoomWSL`
  Le script détecte si elle existe ; tu ne peux pas la retirer toi-même (droits administrateur).
- Fermer Expo Go sur le téléphone.

## Cas particuliers

| Constat | Action |
| --- | --- |
| `KO port 8081 toujours occupé` après l'arrêt | Un processus hors du dépôt l'occupe (le script l'a signalé avec son PID). Montre-le à l'utilisateur et demande avant de l'arrêter |
| Le script dit « le PID N tourne encore » | Le processus ignore SIGTERM : proposer `kill -9 N` et demander |
| Port 5432 occupé après `docker compose down` | Un PostgreSQL local (hors Docker) tourne : le signaler, ne pas l'arrêter |
| L'utilisateur veut repartir de zéro (base comprise) | `make clean`, **après confirmation explicite** que les données peuvent être effacées |
| L'utilisateur veut aussi libérer l'espace du build Android | `rm -rf mobile/android` (dossier généré, ignoré par git), après confirmation |
