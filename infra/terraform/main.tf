# Proyecto de Vercel y sus variables por ambiente (WEB-041). El proyecto ya existe: se importa, no se
# crea. Pasos en infra/README.md.

terraform {
  required_version = ">= 1.10" # bloqueo del state en S3 sin DynamoDB (use_lockfile)

  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.0"
    }
  }

  # El bucket y las credenciales no están acá: prod.s3.tfbackend.
  backend "s3" {}
}

provider "vercel" {
  # VERCEL_API_TOKEN en el entorno.
  team = var.vercel_team
}

resource "vercel_project" "web" {
  name      = "harasmanager-web"
  framework = "vite"
  git_repository = {
    type = "github"
    repo = var.github_repo
  }
  build_command   = "npm run build"
  install_command = "npm ci"

  lifecycle {
    prevent_destroy = true # es el sitio en producción
  }
}

locals {
  env = {
    production = {
      VITE_SUPABASE_URL  = var.supabase_url_production
      VITE_SUPABASE_ANON = var.supabase_anon_production
      VITE_API_URL       = var.api_url_production
      VITE_API_DOMINIOS  = var.api_dominios_production
    }
    # Otro Supabase: la API de staging rechaza los tokens de producción, y un preview no tiene que
    # poder escribir en los datos reales.
    preview = {
      VITE_SUPABASE_URL  = var.supabase_url_preview
      VITE_SUPABASE_ANON = var.supabase_anon_preview
      VITE_API_URL       = var.api_url_preview
      VITE_API_DOMINIOS  = var.api_dominios_preview
    }
  }

  # Las vacías no se cargan: para la app es lo mismo que no estén.
  env_flat = merge([
    for target, vars in local.env : {
      for k, v in vars : "${k}-${target}" => { key = k, target = target, value = v } if v != ""
    }
  ]...)
}

resource "vercel_project_environment_variable" "env" {
  for_each   = local.env_flat
  project_id = vercel_project.web.id
  key        = each.value.key
  value      = each.value.value
  target     = [each.value.target]
  # Todo lo VITE_* termina en el JavaScript público. Marcarlo sensible no lo protege y haría que el
  # plan nunca quede limpio (Vercel no devuelve el valor al importar).
  sensitive = false
}

output "project_id" {
  value = vercel_project.web.id
}
