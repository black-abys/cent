FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
WORKDIR /app/server
RUN npm ci --omit=dev
WORKDIR /app
COPY server ./server
COPY data ./data
COPY db ./db
ENV PORT=4317
EXPOSE 4317
CMD ["node", "server/src/index.js"]
