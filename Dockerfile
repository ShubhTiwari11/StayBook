FROM node:24-bookworm-slim AS frontend
WORKDIR /client
COPY client/package*.json ./
RUN npm ci --include=dev
COPY client/ .
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src/ src/
COPY --from=frontend /client/dist client/dist
ENV NODE_ENV=production PORT=5050
USER node
EXPOSE 5050
HEALTHCHECK --interval=10s --timeout=4s --retries=6 CMD ["node","-e","fetch('http://127.0.0.1:'+process.env.PORT+'/api/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","src/server.js"]
