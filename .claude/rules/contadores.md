---
paths:
  - "src/lib/contadores/**"
  - "src/lib/mp-preapproval.ts"
  - "src/app/(ar)/contadores/**"
  - "src/app/api/v1/**"
  - "src/app/api/contadores/**"
  - "src/app/api/cron/contadores/**"
  - "src/app/(embed)/widget/**"
  - "supabase/migrations/*_ca_contadores*.sql"
---

# Plan Contadores y API de escalas

Historia y números: `docs/decisiones/contadores.md`. Gate: `npx tsx scripts/check_contadores.ts`.

- Precios y topes sólo en `src/lib/contadores/planes.ts`; el contrato (`openapi.ts`) los lee de ahí.
- Una ruta nueva en `src/app/api/v1` se documenta en `openapi.ts` o el check falla.
- El estado de una suscripción cambia sólo en `sincronizarSuscripcion`, releyendo MP con el token. Nunca con el
  cuerpo de una notificación (la firma de `subscription_*` no está confirmada).
- Cobros: `revenue_events` con `project_slug='calcular-ar'`, `source='licencia-contadores'` y `[sub:<id>]` en
  note (lo lee `ca_panel_ingresos` para el MRR).
- Las tablas `ca_estudios*` y `ca_api_*` no tienen grants para anon/authenticated: todo pasa por el servidor con
  la service role después de `usuarioActual()`. Así el hash de las claves nunca llega a un cliente.
- La API falla cerrada (503) si `ca_api_consumir` no responde: abrirla regala el producto.
- `/widget/*` es lo único embebible del lado AR (`next.config.ts`): sin cookies, sin ofertas, link de marca.
