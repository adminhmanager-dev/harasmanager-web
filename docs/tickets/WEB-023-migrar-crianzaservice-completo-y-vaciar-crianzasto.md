# WEB-023 — Migrar crianzaService completo y vaciar crianzaStore de reglas

| | |
|---|---|
| **Fase** | 2 · Migración por dominio |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-021`, `API-057` |
| **Estimación** | XL (> 1 semana, partir en sub-PRs) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

`crianzaService.ts` (1002 líneas, 15 RPCs). Dominio `cria` (absorbe `cria_transferencia`). **`reglasParaRegistro` y `sincronizarVencidos` salen de `crianzaStore.ts`** en el camino API: el backend devuelve los recordatorios generados y los estados ya recalculados. El store queda como cache de UI. Partir en sub-PRs por sub-dominio (registros, flushings/embriones, ecografías, recordatorios, ranking/parentesco, eliminaciones, configuración del vet).

### Cambios del legado a tener en cuenta (PRs #136–#138)

- **Nueva función `listarInseminaciones(sociedadId?)`** (#137): lectura directa de
  `cria_registro_clinico` (chip `IN`, con padrillo). Sin `sociedadId` devuelve lo del vet. Necesita
  su endpoint en API-057.
- **Nueva pantalla Yeguas preñadas** (`pages/estadisticas/PrenadasPage.tsx`, ruta `/prenadas`, roles
  admin/veterinario/piloto): usa `listarTransferencias`/`listarTransferenciasVet` +
  `listarInseminaciones` (si fallan, la lista sale igual sin progenitores) y
  `caballoService.listar`/`listarDelVeterinario`. El botón "Nació" navega a `/caballos` con
  `state.nuevoCaballo` para abrir el alta con progenitores precargados.
- **Estadísticas por caballo** (#136) ya no llama a `listarFlushingsPorCaballo` /
  `listarEmbrionesPorDonante`: carga `listarFlushings` + `listarTodosEmbriones` (o las `*Vet`)
  y filtra en memoria al elegir un caballo.
- **Descendencia** (#138) muestra por defecto los primeros 30 caballos en una tabla y el buscador
  filtra en vivo; no cambia qué funciones del service usa.
- **Flushing/Ovulados** (#136) muestra solo receptoras ovuladas (filtro en el cliente sobre
  `ovuladosPorDia`). **Registro de cría**: el campo "Fecha de flushing programada" ya no se edita
  y "Días post-OV" solo aparece al editar un registro existente.

## Terminado cuando

- [ ] `crianzaStore.test.ts` adaptado: las reglas se testean en el repo api, acá solo el cache
- [ ] Calendario, panel reproductivo, descendencia, estadísticas y yeguas preñadas sin cambios visibles
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-023`.
