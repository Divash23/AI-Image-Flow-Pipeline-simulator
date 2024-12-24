FROM node:current-bookworm-slim

# Set the working directory in the container
WORKDIR /app

# Or globally with TypeScript.
RUN npm install -g typescript ts-node tslib @types/node && npm install node-opcua winston node-opcua-client

COPY . .
# Specify the command to run when the container starts
CMD ["ts-node", "emulationserver.ts"]