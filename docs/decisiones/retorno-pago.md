# Aviso al que vuelve de MercadoPago sin pagar (2026-12-02)

Pedido de Manuel, mirando el panel del 1/12 (17 quisieron comprar, 9 fueron a pagar, 0 compraron):
«analizalo en profundidad, ver por qué no compraron y hacer que algo mejore ahí».

## Qué se encontró

- **El día en sí no dice nada.** De los 9 «fueron a pagar», 5 eran pruebas internas (sin visitante ni
  página, entre las 16:44 y las 18:12, con los precios del bump y de la oferta que se estaban probando).
  Reales fueron 4, y 0 de 4 con una tasa histórica del 25 % pasa uno de cada tres días.
- **Noviembre fue el mejor mes**: 11 ventas contra ~5 por mes antes de la compra directa (3/11). La
  decisión de `compra-directa.md` se sostiene: la tasa checkout → pago quedó en 24 % con el doble de ventas.
- **Las últimas dos semanas sí aflojaron**: del 16/11 al 1/12, 3 pagos de 30 checkouts reales.
- **MercadoPago no registró ni un pago rechazado** en 45 días (uno solo, el 9/11, que pagó al segundo
  intento). Nadie falla al pagar: llegan a «Elegí cómo pagar» y se van sin intentar.
- **15 de los 27 que abandonaron volvieron al sitio a los minutos**, varios a mirar la landing: tocaron
  «Comprar» desde la calculadora y recién después quisieron saber qué compraban.
- **Celular: 1 pago de 15 checkouts. Escritorio: 10 de 30.**
- **La fuga más grande está un paso antes**: 85 personas en 30 días tocaron «Ver mi informe / Ver la
  planilla» debajo del resultado (`calculadora-resultado`), llegaron a la landing, estuvieron ~15 s con
  25 % de scroll y cero interacciones, y 6 siguieron a pagar. El botón promete «ver mi liquidación» y la
  landing abre con el precio y un ejemplo. Queda como siguiente obra.

## Qué se hizo

`comprar()` deja la marca `ca_pago_pendiente` en localStorage. Si la persona vuelve al sitio sin pasar
por `/planillas/gracias`, `RetomarCompra` (layout de calcular.ar) muestra un aviso abajo: qué quedó sin
pagar, con qué se puede pagar, la devolución de 7 días y «Terminar la compra». «No voy a comprar» abre
seis motivos de un toque; tres de ellos contestan con algo útil (qué trae → landing, confianza → quién
cobra, después → llevarse el link). La marca vence a las 72 h y se borra al pagar o al cerrar el aviso.

Hasta hoy el porqué del abandono se deducía; desde ahora lo dice el comprador.

## Cómo se mide

Evento `retorno_pago` con `props.paso` (`visto`, `retomar`, `motivo`, `cerrar`) y `props.motivo`.

```sql
select props->>'paso' paso, props->>'motivo' motivo, count(distinct vid)
from ca_eventos where tipo = 'retorno_pago' group by 1, 2 order by 3 desc;
```

Se evalúa el 2026-12-16: pagos sobre `retomar`, y el reparto de motivos decide lo que sigue (si gana
«qué trae», el botón de la calculadora deja de ir derecho a MercadoPago; si gana «precio», va al panel
`founder-pricing` antes de tocar nada).

calcularya.com no lo lleva: sus cobros van por PayPal con otro flujo (`ventas-intl`) y no tiene ventas
todavía contra las que medir.

## Pruebas de checkout por script

Un POST o GET a `/api/mp/checkout` sin user-agent de bot crea una fila en `ca_checkouts` y cuenta como
«fue a pagar» en el panel. Para probar el viaje a MercadoPago sin ensuciar el embudo:
`curl -A "Googlebot/2.1" "https://calcular.ar/api/mp/checkout?p=<slug>"` (no registra).
