# Cierre de año: qué vence y qué pasa solo (15/12/2026)

Se simuló el 2/1/2027 (`CALCULAR_HOY=2027-01-02`) sobre todo check-all.

## Lo que se iba a romper el 1/1

- **La puerta de datos-vivos quedaba roja**: en siete países (mx, co, pe, ec, gt, do, hn) vencen
  valores del año y su planilla no se puede armar. `check_planillas_intl`, `check_ofertas_intl` y
  `check_flujo_ofertas_intl` fallaban, y con ellos dejaba de publicarse el IPC, la TNA y las escalas de
  calcular.ar.
- **Se vendía una planilla «2027» con el archivo 2026**: el título cambia solo de año y
  `leerArchivoIntl` entrega el del año anterior. No hubo ventas afectadas.

## Cómo quedó

- `vendibleHoy` (`src/lib/pagos/ofertas-servidor.ts`): una planilla de calcularya se vende sólo si todas
  sus calculadoras tienen valores vigentes; un informe, si tiene al menos una. Si no, la página dice
  «pronto» con el aviso por mail, la oferta no aparece y el checkout no cobra. Vuelve sola al cargar los datos.
- Los checks avisan en vez de fallar por una planilla que no se vende. Los que prueban con México usan
  el último día con datos (`scripts/hoy_de_prueba.ts`).
- El CI es tolerante con los vencimientos de países cuando el PR no los toca.
- Aguinaldo: los semestres pasan solos de año (`semestresDe`). El calendario de pagos y los valores de
  Ganancias vencen el 31/12 en el semáforo (`scripts/vigia/check-datos-vencen.ts`).

Los valores 2027 los carga el agente de `ediciones.yml` a medida que cada organismo los publica.

## Cuando se termina una escala (25/12/2026)

La escala de casas particulares llega hasta diciembre de 2026 y la de enero sale por resolución, casi
siempre con el mes empezado. Hasta que salga se paga la última, y el sitio lo dice en vez de quedar
clavado en «diciembre»: `vigenciaCasas()` separa el mes que se liquida (`vigenteEn`, `periodo`) del mes
desde el que rige la escala (`desde`), y la planilla deja elegir hasta el mes que viene
(`mesesLiquidables`), con un aviso en «Chequeo».

En marzo de 2027 les pasa lo mismo a **UOCRA y Camioneros**, con escalas hasta febrero. UOCRA se reúne el
22/2 y Camioneros revisa en la primera quincena de marzo. Si para el 1/3 no hay acuerdo cargado, aplicar
el mismo criterio en `convenios/uocra.ts` y `convenios/camioneros.ts`. Comercio tiene valores hasta mayo.

## Ensayo del calendario: qué encontró la primera vez (25/12/2026)

`ci.yml` corre cada lunes como si ya fuera dentro de dos semanas; a mano se le puede dar otra fecha (`hoy`).
Con el 10/1, el 5/3 y el 10/5 de 2027 aparecieron:

- `check_horas_ar` y `check_hreflang` rojos en marzo por datos que vencen con el tiempo: habrían frenado la
  publicación de los datos de los dos sitios. Lo que vence va al semáforo; el check mira el día de la lectura.
- `check_planillas_intl` rojo por un peso en Chile: 90 × la UF da …,4999999995 y HyperFormula no redondea como
  Excel. Lo corrige `redondearComoExcel` (`scripts/evaluar_xlsx.ts`), solo en los checks de calcularya.
- La nafta estaba vencida desde el 16/12 y nadie había avisado: Energía cambió la dirección del archivo. Ahora
  se busca en su catálogo, la relee datos-vivos y figura en el semáforo, igual que los precios del INDEC y el
  Día del Empleado de Comercio de 2027 (cae domingo: falta la circular).
- Tres páginas con el año en una constante (Día del Empleado de Comercio, licencias especiales e informe de
  Ganancias). Sale de la fecha o de la escala cargada, y `check_anio_nuevo` no deja sumar otra.

# Ventas AR: segunda tanda del 15/12/2026

| Cambio | Cómo se mide |
|---|---|
| Alquiler: fila de la planilla pegada al resultado | `cta_compra` con `ubicacion = resultado-arriba` en `/inflacion/alquiler` y pagos de `planilla-alquileres` |
| Casas particulares: la planilla va antes que el liquidador | `cta_compra` de `planilla-casas-particulares` y sus pagos |
| Planillas: «Escala oficial cargada hasta {mes}» arriba | pagos por visita de cada landing |
| `/aguinaldo/fechas` con el calendario de diciembre | visitas desde Google y paso a `/aguinaldo` |
| `/planillas/comercio` (404 con visitas) redirige a `/planillas` | — |

`resultado-arriba` baja a la tarjeta, no abre el pago: no sumarlo como intento de compra. Se juzga a
30 días (14/1/2027) contra los 30 anteriores, sin contar el arranque de enero: la demanda de aguinaldo
cae sola después del 24/12.

Piso de Ganancias: los textos decían $2.800.000 de bruto y el motor da $3.000.000. Ahora sale de
`pisoBrutoGanancias()`, nunca escrito a mano.

## Estado al 26/12/2026, para retomar

Verificado sobre el último código de la rama:

- Los 196 controles, corridos acá con `scripts/check_local.mjs` porque el CI no arranca. `check_seo_intl` revisó 20.784 páginas de
  calcularya.
- Los cuatro ensayos (10/1, 15/2, 5/3 y 10/5/2027), con las planillas regeneradas en cada fecha: 90 de 90 controles en
  las cuatro. Son los que leen lo que cambió la rama; los 196 completos ya habían pasado en el CI sobre `7a880c2d1`.
- Tipos de todo el proyecto y ESLint sobre los archivos que cambia la rama, sin errores.
- Un build parcial en la PC con 32 páginas argentinas, probado en Chrome. El build completo de los dos sitios lo hace la vista
  previa de Vercel de este commit.
- Páginas nuevas, de venta y de calcularya vistas en celular y escritorio. Los links viejos (`#v=`) de las cuatro
  calculadoras que pasaron a opciones abren con sus datos.

Las mejoras del informe del 20/12 están hechas y anotadas en `docs/medicion/BITACORA.md`.

**GitHub Actions no arranca desde la noche del 25/12: lo destraba Manuel en su cuenta.** Mientras siga así no hay CI
ni carga diaria (`datos-vivos`, `datos-paises`). El rojo del PR es eso, no el código.

Falta:

1. **CI en verde**, cuando Actions vuelva: con un push o `gh run rerun`.
2. **Mergear antes del 1/1/2027**, de noche y antes de las 20:50. Lo decide Manuel. Ese día, antes:
   `git fetch origin main && node scripts/fechar_carga.mjs AAAA-MM-DD`, commit y push. Las novedades de la rama dicen
   23 y 24/12, y el resumen del lunes sólo mira los últimos siete días: con la fecha vieja la corrección de Comercio
   no saldría en ninguno. Si Actions sigue sin arrancar, lo que cambia esa fecha se controla en un worktree aparte con
   `node scripts/check_local.mjs --planillas "novedades|convenios|planilla_|paritarias|resumen|suscripcion|aviso|escalas"`.
   Al mergear salen solos tres correos: a suscriptos de Comercio y UOCRA (`suscripciones`), a estudios contables
   (`contadores`) y el resumen del lunes siguiente (`newsletter`).
3. 28/12: evaluar la tarjeta de compra. Hasta entonces no tocar su estructura.
4. Las visitas que la base rechaza por `ca_vistas_sitio_mercado_check` son de las ediciones con guion (`ca-fr`,
   `us-es`): en producción falta la migración `20261014120000`. El código ya las guarda en el país; el arreglo de fondo
   es de Manuel, pasos 1 y 2 de `docs/global/SQL-METRICAS.md`.
5. Decide Manuel: prender `AVISO_COMPRADORES=1` y avisar o no a quienes compraron la planilla de Comercio desde el
   28/10.
