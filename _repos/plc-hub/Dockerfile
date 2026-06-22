FROM node:20-alpine as BUILDER
RUN apk add g++ make python3 zeromq-dev
RUN mkdir /app
WORKDIR /app

COPY ./package.json /app/package.json
COPY ./package-lock.json /app/package-lock.json
RUN npm ci --unsafe --legacy-peer-deps
COPY ./client/package.json /app/client/package.json
COPY ./client/package-lock.json /app/client/package-lock.json
RUN cd client && npm ci
COPY . /app
ARG BUILD_ENVIRONMENT=production
ARG COMMIT_ID=unknown
RUN npm version prerelease --preid=${COMMIT_ID} --no-git-tag-version
RUN npm run "build:${BUILD_ENVIRONMENT}"


##
FROM node:20-alpine
RUN apk add g++ make python3 zeromq-dev

RUN mkdir /app \
  && mkdir /data

WORKDIR /app

COPY --from=BUILDER /app/package.json /app/package.json
COPY --from=BUILDER /app/package-lock.json /app/package-lock.json
RUN npm ci --unsafe --legacy-peer-deps --production \
    && npm cache clean --force \
    && chmod -R 777 '.'
COPY --from=BUILDER /app/build /app/build
COPY --from=BUILDER /app/config /app/config
COPY --from=BUILDER /app/client/dist /app/client/dist

ARG BUILD_ENVIRONMENT=production
ENV BUILD_ENVIRONMENT ${BUILD_ENVIRONMENT}
ENV NODE_ENV production
ENV NODE_OPTIONS --max_old_space_size=4096

CMD ["node", "-r", "module-alias/register", "build/main.js"]

EXPOSE 5010
EXPOSE 502

ARG COMMIT_ID=unknown
LABEL software.aisee.commit=${COMMIT_ID}
