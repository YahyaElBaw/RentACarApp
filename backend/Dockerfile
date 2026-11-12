# ==============================================================
# Dockerfile - DJERBA RENT A CAR (Backend NestJS)
# Image optimisée multi-stage pour déploiement rapide et léger
# ==============================================================

# --------------------------------------------------------------
# Étape 1 : Construction (Builder)
# --------------------------------------------------------------
FROM node:20-bookworm-slim AS builder

WORKDIR /app

# Copie des manifests de dépendances
COPY package*.json ./

# Installation propre des dépendances complètes pour la compilation
RUN npm ci

# Copie du code source et de la configuration TypeScript / NestJS
COPY tsconfig*.json nest-cli.json ./
COPY src/ ./src/

# Compilation NestJS vers JavaScript (/app/dist)
RUN npm run build

# --------------------------------------------------------------
# Étape 2 : Exécution de Production (Runner)
# --------------------------------------------------------------
FROM node:20-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Création des répertoires pour la persistance locale
RUN mkdir -p /app/config /app/public/uploads

# Copie des manifests
COPY package*.json ./

# Installation des dépendances de production uniquement
RUN npm ci --omit=dev && npm cache clean --force

# Copie des fichiers compilés depuis le builder
COPY --from=builder /app/dist ./dist

# Exposition du port backend
EXPOSE 3000

# Démarrage du serveur NestJS
CMD ["node", "dist/main"]

