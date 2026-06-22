FROM node:20-alpine AS builder

# Install build dependencies
RUN apk add --no-cache g++ make python3
WORKDIR /app

# Install dependencies first (better layer caching)
COPY package*.json ./
RUN npm ci --unsafe --legacy-peer-deps

# Copy source code
COPY . .
# Ensure config directory exists and customer_signals.json is present
RUN mkdir -p /app/config && \
    if [ ! -f /app/config/customer_signals.json ]; then \
        echo '{"signals":[],"connected":false,"protocol":"unknown"}' > /app/config/customer_signals.json; \
    fi

# Build application
ARG BUILD_ENVIRONMENT=production
ARG COMMIT_ID=unknown
RUN npm version prerelease --preid=${COMMIT_ID} --no-git-tag-version
RUN npm run "build:${BUILD_ENVIRONMENT}"

# Handle certificates if they exist
RUN mkdir -p /app/build/certs && \
    if [ -d /app/src/certs ] && [ "$(ls -A /app/src/certs/*.pem 2>/dev/null)" ]; then \
    cp /app/src/certs/*.pem /app/build/certs/ && \
    chmod 644 /app/build/certs/*.pem; \
    fi

# Production stage
FROM node:20-alpine

# Install production dependencies
RUN apk add --no-cache g++ make python3

# Create necessary directories
RUN mkdir -p /app/build/src/certs \
    && mkdir -p /app/config \
    && mkdir /data

WORKDIR /app

# Copy build artifacts and package files
COPY --from=builder /app/build ./build
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/tsconfig*.json ./
# Copy customer_signals.json config file from builder stage (can be overwritten via volume mount)
COPY --from=builder /app/config/customer_signals.json ./config/customer_signals.json

# Install production dependencies only
RUN npm ci --unsafe --legacy-peer-deps --production \
    && npm cache clean --force \
    && chmod -R 777 '.' \
    && chmod 644 /app/build/src/certs/*.pem || true

# Set environment variables
ARG BUILD_ENVIRONMENT=production
ENV BUILD_ENVIRONMENT ${BUILD_ENVIRONMENT}
ENV NODE_ENV=production
ENV NODE_OPTIONS --max_old_space_size=8192

# Expose port
EXPOSE 3000

# Set startup command based on environment
CMD ["npm", "run", "production"]

ARG COMMIT_ID=unknown
LABEL software.aisee.commit=${COMMIT_ID}
