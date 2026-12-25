# HarasManager Web — atajos de desarrollo. `make help` lista los comandos.
SHELL := /bin/bash
.DEFAULT_GOAL := help
NPM := npm
COMPOSE := docker compose

.PHONY: help setup dev build preview test test-watch e2e lint typecheck check gen-api gen-api-local up down docker-build tf-init tf-plan tf-apply clean

help: ## Lista los comandos disponibles
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

setup: ## Primera vez: .env.local + npm install
	@test -f .env.local || cp .env.example .env.local
	$(NPM) install
	@echo "Completá .env.local y corré 'make dev'."

dev: ## Vite en http://localhost:5173
	$(NPM) run dev

build: ## Build de producción en dist/
	$(NPM) run build

preview: ## Sirve dist/ localmente
	$(NPM) run preview

test: ## Tests (vitest run)
	$(NPM) test

test-watch: ## Tests en modo watch
	$(NPM) run test:watch

e2e: ## Smoke en navegador contra el Supabase local (ver e2e/README.md)
	$(NPM) run e2e

lint: ## eslint
	$(NPM) run lint

typecheck: ## tsc --noEmit
	$(NPM) run typecheck

check: ## lint + typecheck + test + build (lo mismo que CI)
	$(NPM) run check

gen-api: ## Regenera src/types/api.generated.ts desde la API local (o OPENAPI_URL=...)
	$(NPM) run gen:api

gen-api-local: ## Igual que gen-api, pero exporta openapi.json de ../harasmanager-api sin levantar la API
	$(MAKE) -C ../harasmanager-api openapi
	OPENAPI_URL=../harasmanager-api/openapi.json $(NPM) run gen:api

up: ## Front + API + DB con docker compose (requiere ../harasmanager-api)
	$(COMPOSE) up --build

down: ## Baja los contenedores
	$(COMPOSE) down

docker-build: ## Imagen estática (nginx) de producción
	docker build -t harasmanager-web:local .

tf-init: ## terraform init (Vercel)
	cd infra/terraform && terraform init

tf-plan: ## terraform plan
	cd infra/terraform && terraform plan -var-file=prod.tfvars

tf-apply: ## terraform apply
	cd infra/terraform && terraform apply -var-file=prod.tfvars

clean: ## Borra dist y caches
	rm -rf dist node_modules/.vite
