# buster is required to have a correct minimum Git version for husky
ARG NODE_VERSION
FROM node:${NODE_VERSION}-buster

RUN mkdir /app \
  && chmod -R 777 /app \
  && apt-get update \
  && apt-get install -y nano bash-completion cmake \
  && npm completion > /etc/bash_completion.d/npm

ARG NPM_VERSION
ARG NESTJS_VERSION
RUN npm install -g "npm@^${NPM_VERSION}"

WORKDIR /app

COPY package.json package-lock.json* /app/

RUN npm install

CMD [ "npm", "run", "dev" ]
