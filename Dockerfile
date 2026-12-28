# Multi-stage Dockerfile for Srusti TechHack 3.0 Platform
# Stage 1: Build client and server
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json .npmrc ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Production runtime
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY package*.json .npmrc ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/build ./build
COPY --from=builder /app/server/files ./server/files
COPY --from=builder /app/package.json ./

RUN chown -R node:node /app
USER node

EXPOSE 3000

CMD ["node", "build/server.js"]
