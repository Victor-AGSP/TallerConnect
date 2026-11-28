FROM node:24-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ARG EXPO_PUBLIC_APP_ENV=integration
ARG EXPO_PUBLIC_API_URL=https://frontend-movil.inf.uct.cl/api
ARG EXPO_PUBLIC_USE_MOCK_AUTH=false
ARG EXPO_PUBLIC_USE_MOCK_SERVICES=false
ARG EXPO_PUBLIC_DEMO_WORKFLOW=false

ENV EXPO_PUBLIC_APP_ENV=${EXPO_PUBLIC_APP_ENV}
ENV EXPO_PUBLIC_API_URL=${EXPO_PUBLIC_API_URL}
ENV EXPO_PUBLIC_USE_MOCK_AUTH=${EXPO_PUBLIC_USE_MOCK_AUTH}
ENV EXPO_PUBLIC_USE_MOCK_SERVICES=${EXPO_PUBLIC_USE_MOCK_SERVICES}
ENV EXPO_PUBLIC_DEMO_WORKFLOW=${EXPO_PUBLIC_DEMO_WORKFLOW}
ENV EXPO_NO_DOTENV=1

RUN npx expo export --platform web \
    && test -f dist/index.html

FROM nginx/nginx-unprivileged:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/ /usr/share/nginx/html/

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
