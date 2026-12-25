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
