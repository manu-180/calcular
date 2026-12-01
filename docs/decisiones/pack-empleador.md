# Pack del empleador: order bump en el checkout y oferta post-compra (2026-12-01)

Pedido: subir el ticket promedio de cada compra. Las ventas son ~5 por mes y 22 de las 28 son planillas
de convenio (casas particulares 7, UOCRA 7, Camioneros 6, Comercio 2): quien compra es un empleador.

## Qué se hizo

- **Casilla junto al botón de compra** (`src/components/compra/CasillaPack.tsx`) en las cuatro planillas
  de convenio: «Sumá el pack del empleador +$4.900» ($3.900 en casas particulares). Arranca desmarcada y
  nunca es un paso aparte: el 3/11 se sacó el diálogo previo a MercadoPago porque perdía a la mitad
  (`compra-directa.md`). Con la casilla marcada el precio grande y el botón muestran el total.
  Funciona sin JS (`name="pack"` y estilos por `:checked`) en `/planillas/comprar`.
- **Una sola preferencia de MP con dos ítems.** `metadata.precio` sigue siendo el de la planilla y
  `metadata.pack` el del pack; `pagoAprobado` acepta la suma. El pack se baja de
  `/api/pack-empleador/download` con el mismo gate (pago re-consultado, monto exacto).
- **El webhook asienta dos filas**: la planilla como siempre (`planillas-ar`/`mercadopago`, por su
  precio) y el pack como `calcular-ar`/`bump-checkout` con su propia marca `[mp-pack:<id>]`, que no
  choca con el índice único de `[mp:<id>]`. La nota del pack nunca lleva `[mp:<id>]`. El mail de
  entrega trae los dos botones.
- **Oferta post-compra**: en `/planillas/gracias` (y desde el mail, que linkea ahí) otra planilla con
  40 % menos durante 48 h desde el pago. Un toque es un POST al checkout con `oferta=<id del pago>`;
  el servidor re-consulta ese pago (aprobado, < 48 h, otra planilla) antes de rebajar. Se asienta como
  `calcular-ar`/`bump-checkout` con «oferta post-compra» en la nota.
- **El archivo** (`scripts/gen_pack_empleador.ts`, en el prebuild): un libro por convenio con «Datos»
  (empleador y empleado una vez), «Recibo» (art. 140 LCT, original y duplicado, neto en letras),
  «Aguinaldo» y «Liquidación final» (LCT; Ley 26.844 en casas; Ley 22.250 en UOCRA, sin preaviso ni
  indemnización y con la referencia del Fondo de Cese). `scripts/check_pack_empleador.ts` lo abre con
  HyperFormula y lo compara contra los motores del sitio (calcularComercio, calcularUocra,
  calcularCamioneros, calcularCasasParticulares, calcularAguinaldo(Comercio), calcularIndemnizacion y
  calcularDespidoCasas).

## Por qué así

- Comercio y Camioneros ya traían una hoja de recibo y otra de SAC: el valor nuevo del pack es la
  liquidación final y el recibo formal para firmar; el aguinaldo con fecha de egreso es proporcional.
- Desmarcada por defecto: una casilla premarcada cobra lo que la persona no eligió y se devuelve en
  los 7 días; además la Ley 24.240 no tolera cargos que el consumidor no aceptó.
- `evaluar_xlsx.ts` convertía las fechas a milisegundos: ahora las devuelve como serial de Excel
  (el resto de los checks de planillas siguen verdes con el cambio).

## Panel antes de lanzar (founder-consumer + founder-offer, semilla 1201)

Mismo perfil (empleadores chicos de los cuatro convenios, armado con las 28 ventas reales) y misma
semilla, 20 compradores simulados por variante: sin casilla compran 6/20; con casilla compran 10/20 y
2 la marcan. La casilla no espanta al que ya decidió. La marcan los que temen hacer mal un despido; varios
que compraban «por el aguinaldo de diciembre» no la marcaban porque el título no lo decía, así que el
título quedó «Sumá aguinaldo, liquidación final y recibo para firmar». Precio sin cambios: costo marginal
cero y nadie lo leyó como caro. Es un panel simulado: sirve para objeciones y copy, no predice la tasa.

## La oferta no se encadena ni se adivina

El POST lleva `firma` (HMAC del id del pago con un secreto del servidor): los ids de MP son casi
correlativos y sin firma alcanzaba con probar ids recientes. Una compra hecha con la oferta no abre otra
(`venceOferta` devuelve null si el pago trae `metadata.oferta`), y el pago original tiene que estar
aprobado por su monto exacto. Varias planillas distintas con descuento dentro de las 48 h sí valen: es
justo la venta adicional que se busca.

## Cómo se mide

Volumen: ~128 personas por mes tocan un botón de compra y ~5 compran. Un A/B 50/50 tardaría meses en
dar señal (`~/.claude/rules/decisiones-de-negocio.md`), así que se aplica a las cuatro planillas y se
mide antes/después:

- vio → `vista_oferta` con producto `bump-checkout` (la casilla y el bloque de oferta llevan
  `data-oferta="bump-checkout"`); tocó → `cta_compra` · `bump-checkout` (al marcar la casilla o tocar
  «Sumarla»); pagó → `revenue_events` con `source='bump-checkout'`.
- Ticket promedio por venta de planilla de convenio: 30 días antes del 1/12 contra 30 días después.
- Se evalúa el 2027-01-05. Si la tasa checkout → pago de las planillas de convenio cae más de 10
  puntos sin que suba el ticket, la casilla distrae: se saca.

## Piezas

`src/lib/pack-catalogo.ts` (precios y archivos, cliente) · `src/lib/pack.ts` (gate, oferta) ·
`src/components/compra/{CasillaPack.tsx,pack-elegido.ts}` · `src/app/api/mp/checkout/route.ts` ·
`src/app/api/mp/webhook/route.ts` + `src/lib/mp-webhook.ts` (`registrarPack`) ·
`src/app/api/pack-empleador/download/route.ts` · `src/app/(ar)/planillas/gracias/page.tsx` ·
`src/lib/email.ts` (`planillaEntregaHtml`).
