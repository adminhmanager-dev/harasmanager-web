variable "vercel_team" {
  type        = string
  description = "Slug del team de Vercel"
}

variable "github_repo" {
  type        = string
  description = "owner/repo del front"
}

variable "supabase_url_production" {
  type = string
}

variable "supabase_anon_production" {
  type        = string
  description = "Clave anon: pública por diseño"
}

variable "supabase_url_preview" {
  type        = string
  description = "Supabase de staging"

  validation {
    condition     = var.supabase_url_preview != var.supabase_url_production
    error_message = "Los previews no pueden usar el Supabase de producción."
  }
}

variable "supabase_anon_preview" {
  type = string
}

variable "api_url_production" {
  type        = string
  default     = ""
  description = "Vacío = producción sigue 100% por Supabase"
}

variable "api_url_preview" {
  type    = string
  default = ""
}

variable "api_dominios_production" {
  type        = string
  description = "Dominios que van por la API, separados por coma (ADR-008). Se cambia en flags.auto.tfvars"
}

variable "api_dominios_preview" {
  type = string
}
