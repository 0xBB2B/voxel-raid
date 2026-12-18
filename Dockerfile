FROM --platform=$BUILDPLATFORM node:22-alpine AS dependencies
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && mkdir -m 700 db log

FROM node:22-alpine
WORKDIR /game
ENV NODE_ENV=production PORT=2567
COPY --from=dependencies /build/node_modules/ws ./node_modules/ws
COPY --from=dependencies --chown=node:node /build/db ./db
COPY --from=dependencies --chown=node:node /build/log ./log
COPY package.json index.html ./
COPY server ./server
COPY src/*.js ./src/
USER node
EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server/index.js"]
