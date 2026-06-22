# buster is required to have a correct minimum Git version for husky
ARG NODE_VERSION
FROM node:${NODE_VERSION}-buster

RUN mkdir /app \
  && chown -R node:node /app \
  && apt-get update \
  && apt-get install -y nano bash-completion \
  && npm completion > /etc/bash_completion.d/npm \
  && apt-get update \
  && apt-get install -y chromium

ENV CHROME_BIN=/usr/bin/chromium

ARG NPM_VERSION
ARG NESTJS_VERSION
RUN npm install -g "npm@^${NPM_VERSION}" 

WORKDIR /app

COPY package.json package-lock.json* /app/

RUN npm install

CMD ["npm", "run", "dev"]