FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/fixlist.db
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.js"]
