# ============================================
# DeltaConnect - Node.js API Server Dockerfile
# Deploy on Render / Railway / Koyeb
# ============================================

FROM node:18-alpine

WORKDIR /app

# Copy package.json and install dependencies first (for better caching)
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm install --production

# Copy the rest of the project
COPY . .

# The server directory has index.js, searchRoutes.js, migrate.js, env.js
# We keep the frontend files too since express.static serves them

WORKDIR /app/server

EXPOSE 3001

CMD ["node", "index.js"]