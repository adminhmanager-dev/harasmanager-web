/**
 * Genera docs/tickets/WEB-*.md y docs/PLAN-MIGRACION.md a partir de TICKETS.
 * Correr: `node scripts/gen-tickets.ts`. Para marcar uno hecho: `done: true`.
 */
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

type Ticket = {
  id: string
  fase: number
  titulo: string
  agente: string
  dep: string[]
  est: 'S' | 'M' | 'L' | 'XL'
  desc: string
  ok: string[]
  done?: boolean
  parcial?: boolean
}

const FASES: Record<number, [string, string]> = {
  0: ['Fundaciones', 'Repo con Node 24 + npm, cliente API, tipos generados, CI.'],
  1: ['Slice vertical', 'La transferencia embrionaria va por la API con flag, sin tocar componentes.'],
  2: ['Migración por dominio', 'Un service por ticket, de menor a mayor riesgo, en el mismo orden que el repo api.'],
  3: ['Auth, storage y pagos', 'Perfil desde /me, signed URLs desde la API, checkout por la API.'],
  4: ['Infra y seguridad', 'CSP, Vercel con Terraform, e2e.'],
  5: ['Cutover y limpieza', 'Borrar el camino Supabase dominio por dominio; sacar supabase-js de todo salvo Auth.'],
  6: ['Superadmin: métricas y trazabilidad', 'Pestañas nuevas del panel superadmin sobre la Fase 12 del repo api. Spec: `docs/METRICAS-TRAZABILIDAD.md` del repo api. Es UI nueva, no una migración: acá los componentes sí cambian, y solo existe el camino API (sin flag ni camino Supabase).'],
}

const TICKETS: Ticket[] = [
  { id: 'WEB-001', fase: 0, titulo: 'Repo con bun, Makefile, Docker y CI', agente: 'dev-frontend', dep: [], est: 'S', done: true,
    desc: 'Copia del `frontend/` legado como raíz del repo; `bun.lock`; `Makefile` (`setup/dev/check`); `Dockerfile` dev/prod (nginx) y `docker-compose.yml` que incluye el del repo api; GitHub Actions con `bun run check`. **2026-11-18:** bun reemplazado por Node 24 + npm (ADR-009 del repo api).',
    ok: ['`make setup && make dev` en limpio', 'CI verde', 'Lint 0 errores, tests y build iguales a los del repo legado'] },
  { id: 'WEB-002', fase: 0, titulo: 'Cliente API y feature flags por dominio', agente: 'migrador-services', dep: ['WEB-001'], est: 'S', done: true,
    desc: '`src/lib/api.ts`: `api.get/post/put/patch/delete` con el token de Supabase, `ApiError {status, code, detail}`, `usaApi(dominio)` leyendo `VITE_API_URL` + `VITE_API_DOMINIOS` (ADR-008 del repo api). Tipos de env en `vite-env.d.ts`. `.env.example` actualizado.',
    ok: ['Tests de `usaApi` (sin URL, dominio ausente, presente, `*`)', 'Sin `VITE_API_URL` la app se comporta exactamente como hoy'] },
  { id: 'WEB-003', fase: 0, titulo: 'Tipos generados desde openapi.json', agente: 'migrador-services', dep: ['WEB-002', 'API-012'], est: 'S', done: true,
    desc: '`npm install -D openapi-typescript`; `make gen-api` genera `src/types/api.generated.ts` desde la API local (o `OPENAPI_URL`). Helper `type Api<\'GET\', \'/me\'>` para extraer tipos de respuesta. El archivo se commitea y CI verifica que esté al día contra el `openapi.json` del repo api (job que lo descarga del último artefacto de CI de la API).',
    ok: ['`src/types/api.generated.ts` commiteado y protegido de edición manual (deny en `.claude/settings.json`)', 'Job de CI que falla si está desactualizado'] },
  { id: 'WEB-004', fase: 0, titulo: 'Manejo global de ApiError y sesión', agente: 'dev-frontend', dep: ['WEB-002'], est: 'S', done: true,
    desc: 'Interceptar `ApiError`: 401 ⇒ cerrar sesión y redirigir a login; 403/404 ⇒ toast con `detail`; 422 `business_rule` ⇒ mostrar `detail` en el formulario. Un helper `mostrarErrorApi(e)` en `utils/error.ts` que también entiende los errores de Supabase que ya existen.',
    ok: ['Mismo UX de error para ambos caminos', 'Test del helper con `ApiError` y con errores de Supabase'] },

  { id: 'WEB-010', fase: 1, titulo: 'Slice: registrar transferencia embrionaria por la API', agente: 'migrador-services', dep: ['WEB-003', 'WEB-004', 'API-040'], est: 'S', parcial: true,
    desc: 'En `crianzaService.ts`, solo `registrarTransferencia`: `usaApi(\'cria_transferencia\')` ⇒ `api.post(\'/cria/transferencias\')`; si no, la RPC actual. Adaptar la respuesta al tipo que ya consume `crianzaStore`. Es el primer dominio real; valida el patrón entero.',
    ok: ['Con flag apagado nada cambia (test)', 'Con flag prendido contra la API de staging, la transferencia queda igual que por RPC (comparar filas, ticket API-041)', 'Preview de Vercel con `VITE_API_DOMINIOS=cria_transferencia`'] },

  { id: 'WEB-020', fase: 2, titulo: 'Migrar catalogoService', agente: 'migrador-services', dep: ['WEB-010', 'API-050'], est: 'S', parcial: true,
    desc: '13 funciones de solo lectura. Dominio `catalogos`. Cachear en memoria en el service (hoy se repiten las queries).',
    ok: ['Ambos caminos testeados', 'Flag prendido en producción tras una semana en preview'] },
  { id: 'WEB-021', fase: 2, titulo: 'Migrar caballoService (y vetLimiteService)', agente: 'migrador-services', dep: ['WEB-020', 'API-052', 'API-063'], est: 'L', parcial: true,
    desc: `\`caballoService.ts\` (617 líneas, 8 RPCs) + \`vetLimiteService.ts\` (6 RPCs). Dominios \`caballos\` y \`vet\`. Incluye listados por rol, alta/edición, baja, operaciones de vet, límite freemium. Partir en sub-PRs: listados → escritura sociedad → operaciones vet.

Consumidor nuevo desde el PR #137 del legado: **Yeguas preñadas** (\`/prenadas\`) usa
\`listar\`/\`listarDelVeterinario\` y filtra por \`prenada\` y \`fecha_prenez\`; esos campos tienen que
seguir viniendo en el camino API. \`NuevoCaballoModal\` ahora acepta \`initialValues\` (fecha de
nacimiento, categoría, padre y madre) y \`CaballosPage\` lo abre desde \`location.state.nuevoCaballo\`.`,
    ok: ['`importarCaballos` (utils) sigue funcionando: la importación masiva pasa por el endpoint de alta', 'Tests de ambos caminos por función', 'Sin cambios en `pages/caballos`'] },
  { id: 'WEB-022', fase: 2, titulo: 'Migrar campoService, tagService, marcaService, empresaService', agente: 'migrador-services', dep: ['WEB-021', 'API-053', 'API-054', 'API-051'], est: 'S', parcial: true,
    desc: 'Services chicos de la sociedad. Dominios `campos`, `tags`, `sociedades`.',
    ok: ['Ambos caminos testeados'] },
  { id: 'WEB-023', fase: 2, titulo: 'Migrar crianzaService completo y vaciar crianzaStore de reglas', agente: 'migrador-services', dep: ['WEB-021', 'API-057'], est: 'XL', parcial: true,
    desc: `\`crianzaService.ts\` (1002 líneas, 15 RPCs). Dominio \`cria\` (absorbe \`cria_transferencia\`). **\`reglasParaRegistro\` y \`sincronizarVencidos\` salen de \`crianzaStore.ts\`** en el camino API: el backend devuelve los recordatorios generados y los estados ya recalculados. El store queda como cache de UI. Partir en sub-PRs por sub-dominio (registros, flushings/embriones, ecografías, recordatorios, ranking/parentesco, eliminaciones, configuración del vet).

### Cambios del legado a tener en cuenta (PRs #136–#138)

- **Nueva función \`listarInseminaciones(sociedadId?)\`** (#137): lectura directa de
  \`cria_registro_clinico\` (chip \`IN\`, con padrillo). Sin \`sociedadId\` devuelve lo del vet. Necesita
  su endpoint en API-057.
- **Nueva pantalla Yeguas preñadas** (\`pages/estadisticas/PrenadasPage.tsx\`, ruta \`/prenadas\`, roles
  admin/veterinario/piloto): usa \`listarTransferencias\`/\`listarTransferenciasVet\` +
  \`listarInseminaciones\` (si fallan, la lista sale igual sin progenitores) y
  \`caballoService.listar\`/\`listarDelVeterinario\`. El botón "Nació" navega a \`/caballos\` con
  \`state.nuevoCaballo\` para abrir el alta con progenitores precargados.
- **Estadísticas por caballo** (#136) ya no llama a \`listarFlushingsPorCaballo\` /
  \`listarEmbrionesPorDonante\`: carga \`listarFlushings\` + \`listarTodosEmbriones\` (o las \`*Vet\`)
  y filtra en memoria al elegir un caballo.
- **Descendencia** (#138) muestra por defecto los primeros 30 caballos en una tabla y el buscador
  filtra en vivo; no cambia qué funciones del service usa.
- **Flushing/Ovulados** (#136) muestra solo receptoras ovuladas (filtro en el cliente sobre
  \`ovuladosPorDia\`). **Registro de cría**: el campo "Fecha de flushing programada" ya no se edita
  y "Días post-OV" solo aparece al editar un registro existente.`,
    ok: ['`crianzaStore.test.ts` adaptado: las reglas se testean en el repo api, acá solo el cache', 'Calendario, panel reproductivo, descendencia, estadísticas y yeguas preñadas sin cambios visibles', 'Ambos caminos testeados'] },
  { id: 'WEB-024', fase: 2, titulo: 'Migrar historialService', agente: 'migrador-services', dep: ['WEB-021', 'API-056'], est: 'M', done: true,
    desc: 'Consultas, medicamentos, partes afectadas, anulación. Dominio `historial`. Las imágenes de consulta esperan WEB-031.',
    ok: ['Anular solo por el autor (la API devuelve 403; la UI ya oculta el botón)', 'Ambos caminos testeados'] },
  { id: 'WEB-025', fase: 2, titulo: 'Migrar sanidadService y sacar la lógica de los modales', agente: 'migrador-services', dep: ['WEB-024', 'API-058'], est: 'M', done: true,
    desc: '5 RPCs. Dominio `sanidad`. `NuevoTrabajoSanitarioModal.tsx` deja de agrupar por empresa (lo hace `POST /planes-sanitarios`); `DetallePlanSanitario.tsx` deja de armar el plan de reprogramación.',
    ok: ['Los dos modales solo arman el payload y muestran el resultado', 'Ambos caminos testeados'] },
  { id: 'WEB-026', fase: 2, titulo: 'Migrar torneoService', agente: 'migrador-services', dep: ['WEB-022', 'API-059'], est: 'S', parcial: true,
    desc: 'Kanban con dnd-kit: `guardarAsignaciones` ⇒ `PUT /torneos/{id}/jugadores/{jid}/caballos`. Dominio `torneos`.',
    ok: ['Drag & drop sin cambios de UX', 'Ambos caminos testeados'] },
  { id: 'WEB-027', fase: 2, titulo: 'Migrar adminService, superAdminService, moduloService, perfilService, transferEmpresaService', agente: 'migrador-services', dep: ['WEB-022', 'API-061', 'API-062', 'API-032'], est: 'M', parcial: true,
    desc: 'Dominios `admin`, `superadmin`, `sociedades`. `functions.invoke(\'create-user\')` y `eliminar-usuario` pasan a endpoints de la API. `getMisAccesos` ⇒ `GET /me/modulos`.',
    ok: ['Invitar usuario y eliminar usuario funcionan por la API en staging', 'Ambos caminos testeados'] },
  { id: 'WEB-028', fase: 2, titulo: 'Migrar notificacionService, leadsService, terminosService', agente: 'migrador-services', dep: ['WEB-020', 'API-060', 'API-064'], est: 'S', done: true,
    desc: 'Dominios `alertas` y `legales`. `POST /leads` es público (landing).',
    ok: ['La landing sigue funcionando sin sesión', 'Ambos caminos testeados'] },

  { id: 'WEB-030', fase: 3, titulo: 'useAuth: perfil y módulos desde /me', agente: 'dev-frontend', dep: ['WEB-027', 'API-012', 'API-032'], est: 'M', done: true,
    desc: '`cargarPerfilProd` en `hooks/useAuth.ts` hoy lee `usuario` y `membresia` por PostgREST. Con flag `sociedades`: un solo `GET /me` (+ `/me/modulos`) que devuelve rol, sociedad activa y módulos. El listener de `onAuthStateChange` y el login **no cambian**.',
    ok: ['Login/logout/reset idénticos', 'Un solo round-trip al arrancar en vez de tres', 'Ambos caminos testeados'] },
  { id: 'WEB-031', fase: 3, titulo: 'Storage vía signed URLs de la API (foto, fichaHistorica, imágenes de consulta)', agente: 'migrador-services', dep: ['WEB-024', 'API-070'], est: 'M', parcial: true,
    desc: '`fotoService.ts`, `fichaHistoricaService.ts` y la parte de storage de `historialService.ts`: pedir a `POST /archivos/signed-url` y subir/leer con la URL firmada. Dominio `archivos`. `storage.from(...)` queda solo en el camino viejo.',
    ok: ['Subir foto, ver foto, exportar ficha histórica funcionan con el flag', 'Ambos caminos testeados'] },
  { id: 'WEB-032', fase: 3, titulo: 'Suscripción vet por la API (checkout y cancelar)', agente: 'migrador-services', dep: ['WEB-021', 'API-085'], est: 'S', parcial: true,
    desc: '`suscripcionVetService.ts`: `functions.invoke(\'crear-suscripcion-vet\'|\'cancelar-suscripcion-vet\')` ⇒ `POST /vet/suscripcion/checkout` y `DELETE /vet/suscripcion`. Dominio `suscripcion`. El `init_point` de MercadoPago se abre igual.',
    ok: ['Checkout sandbox de punta a punta en staging', 'Ambos caminos testeados'] },

  { id: 'WEB-040', fase: 4, titulo: 'CSP y headers con el origen de la API', agente: 'dev-frontend', dep: ['WEB-002'], est: 'S', parcial: true,
    desc: '`vercel.json`: `connect-src` incluye el dominio de la API (hoy `*.up.railway.app` y `api.harasmanager.com` como placeholder: ajustar al dominio real). `img-src` para signed URLs. Revisar que nada requiera `unsafe-eval`.',
    ok: ['Cero violaciones de CSP en consola con todos los flags prendidos en preview'] },
  { id: 'WEB-041', fase: 4, titulo: 'Vercel con Terraform: proyecto y variables por ambiente', agente: 'dev-frontend', dep: ['WEB-001'], est: 'S',
    desc: '`infra/terraform` (provider `vercel/vercel`): importar el proyecto existente y gestionar `VITE_*` por ambiente. Los flags de producción quedan versionados.',
    ok: ['`terraform plan` sin cambios tras el import', 'Cambiar un flag = PR a `prod.tfvars` + apply'] },
  { id: 'WEB-042', fase: 4, titulo: 'Code splitting y chunk de la API', agente: 'dev-frontend', dep: ['WEB-021'], est: 'S', parcial: true,
    desc: 'El build avisa de chunks > 500 kB (`ImportarCaballosModal` con exceljs: 948 kB). `import()` dinámico para exceljs y las páginas pesadas; `manualChunks` revisado (el chunk `vendor-supabase` se achica al final).',
    ok: ['Ningún chunk inicial > 500 kB', 'Lighthouse performance no empeora'] },

  { id: 'WEB-050', fase: 5, titulo: 'Cutover del front: borrar el camino Supabase dominio por dominio', agente: 'migrador-services', dep: ['WEB-020', 'WEB-021', 'WEB-022', 'WEB-023', 'WEB-024', 'WEB-025', 'WEB-026', 'WEB-027', 'WEB-028', 'WEB-030', 'WEB-031', 'WEB-032'], est: 'M',
    desc: 'Por cada dominio con ≥ 2 semanas estable en producción por la API: borrar el bloque Supabase del service, el flag del dominio y los tests del camino viejo. Al final `usaApi` desaparece y `supabase.ts` solo se usa en `useAuth`. **Precondición de API-101** (movimiento de datos): todos los dominios por la API.',
    ok: ['`grep -r "\\.from(\\|\\.rpc(\\|functions.invoke\\|storage.from" src/` devuelve 0 resultados fuera de `useAuth.ts`', '`VITE_API_DOMINIOS` eliminada del código y de Vercel', 'Bundle sin `vendor-supabase` salvo auth'] },
  { id: 'WEB-051', fase: 5, titulo: 'Smoke e2e con Playwright contra staging', agente: 'qa-frontend', dep: ['WEB-030'], est: 'M', parcial: true,
    desc: 'Login, listado de caballos, ficha, alta de consulta, calendario de cría, logout; por rol (admin, vet). Corre en CI contra el preview con la API de staging y antes/después del cutover de datos (API-101).',
    ok: ['Verde en CI', 'Es el smoke test del runbook de cutover'] },

  { id: 'WEB-060', fase: 6, titulo: 'Código de soporte en los errores (X-Request-ID de la respuesta)', agente: 'dev-frontend', dep: ['WEB-004', 'API-121'], est: 'S', done: true,
    desc: '`src/lib/api.ts` lee el `X-Request-ID` de la respuesta (lo genera el servidor: ADR-015 punto 3, el que mande el cliente no es clave de traza) y lo adjunta a `ApiError`; si la respuesta no llegó (error de red), no hay código. `mostrarErrorApi` muestra "Código de soporte: xxxxxxxx" (8 primeros caracteres) con botón para copiar el id completo. Un usuario que reporta un error le da al superadmin la clave de `/superadmin/trazas/{id}`. El camino Supabase no puede llevarlo: se documenta.',
    ok: ['El código mostrado es el header de la respuesta, no uno generado en el cliente (test)', 'Los toasts de error de la API muestran el código y se puede copiar', 'Sin cambios para errores del camino Supabase'] },
  { id: 'WEB-061', fase: 6, titulo: 'Pestaña Métricas del superadmin', agente: 'dev-frontend', dep: ['WEB-027', 'WEB-042', 'API-128'], est: 'L', done: true,
    desc: '`pages/superadmin/MetricasTab.tsx`: KPIs de uso, negocio y operación (§5.2 de la spec) con selector de rango, granularidad día/semana/mes y filtro por sociedad. Cada número muestra la definición del catálogo (`GET /superadmin/metricas/catalogo`) en un tooltip, `calculado_at`, y un aviso cuando `completo=false`, cuando el rango mezcla versiones o cuando la cobertura de auditoría es < 100%. Series en el tiempo con una librería de gráficos liviana cargada en un chunk aparte (justificarla en el PR; hoy no hay ninguna). Bloque "Avance de la migración" con `escrituras_por_origen`. Filtros en la URL.',
    ok: ['Ningún KPI sin definición visible', 'Estados de carga, vacío, error e incompleto probados', 'El chunk de gráficos no entra en el bundle inicial', 'Un link con filtros abre la misma vista'] },
  { id: 'WEB-062', fase: 6, titulo: 'Pestaña Auditoría y vista de traza', agente: 'dev-frontend', dep: ['WEB-027', 'WEB-060', 'API-127'], est: 'L', done: true,
    desc: '`pages/superadmin/AuditoriaTab.tsx`: tabla con los filtros de `GET /superadmin/auditoria` (en la URL) y paginación keyset ("cargar más", no números de página). Detalle en panel lateral con diff campo a campo antes/después; pide el motivo antes de pedir el detalle salvo para las tablas sin motivo que informa la API; en tablas clínicas muestra que el campo cambió (huella), no el texto. Línea de tiempo de un registro. Vista `/superadmin/trazas/:requestId` con todo lo que dejó un request, accesible pegando el código de soporte. Export CSV con confirmación (y motivo si incluye datos). La pestaña **Actividad** enlaza a la auditoría filtrada por usuario.',
    ok: ['El listado nunca pide `datos_*`', 'Sin motivo no se hace el request del detalle sensible', 'Pegar un código de soporte completo abre su traza', 'Tests de componentes del diff (alta, cambio, baja)'] },
  { id: 'WEB-063', fase: 6, titulo: 'Pestaña Seguridad y salud', agente: 'dev-frontend', dep: ['WEB-027', 'API-124', 'API-128'], est: 'M', done: true,
    desc: '`pages/superadmin/SeguridadTab.tsx`: eventos de seguridad filtrables por tipo, severidad, usuario y sociedad, con los umbrales de §4 resaltados; estado de jobs (última corrida, duración, error), último sello y resultado de la verificación con botón "Verificar rango", 5xx y p95 de la última hora desde `/superadmin/salud`. Los eventos `crítica` se muestran como banner en todo el panel superadmin.',
    ok: ['Un `auditoria_alterada` en los datos de prueba muestra el banner en todas las pestañas', 'Cada evento enlaza a su traza por `request_id`', 'Estados de carga, vacío y error probados'] },
]

const EST = { S: 'S (½ día)', M: 'M (1–2 días)', L: 'L (3–5 días)', XL: 'XL (> 1 semana, partir en sub-PRs)' }
const root = join(import.meta.dirname, '..')
const ticketsDir = join(root, 'docs', 'tickets')
mkdirSync(ticketsDir, { recursive: true })
for (const f of readdirSync(ticketsDir)) if (f.startsWith('WEB-')) unlinkSync(join(ticketsDir, f))

const slug = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50).replace(/-$/, '')

const rows: Record<number, string[]> = {}
for (const t of TICKETS) {
  const fname = `${t.id}-${slug(t.titulo)}.md`
  const estado = t.done ? '✅ Hecho' : t.parcial ? '🟡 Parcial' : '⬜ Pendiente'
  const deps = t.dep.map((d) => `\`${d}\``).join(', ') || '—'
  const body = `# ${t.id} — ${t.titulo}

| | |
|---|---|
| **Fase** | ${t.fase} · ${FASES[t.fase][0]} |
| **Agente sugerido** | \`${t.agente}\` |
| **Depende de** | ${deps} |
| **Estimación** | ${EST[t.est]} |
| **Estado** | ${estado} |

## Qué hay que hacer

${t.desc}

## Terminado cuando

${t.ok.map((c) => `- [${t.done ? 'x' : ' '}] ${c}`).join('\n')}

## Notas para quien lo implemente

- Leer \`CLAUDE.md\` antes de empezar. Las dependencias \`API-*\` viven en el repo \`harasmanager-api\`:
  si el endpoint no está en \`src/types/api.generated.ts\` después de \`make gen-api\`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en \`docs/PLAN-MIGRACION.md\`. Comando: \`/ticket ${t.id}\`.
`
  writeFileSync(join(ticketsDir, fname), body)
  const icon = t.done ? '✅' : t.parcial ? '🟡' : '⬜'
  ;(rows[t.fase] ??= []).push(`| ${icon} | [${t.id}](tickets/${fname}) | ${t.titulo} | \`${t.agente}\` | ${t.dep.join(', ') || '—'} | ${t.est} |`)
}

const hechos = TICKETS.filter((t) => t.done).length
let plan = `# Plan de migración del front — fases y tickets

> Generado por \`scripts/gen-tickets.ts\` (\`node scripts/gen-tickets.ts\`). Para marcar un ticket
> como hecho, poner \`done: true\` en la lista y regenerar.

**Progreso:** ${hechos}/${TICKETS.length} tickets. Las dependencias \`API-*\` viven en el repo \`harasmanager-api\`
(\`docs/PLAN-MIGRACION.md\` de ese repo tiene el plan completo del backend y los ADRs).

## Principios

- **Un service por ticket, doble camino por flag** (\`usaApi(dominio)\`). Los componentes no cambian.
- **El camino Supabase se borra solo en WEB-050**, dominio por dominio, tras ≥ 2 semanas estable por API.
- **Lógica de negocio que aparezca en components/stores se mueve al backend**, no se reescribe en TS.
- **Preview de Vercel** corre con \`VITE_API_DOMINIOS=*\` contra la API de staging: lo que se mergea ya se probó por los dos caminos.
- **Orden de dominios** = orden del repo api (catálogos → caballos → campos → cría → historial → sanidad → torneos → admin → vet/pagos).

## Secuencia con el backend

\`\`\`
API-040 ──▶ WEB-010 (slice)
API-05x ──▶ WEB-02x (un dominio a la vez; el flag se prende en prod ~1 semana después de cada merge)
API-070 ──▶ WEB-031      API-085 ──▶ WEB-032      API-012/032 ──▶ WEB-030
WEB-050 (todo por API) ──▶ API-101 (movimiento de datos) ──▶ WEB-051 como smoke test
API-121 ──▶ WEB-060      API-128 ──▶ WEB-061      API-127 ──▶ WEB-062      API-124/128 ──▶ WEB-063
\`\`\`

`
for (const [fase, [nombre, desc]] of Object.entries(FASES)) {
  plan += `## Fase ${fase} — ${nombre}\n\n${desc}\n\n| | Ticket | Título | Agente | Depende de | Est. |\n|---|---|---|---|---|---|\n${(rows[Number(fase)] ?? []).join('\n')}\n\n`
}
plan += `## Inventario de services a migrar

| Service | Líneas | RPCs | Storage/Functions | Ticket |
|---|---|---|---|---|
| crianzaService | 1002 | 15 | — | WEB-010, WEB-023 |
| caballoService | 617 | 8 | — | WEB-021 |
| historialService | 424 | 3 | storage | WEB-024, WEB-031 |
| superAdminService | 403 | 2 | 3 functions | WEB-027 |
| sanidadService | 391 | 5 | — | WEB-025 |
| torneoService | 262 | 1 | — | WEB-026 |
| adminService | 194 | 1 | — | WEB-027 |
| suscripcionVetService | 129 | 0 | 2 functions | WEB-032 |
| tagService | 125 | 0 | — | WEB-022 |
| vetLimiteService | 113 | 6 | — | WEB-021 |
| campoService | 113 | 0 | — | WEB-022 |
| moduloService | 111 | 4 | — | WEB-027 |
| fichaHistoricaService | 83 | 0 | storage | WEB-031 |
| leadsService | 77 | 0 | — | WEB-028 |
| catalogoService | 68 | 0 | — | WEB-020 |
| transferEmpresaService | 62 | 2 | — | WEB-027 |
| notificacionService | 51 | 0 | — | WEB-028 |
| terminosService | 51 | 0 | — | WEB-028 |
| fotoService | 48 | 0 | storage | WEB-031 |
| empresaService | 29 | 1 | — | WEB-022 |
| perfilService | 27 | 0 | — | WEB-027 |
| marcaService | 21 | 0 | — | WEB-022 |
| **Total** | **~4.400** | **48** | 2 buckets, 5 functions | |
`
writeFileSync(join(root, 'docs', 'PLAN-MIGRACION.md'), plan)
console.log(`${TICKETS.length} tickets, ${hechos} hechos → docs/PLAN-MIGRACION.md`)
