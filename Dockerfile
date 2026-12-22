FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && mkdir -p data && chown node:node data
ENV HOST=0.0.0.0
USER node
EXPOSE 3001
CMD ["npm","start"]
