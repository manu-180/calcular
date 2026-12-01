# Suscripción a la planilla de convenio (1/12/2026)

«Tu planilla siempre al día»: Comercio, UOCRA, Camioneros y Casas Particulares, cobrada con preapproval
de MercadoPago. Cada vez que el motor de datos vivos carga una escala nueva, el suscriptor recibe la
planilla actualizada por mail.

## Precio

| Planilla | Mensual | Anual |
|---|---:|---:|
| Comercio, UOCRA, Camioneros | $2.900 | $24.900 |
| Casas Particulares | $1.900 | $15.900 |

De dónde sale (`founder-consumer` + `founder-pricing`, 20 compradores simulados, seed 617287):

- Perfil armado con las ventas reales: 26 planillas de convenio vendidas (`ca_compras`, al 1/12):
  Casas 7, UOCRA 6, Camioneros 6, Comercio 4, ninguna compra repetida. Quien compra es el que paga
  sueldos (contratista, transportista, comercio chico, familia con empleada), no el empleado
  (`docs/medicion/analisis-planillas-2026-11-03.md`).
- Pitch probado a $4.900/mes o $39.900/año: 2 de 20 compran. Rango aceptable (Van Westendorp)
  $1.510 a $6.994, punto de indiferencia $3.031, medianas «barato» $2.900 y «caro» $6.000.
- Objeciones, en orden: «pago los meses que no hay paritaria» (casi todos), «no quiero otro débito»,
  «mi contador ya lo hace», «Casas Particulares tendría que ser más barata». Varios pidieron un
  anual por debajo de $20.000-25.000.
- Por eso: mensual en el punto de indiferencia, anual que sale como 8,6 meses (contesta «pago
  meses sin paritaria») y Casas un tercio más abajo, como su planilla suelta.

Es un panel simulado: sirve para elegir qué probar, no predice ventas. Se mide con las altas reales
en el tablero de ingresos (fuente `suscripcion-planilla`) y se revisa el 2027-03-01: si hay vistas
de la oferta y cero altas, se prueba bajar el mensual o un primer mes gratis.

## Cómo funciona

- Alta: `POST /api/suscripcion/alta` (mail obligatorio, MP lo exige) → fila en `ca_suscripciones` →
  `POST /preapproval` con `status: pending` → `init_point`. El checkout de MP acepta tarjeta sin
  cuenta (verificado en vivo el 1/12).
- MP es la fuente de verdad. `reconciliar()` (`src/lib/suscripcion/servidor.ts`) lee la preapproval y
  sus facturas (`/authorized_payments/search`) y deja todo al día: cobros a `revenue_events`
  (`project_slug='calcular-ar'`, `source='suscripcion-planilla'`, `[mp:<pago>] [sub:<preapproval>]`
  en `note`), mail de bienvenida, aviso de cobro rechazado, bajas. La llaman la vuelta del checkout
  (`/suscripcion/lista`), el webhook y el cron `/api/cron/suscripciones` (12:10 y 23:10 UTC). La doc
  de MP dice que los avisos de suscripciones no se configuran desde el panel: el cron hace que no
  dependa de ellos.
- Escala nueva: la huella de cada convenio sale de sus escalas en `src/data` (`version.ts`). El cron de
  las 23:10 UTC corre después del deploy de datos-vivos; a cada suscriptor activo cuya
  `huella_enviada` no es la de hoy le manda la planilla y guarda la huella nueva.
- Descarga: `/api/suscripcion/descargar?s&t` sirve el archivo del deploy de hoy mientras la
  suscripción está activa, en reintento de cobro o dada de baja con el período pagado corriendo.
- Baja: enlace en el pie de cada mail → `/suscripcion/baja` → un toque, 6 s para deshacer, recién
  ahí `PUT /preapproval {status: cancelled}`. Nunca por GET: los lectores de correo abren enlaces.
- Cobro rechazado: MP reintenta solo; avisamos una vez por factura con el botón a
  `/api/suscripcion/tarjeta` (vuelve al checkout de esa suscripción).
- Embudo: `vista_oferta` y `cta_compra` con `producto='suscripcion-planilla'`, `checkout` al mandar el
  formulario. Ningún precio de suscripción puede ser igual a uno suelto (`check_suscripcion.ts`).
