FROM node:20-alpine as BUILDER
ARG BUILD_ENVIRONMENT=production

# Set the working directory inside the container
WORKDIR /app

# Copy the package.json and package-lock.json (if available)
COPY package*.json ./

# Install dependencies
RUN npm i

# Copy the local code to the container's working directory
COPY . .

# Set environment variables with default values
ENV VITE_BACKEND_HOST=demo.aisee.software \
    VITE_BACKEND_PORT=5001 \
    VITE_HISTORY_IMAGES=${VITE_HISTORY_IMAGES:-20} \
    VITE_HUMAN_DEFECT_TYPES=${VITE_HUMAN_DEFECT_TYPES:-"Lackierfehler"} \
    VITE_CUSTOMER_LOGO=${VITE_CUSTOMER_LOGO:-"/customerLogos/default-logo.png"} \
    VITE_SERVICE_CONTRACT=${VITE_SERVICE_CONTRACT:-gold} \
    VITE_THRESHOLD=${VITE_THRESHOLD:-0.5} \
    VITE_SIMPLE_DEFECT_BUTTON_MODE=${VITE_SIMPLE_DEFECT_BUTTON_MODE:-true} \
    VITE_CAMERA_GRID_ROWS=${VITE_CAMERA_GRID_ROWS:-6} \
    VITE_CAMERA_GRID_COLS=${VITE_CAMERA_GRID_COLS:-8} \
    VITE_CAMERA_TILE_WIDTH=${VITE_CAMERA_TILE_WIDTH:-4096} \
    VITE_CAMERA_TILE_HEIGHT=${VITE_CAMERA_TILE_HEIGHT:-3000} \
    VITE_CAMERA_OVERLAP_PERCENTAGE=${VITE_CAMERA_OVERLAP_PERCENTAGE:-0.35}

# Build the app using Vite
RUN npm run build

# Command to serve the app using Vite's preview feature
CMD ["npm", "run", "preview"]
