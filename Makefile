# HarasManager Web — atajos de desarrollo. `make help` lista los comandos.
SHELL := /bin/bash
.DEFAULT_GOAL := help
BUN := bun
COMPOSE := docker compose

.PHONY: help setup dev build preview test test-watch lint typecheck check gen-api up down docker-build tf-init tf-plan tf-apply clean

help: ## Lista los comandos disponibles
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

setup: ## Primera vez: .env.local + bun install
	@test -f .env.local || cp .env.example .env.local
	$(BUN) install
	@echo "Completá .env.local y corré 'make dev'."

dev: ## Vite en http://localhost:5173
	$(BUN) run dev

build: ## Build de producción en dist/
	$(BUN) run build

preview: ## Sirve dist/ localmente
	$(BUN) run preview

test: ## Tests (vitest run)
	$(BUN) run test

test-watch: ## Tests en modo watch
	$(BUN) run test:watch

lint: ## eslint
	$(BUN) run lint

typecheck: ## tsc --noEmit
	$(BUN) run typecheck

check: ## lint + typecheck + test + build (lo mismo que CI)
	$(BUN) run check

gen-api: ## Regenera src/types/api.generated.ts desde la API local (o OPENAPI_URL=...)
	$(BUN) run gen:api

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
