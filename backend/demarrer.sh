#!/usr/bin/env bash
# ==============================================================
# Script de démarrage Backend Rent A Car (Linux / Docker)
# ==============================================================
set -e

cd "$(dirname "$0")"

if ! command -v docker &> /dev/null; then
    echo "[ERREUR] Docker n'est pas installé. Veuillez l'installer avant de continuer."
    exit 1
fi

if [ ! -f .env ]; then
    if [ -f .env.example ]; then
        echo "[INFO] Création du fichier .env depuis .env.example..."
        cp .env.example .env
    fi
fi

echo "[1/2] Démarrage du conteneur Backend..."
docker compose up -d --build

echo ""
echo "[2/2] Adresses IP détectées :"
hostname -I 2>/dev/null || ip addr show | grep -E "inet " | grep -v "127.0.0.1"

echo ""
echo "========================================================"
echo " SUCCÈS : Le Backend tourne sur le port 3000 !"
echo "========================================================"

