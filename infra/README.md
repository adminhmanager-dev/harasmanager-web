# Infra del front

Terraform para el proyecto de Vercel y sus variables `VITE_*` (WEB-041). Hace falta Terraform ≥ 1.10.
CI valida la configuración, sin credenciales; el plan y el apply son a mano.

## La primera vez: importar lo que ya existe

```bash
cd infra/terraform
export VERCEL_API_TOKEN=... AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=...
cp prod.tfvars.example prod.tfvars && cp prod.s3.tfbackend.example prod.s3.tfbackend   # y completar
terraform init -backend-config=prod.s3.tfbackend
terraform import -var-file=prod.tfvars vercel_project.web prj_XXXX
```

Después, cada variable que ya esté cargada en Vercel. Los ids salen de `vercel env ls --format json`
o de la API; la clave es `NOMBRE-ambiente`:

```bash
terraform import -var-file=prod.tfvars 'vercel_project_environment_variable.env["VITE_SUPABASE_URL-production"]' prj_XXXX/ENV_ID
```

`terraform plan -var-file=prod.tfvars` tiene que quedar **sin cambios en producción** antes del primer
apply. Dos casos esperables:

- Una variable que hoy sirve a varios ambientes a la vez (production + preview): partirla en dos en
  Vercel antes de importar.
- Una variable marcada *Sensitive*: Vercel no devuelve su valor. Terraform la va a recrear con el de
  `prod.tfvars`; revisar que sea el mismo.

Si el plan quiere **destruir** algo, no aplicar.

## Prender un dominio por la API

1. PR a `infra/terraform/flags.auto.tfvars`.
2. `terraform plan` y `terraform apply` con `-var-file=prod.tfvars`.
3. **Volver a deployar**: Vite mete las variables en el build, así que el cambio no llega solo.

Para apagarlo, lo mismo al revés.
