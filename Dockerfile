# syntax=docker/dockerfile:1.7
# dev: Vite con hot reload. prod: build estático servido por nginx.
# Las VITE_* se resuelven en build time: pasarlas como --build-arg (o usar Vercel, que es el deploy real).

FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM deps AS dev
COPY . .
EXPOSE 5173
CMD ["bun", "run", "dev", "--host", "0.0.0.0"]

FROM deps AS build
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON
ARG VITE_API_URL
ARG VITE_API_DOMINIOS
COPY . .
RUN bun run build

FROM nginx:1.27-alpine AS prod
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
