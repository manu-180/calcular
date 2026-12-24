# Aviso de escala nueva a quien compró la planilla

**Estado: escrito, probado y apagado.** Se enciende con `AVISO_COMPRADORES=1` en Vercel (producción) y un deploy.

## Por qué existe

Seis páginas de venta dicen «te llega la versión nueva por mail, sin costo». Hasta el 24/12/2026 ese mail salía
sólo para los suscriptos: quien pagaba la planilla una vez tenía que acordarse solo de volver al enlace.

## Qué hace

Corre dentro de `/api/cron/suscripciones` (dos veces por día, sin cron nuevo). Por cada escala de Comercio,
UOCRA, Camioneros o casas particulares que entró al sitio en los últimos 10 días (`src/data/novedades.ts`),
le escribe a cada persona que:

- compró esa planilla **antes** del cambio (la última compra decide) y hace menos de 12 meses;
- no pidió la devolución ni está suscripta (el suscripto recibe el suyo);
- no recibió ya ese aviso (`email_sends`, tipo `escala-comprador`, campaña = id de la novedad).

El envío se anota antes de mandar. Si la anotación falla no sale ningún mail: sin ella se repetiría en cada corrida.

## Antes de encenderlo

`GET /api/cron/suscripciones?simular=compradores` (con el secreto del cron) devuelve a cuántos se les
escribiría por planilla, sin mandar nada. Si contesta error en `email_sends`, la tabla no acepta el tipo nuevo y
hay que ampliar su restricción primero.

Gate: `scripts/check_aviso_compradores.ts`.
