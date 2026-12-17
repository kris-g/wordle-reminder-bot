FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:26-alpine
# The app runs with plain node; drop npm, npx, corepack and yarn, whose bundled
# packages are most of the CVEs in a stock node image.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
      /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
WORKDIR /home/node/app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json index.js ./
USER node
CMD [ "node", "index.js" ]
