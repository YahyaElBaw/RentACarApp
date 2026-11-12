# 🚀 Déploiement Docker du Backend - DJERBA RENT A CAR

Ce guide explique comment installer et exécuter le backend de l'application sur un **autre PC** (ou serveur local) de manière 100% autonome et facile grâce à Docker.

---

## 📋 Prérequis sur le nouveau PC

1. **Installer Docker** :
   - Sur **Windows** : Télécharger et installer [Docker Desktop pour Windows](https://www.docker.com/products/docker-desktop/).
   - Sur **Linux** (Ubuntu / Debian) : `sudo apt update && sudo apt install -y docker.io docker-compose-v2`
2. Assurez-vous que Docker est démarré.

---

## 📂 Étape 1 : Copier le dossier Backend sur le nouveau PC

Vous pouvez au choix :
- Copier l'intégralité du dossier `backend/` sur une clé USB ou par le réseau local vers le nouveau PC.
- Ou cloner le dépôt git sur le nouveau PC (`git clone ...`).

---

## ⚙️ Étape 2 : Configuration (.env)

Dans le dossier `backend/`, vérifiez la présence du fichier `.env`.
Si vous partez d'un nouveau dossier, copiez `.env.example` en `.env` :
```bash
cp .env.example .env
```
Le fichier contient déjà la configuration de connexion MongoDB Atlas et Cloudinary.

---

## ▶️ Étape 3 : Lancer le Backend

### Sur Windows :
Double-cliquez simplement sur :
👉 **`demarrer.bat`**

Le script va :
1. Construire l'image Docker optimisée (`node:20-bookworm-slim`).
2. Démarrer le conteneur en arrière-plan avec redémarrage automatique (`restart: always`).
3. Afficher l'adresse IP locale du PC (ex: `http://192.168.1.150:3000`).

*(Facultatif sur Windows)* : Si vous recevez des blocages depuis les autres PC, faites un clic droit puis **"Exécuter en tant qu'administrateur"** sur 👉 **`OUVRIR_PARE_FEU.bat`** pour autoriser le port 3000.

### Sur Linux / macOS :
Dans un terminal dans le dossier `backend/` :
```bash
chmod +x *.sh
./demarrer.sh
```

---

## 🔌 Étape 4 : Connecter les applications Frontend

Depuis n'importe quel autre ordinateur ou tablette sur le même réseau Wi-Fi / LAN :
1. Lancez l'application **DJERBA RENT A CAR**.
2. Sur l'écran de connexion, cliquez sur l'icône **Serveur** ⚙️ (en haut à droite).
3. Sélectionnez le mode **"Réseau Local (LAN)"**.
4. Saisissez l'adresse IP du nouveau PC (ex: `http://192.168.1.150:3000`).
5. Cliquez sur **"Tester la connexion"** (un voyant vert 🟢 apparaît) puis **"Enregistrer"**.

---

## 🛠️ Commandes utiles

| Action | Windows | Linux / Mac |
|---|---|---|
| **Démarrer / Mettre à jour** | Double-clic sur `demarrer.bat` | `./demarrer.sh` ou `docker compose up -d --build` |
| **Voir les logs en direct** | Double-clic sur `logs.bat` | `./logs.sh` ou `docker compose logs -f backend` |
| **Arrêter le serveur** | Double-clic sur `arreter.bat` | `./arreter.sh` ou `docker compose down` |
| **Vérifier l'état** | `docker ps` | `docker ps` |

