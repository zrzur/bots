FROM node:24-bookworm-slim
WORKDIR /bots
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p data && chown node:node data
USER node
CMD ["node", "run.mjs", "start", "all"]
