FROM node:24-bookworm-slim
WORKDIR /app
COPY . .
RUN npm run build && npm test && mkdir -p /app/data /app/backups && chown -R node:node /app/data /app/backups
USER node
ENV NODE_ENV=production DATABASE_PATH=/app/data/cardvestra.sqlite
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8787/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node","scripts/local.mjs"]
