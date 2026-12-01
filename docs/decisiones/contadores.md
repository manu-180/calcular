# Plan Contadores y API de escalas (2026-12-01)

## Precios: Inicial $14.900 · Estudio $29.900 · Pro $59.900 por mes. API gratis 300 consultas/mes.

- Panel simulado (`founder-consumer`, 20 compradores, seed 1201, perfil contador/estudio/liquidador/dev):
  6 de 20 compran. El contador independiente con 3-10 clientes compra 11 %; estudios chicos 43 %,
  medianos y devs 50 % (muestras chicas). Rango aceptable Van Westendorp: $8.000 a $25.200, punto de
  menor resistencia ~$15.000. El rango lo tira abajo el contador independiente, que casi no compra.
- Por eso: el plan de entrada en $14.900 (el OPP, y lo mismo que una planilla suelta: "con dos
  convenios el plan se paga solo"); los planes que compran los estudios arriba del rango, porque su
  objeción no fue el precio sino la confianza y la integración.
- Referencia de mercado: Xubio con sueldos hasta 30 legajos ~$268.300/mes + IVA según una comparativa
  de un competidor (SpomBridge, 2026); no es el mismo producto (ERP completo), sirve de techo.
- Objeciones top del panel: precio en el independiente; "no conozco calcular.ar, si me equivoco firmo
  yo"; "las escalas son públicas". Respuesta en la página: fuente oficial y fecha visibles en cada
  número, tabla de lo cargado hoy, y la API gratis para probar sin hablar con nadie.
- Lo que el panel pidió y falta: factura A/C automática (tarjeta `calcular:facturacion:arca-automatica`).
- El panel es simulado: decide qué probar, no predice ventas. Medir con el embudo real
  (`vista_oferta` / `cta_compra` con producto `licencia-contadores`, cobros en `revenue_events`).

## Cobro recurrente

- MercadoPago preapproval sin plan, `status: pending`, init_point. Doc leída el 1/12/2026: los webhooks
  de suscripción no se configuran en «Tus integraciones» y la firma no está confirmada para
  `subscription_*`. Nada se decide con el cuerpo de una notificación: todo pasa por
  `sincronizarSuscripcion`, que relee MP con el token. Lo disparan la vuelta de MP (`?preapproval_id`),
  `/api/contadores/mp` y el cron diario `/api/cron/contadores` (la garantía).
- `GET /authorized_payments/search` no acepta `limit` (400 "Invalid value for limit", visto el 1/12).
- Cada cobro aprobado: `revenue_events` con `source='licencia-contadores'`, note `[sub:<preapproval>]
  [mpsub-pago:<id>]`, una sola vez por marca (`asentarUnaVez`).
- Cambio de plan: la nueva suscripción queda en `plan_pedido` hasta que MP la autoriza; ahí se cancela
  la anterior. Cancelar desde el panel espera al toast de Deshacer (6,5 s) antes de llamar a MP.

## API

- Clave `ca_live_` + 32 bytes; en la base sólo el sha256 y un prefijo. Validación y conteo en una sola
  función atómica (`ca_api_consumir`). Falla cerrada (503) si la base no responde; la ráfaga (120/min)
  usa `ca_limite`, que falla abierta.
- `/contadores/panel` va con Referrer-Policy no-referrer: el navegador manda `Origin: null` en el POST de
  suscripción. Se acepta `null`; la defensa es la cookie SameSite=Lax.
