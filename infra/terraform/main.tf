# Proyecto de Vercel y sus variables por ambiente. Opcional: el proyecto ya existe hoy y se
# puede importar (`terraform import vercel_project.web <id>`). Útil para que los flags por
# dominio (VITE_API_DOMINIOS) queden versionados y no se cambien a mano en el dashboard.

terraform {
  required_version = ">= 1.7"
  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 2.0"
    }
  }
}

provider "vercel" {
  # VERCEL_API_TOKEN en el entorno. team = var.vercel_team
  team = var.vercel_team
}

variable "vercel_team" { type = string }
variable "github_repo" { type = string } # tperezz/harasmanager-web
variable "supabase_url" { type = string }
variable "supabase_anon" {
  type      = string
  sensitive = true
}
variable "api_url_production" { type = string }
variable "api_url_preview" { type = string }
variable "api_dominios_production" {
  type    = string
  default = ""
}
variable "api_dominios_preview" {
  type    = string
  default = "*"
}

resource "vercel_project" "web" {
  name      = "harasmanager-web"
  framework = "vite"
  git_repository = {
    type = "github"
    repo = var.github_repo
  }
  build_command   = "bun run build"
  install_command = "bun install --frozen-lockfile"
}

locals {
  env = {
    VITE_SUPABASE_URL  = { production = var.supabase_url, preview = var.supabase_url }
    VITE_SUPABASE_ANON = { production = var.supabase_anon, preview = var.supabase_anon }
    VITE_API_URL       = { production = var.api_url_production, preview = var.api_url_preview }
    VITE_API_DOMINIOS  = { production = var.api_dominios_production, preview = var.api_dominios_preview }
  }
  env_flat = merge([
    for k, v in local.env : {
      for target, value in v : "${k}-${target}" => { key = k, target = target, value = value }
    }
  ]...)
}

resource "vercel_project_environment_variable" "env" {
  for_each   = local.env_flat
  project_id = vercel_project.web.id
  key        = each.value.key
  value      = each.value.value
  target     = [each.value.target]
  sensitive  = each.value.key == "VITE_SUPABASE_ANON"
}

output "project_id" { value = vercel_project.web.id }
