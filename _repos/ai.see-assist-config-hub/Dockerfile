FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --legacy-peer-deps

COPY . .
RUN npm run build

# Production stage
FROM node:20-alpine

RUN mkdir -p /app /data

WORKDIR /app

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./

RUN npm ci --legacy-peer-deps --production && npm cache clean --force

ENV NODE_ENV=production

EXPOSE 4010

CMD ["node", "dist/main.js"]

ARG COMMIT_ID=unknown
LABEL software.aisee.commit=${COMMIT_ID}
