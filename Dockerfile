# Stage 1: Build Vite + React + TypeScript bundle
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Vite bakes VITE_* variables at build time; override via --build-arg
ARG VITE_API_URL=https://saudagarbe.daffahmad.my.id
ARG VITE_MOCK_API=false
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_MOCK_API=$VITE_MOCK_API

RUN npm run build

# Stage 2: Serve static SPA with Nginx
FROM nginx:1.27-alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
