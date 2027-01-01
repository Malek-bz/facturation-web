# Construire depuis la racine du projet : docker build -f web/Dockerfile -t facturation .
FROM mcr.microsoft.com/playwright:v1.49.1-noble
WORKDIR /app
COPY . .
RUN cd mobile && npm ci && cd ../web && npm install && npm run build
ENV DATA_DIR=/data
EXPOSE 3000
CMD ["node", "web/server.js"]
