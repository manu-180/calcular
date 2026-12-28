# «¿Cuántas horas de trabajo te cuesta?» en calcular.ar (2026-10-25)

Enganche principal del inicio desde el 25/10/2026: reemplaza a «¿Hasta qué día del año trabajás para el
Estado?», que no se entendía sin explicación. Página: `/cuantas-horas-de-trabajo` (el mismo slug que el
índice en español de calcularya).

## Cuenta

Valor hora = sueldo mensual en mano ÷ (días por semana × horas por día × 4,33). Con sueldo bruto, primero
se restan aportes (17 % con tope SIPA) y una Ganancias estimada sin cargas de familia (`lib/ganancias`).
Sin sueldo, la página usa la hora del SMVM (`lib/horas/ar.ts`), que es bruta, y lo dice.

## Precios: qué entra y de dónde

| Ítem | Fuente | Vence |
|---|---|---|
| Asado, pan, leche, huevos, dulce de leche, cerveza, café | INDEC, precios promedio GBA (API de series de datos.gob.ar, serie `105.1_I2*`, una por pedido) | fin del mes del dato + 3 |
| Nafta súper y tanque de 50 litros | Secretaría de Energía, CSV de precios vigentes (Res. 314/2016): mediana de las estaciones de la Ciudad que informaron en los últimos 30 días, mínimo 8 (si no llegan, 60 días) | lectura + 45 días |
| Canasta básica total | INDEC (`data/canasta-basica.ts`, ya en el sitio) | fin del mes del dato + 3 |
| Spotify Premium | precio oficial (`lib/horas/precios.json`) | lectura + 120 días |

Los relee datos-vivos todos los días hasta que sale el dato nuevo (paso `cotidianos`, desde el 25/12/2026: la
nafta falló el 1/12 porque Energía cambió la dirección del archivo, nadie reintentó y venció el 16/12). También
los lee la ronda mensual (`scripts/cron/mensual.ts` y `.github/workflows/mensual.yml`):
`scripts/horas/actualizar_cotidianos_ar.ts` escribe `lib/horas/cotidianos-ar.json` y
`scripts/check_horas_ar.ts` frena la publicación si algo está vencido, sin fuente o fuera de banda.

## Descartados

- **Yerba**: está en el catálogo, pero la serie de la API (`105.1_I2YM_2016_M_19`) devuelve solo 11 puntos
  hasta 2017-02 (25/10/2026). El script rechaza un período vencido, así que el ítem aparece solo cuando la
  API se arregle. El XLS del INDEC sí la trae, pero leer XLS (BIFF) pide una dependencia nueva.
- **iPhone**: Apple no vende en la Argentina. Un «precio importado» (dólar oficial + impuestos) sería una
  cuenta nuestra con un régimen que cambió varias veces: no es un precio oficial. En cambio, la página
  muestra cuánto costaría un iPhone 17 afuera con las mismas veces el salario mínimo de cada país, con el
  índice internacional de calcularya (precios de la tienda oficial de Apple).
- **Alquiler**: no hay precio oficial.
- **Subte y colectivo**: la tarifa cambia todos los meses y no hay un dato abierto que se pueda leer solo;
  cargarla a mano rompe la regla de 100 % automático.

## Link compartido y privacidad

`/cuantas-horas-de-trabajo/<ítem>.<minutos>` (noindex, canonical a la página). Lleva solo el ítem y un
valor de `ESCALA_COMPARTIDA` (`lib/horas-ar/formato.ts`), nunca los minutos exactos ni el sueldo: con el
precio público, los minutos exactos dejaban deducir el valor hora con ±0,5 %. La escala es casi geométrica
(5, 10, 15, 20, 25, 30, 40, 50 min; 1 h, 1 h 15, 1 h 30, 2, 2 h 30, 3, 4, 5, 6, 8, 10, 12, 15, 20 h…) y
cada valor cubre un rango de valor hora de ±10 % o más, igual que las franjas de «Tu sueldo en el mundo».
`check_horas_ar` lo prueba con el redondeo a minutos enteros (el más angosto, 25 min, da justo 1,1 / 0,9).
La pantalla propia muestra los minutos exactos; el link, la tarjeta y el texto dicen «cerca de» y el valor
de la escala. Un valor fuera de la escala va con 308 al que le toca; uno inválido es 404. La tarjeta OG
(`og?c=…&formato=historia|cuadrado`) lee solo `c` y `formato`, y da 404 con un valor fuera de la escala.

## Puente desde /sueldo-neto

Una sola línea (mismo A/B «con/sin»): ahora lleva a horas y deja el sueldo en sessionStorage
(`ca-horas-sueldo`) y el bruto para el mundo. El mundo queda a un toque desde la página de horas.

## 2026-10-26: más cosas, sin grilla, afuera por ítem y compartir con puntos

- **Ítems nuevos** (series IPC-GBA del INDEC, unidades del cuadro `sh_ipc_precios_promedio.xls`):
  gaseosa cola 1,5 l, vino común 1 l, hamburguesas congeladas x4, queso cremoso kg, pañales x10. Pollo
  entero quedó afuera: la serie de la API viene en null desde 2026-08. **Helado** se pidió y no entra: el
  INDEC no lo mide y ninguna cadena publica una lista legible; un precio de marca a mano rompe el 100 %
  automático. Fotos: Meshy nano-banana-2, mismo prompt de estilo que las doce primeras.
- **Sin grilla de tarjetas ni bloque «Compartila»**: se elige con las flechas del panel y se comparte desde
  ahí. Manuel: «con que se pueda compartir desde el primero ya se entiende».
- **«¿Y <ítem> afuera?»** sigue al ítem elegido. Spotify sale del precio oficial de cada tienda (índice
  internacional); el resto es estimado: el precio de acá se lleva a cada país con la PPA del Banco Mundial
  y se divide por el mínimo de ese país (`minimoPpa` = mínimo por hora ÷ PPA). Con sueldo propio, los
  minutos escalan igual que los de acá («ganar lo mismo que vos frente al mínimo de cada país»). La nota
  debajo dice cuál de los dos es. iPhone dejó de tener sección propia: no está en el carrusel porque Apple
  no vende acá.
- **Puntos** (`motor/compartir/puntos.ts`, `CompartirConPuntos.tsx`): en localStorage, sin cuenta ni
  servidor; cada red suma una vez por tarjeta. El toque primero llena la barra y a los 600 ms abre la red:
  más demora pierde la activación del gesto en iOS Safari (share y popups).

## 2026-12-01: precios del INDEC desde la planilla, no desde la API de series

El 30/11 vencieron los precios de agosto y los 12 ítems del INDEC salieron de la página: el refresco del 1/11
no los había renovado y la API de series de datos.gob.ar ya devolvía estas series con las fechas corridas
(el precio de septiembre 2026 venía fechado 2020-07, así que el script lo rechazaba por viejo). El script ahora
lee la planilla oficial `sh_ipc_precios_promedio.xls` (hoja GBA), una fila por ítem (`variedad` en
`catalogo.ts`), y arma el período de cada columna con el año y el mes de las cabeceras. Los 12 montos de
agosto coinciden uno a uno con los de la API, así que la fila elegida es la misma serie. Con eso vuelve
también la yerba, que la API nunca había traído.
