# Liquidador mensual de casas particulares (2026-12-01)

Suscripción para quien emplea personal de casas particulares: carga a su empleada una vez y cada mes recibe
por mail el recibo en PDF, el aguinaldo en junio y diciembre, los días de vacaciones desde octubre, el aviso
de aportes de ARCA y, si la relación termina, la liquidación final.

## Por qué este producto

Las ventas de la planilla de casas particulares son de familias que pagan de su bolsillo, y el trabajo se
repite todos los meses (sueldo, recibo, aportes). Una venta suelta de $9.900 deja de vender en cuanto la
persona tiene la planilla; el liquidador cobra cada mes que el problema vuelve.

## Precio: $2.990 por mes

Panel de 20 compradores simulados (`founder-consumer --quick`, semilla 359120) con el perfil de quien compra
la planilla: familias con empleada por horas (45 %), con jornada completa o cuidadora (35 %) e hijos que
administran la cuidadora de un padre (20 %). Pitch a $4.900 con el primer recibo gratis.

- Compraron 2 de 20 (10 %; es una cota superior, los compradores simulados tienden a decir que sí).
- Van Westendorp: aceptable de $1.518 a $6.524, punto de indiferencia en $2.997.
- Objeciones, en orden: «ARCA ya tiene un generador gratis» (hábito, 9), no confían en el número (7), no
  quieren otra suscripción que se cobra sola.
- Lo que daría vuelta un no: ver de dónde sale cada monto, el aviso de vencimiento de ARCA, cancelar sin
  vueltas, borrar los datos cuando quieran.

Se eligió $2.990: el punto de indiferencia, debajo de una hora de trabajo de la categoría más baja y un
tercio de la planilla suelta. El producto responde a las objeciones: cada línea del recibo dice de qué
anexo sale, la FAQ explica qué hace ARCA y qué no, cancelar y borrar están en el panel con Deshacer.

Qué medir con compradores reales: alta → primer recibo → suscripción por puerta de entrada (`ca_eventos`
con producto `liquidador-casas` y `props.desde`) y cobros en `revenue_events` (`source='liquidador-casas'`).
Si la suscripción desde el primer recibo queda debajo del 5 % con 100 altas, probar un plan anual.

## Cómo funciona

- Motor puro: `src/lib/liquidador/motor.ts`, con `scripts/check_liquidador_casas.ts`. Sale de las mismas
  escalas que la calculadora gratis. Después del último anexo publicado sigue la última escala (no la
  primera, que es lo que hace `escalaDe` con un mes desconocido) y el tope de antigüedad avanza con el
  período.
- Cuenta sin clave: `generateLink('magiclink')` crea el usuario si no existe. El recibo gratis es uno por
  cuenta.
- Cobro: preapproval de MP sin plan, `status: pending`. El cron diario `/api/cron/liquidador` concilia cada
  suscripción (estado y cobros), manda el recibo del mes que terminó y, del 6 en adelante, el recordatorio
  de aportes. El webhook de MP concilia en el momento si llega un aviso `subscription_*`.
- Cada cobro va a `revenue_events` con `project_slug='calcular-ar'`, `source='liquidador-casas'`, la marca
  `[mp:<pago>]` (el índice único de venta por pago impide asentarlo dos veces) y `[sub:<preapproval>]`.

## Lo que queda abierto

- El recibo electrónico de la Ley 27.802 lo emite ARCA: el PDF es la liquidación para firmar y los
  importes para cargar allá.
- Vacaciones: se informan los días, no el importe.
- Las notificaciones de suscripción de MP sólo llegan si la app tiene el tópico activado; sin eso el cron
  asienta igual, con hasta un día de demora.
