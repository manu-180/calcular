# La oferta debajo del resultado va directo a pagar (2/12/2026)

Manuel pidió entender por qué «bastantes fueron a comprar, pero ninguno compró» y mejorarlo.

## Lo que mostraron los datos (ca_eventos, ca_checkouts y pagos de MercadoPago, 45 días)

| Botón (`ubicacion` de `cta_compra`) | Personas | Llegaron a MercadoPago | Pagaron |
|---|---:|---:|---:|
| `calculadora-resultado` (informes y planilla de alquileres, «Ver mi informe» → landing) | 96 | 0 directo | 1 |
| `calculadora` (planillas, compra directa dentro de la calculadora) | 91 | 14 | 5 |
| `cta-hero` / `cta-sidebar` en las landings de planillas | 24 | 23 | 8 |

- Los 96 que tocaron «Ver mi informe» llegaron todos a la landing y se fueron: mediana de 9 s en
  `/planillas/alquileres`, 16 s en `/informes/indemnizacion`, con un tercio de scroll.
- No es el mismo público (las planillas las compra un empleador, los informes un trabajador), pero
  la diferencia es de 1 en 96 contra 13 en 115.
- MercadoPago no tiene ni un pago rechazado en el período: quien no paga, no llega a intentarlo.
- El botón decía «Ver mi informe», que suena gratis, y llevaba a una página que cobra. Los botones que
  venden dicen el precio y van directo a pagar.

## Qué cambió

`ComprarDesdeResultado` (`src/components/compra/`): el botón principal dice «Quiero mi informe ·
$precio» y abre MercadoPago con los números que la calculadora guardó (`recordarDatosCompra`); la
landing queda como enlace secundario («Ver cómo es», `ubicacion: resultado-ver-landing`).

Va en las ofertas cuya calculadora guarda los datos del mismo producto: indemnización, cuota
alimentaria, crédito laboral, Ganancias y la planilla de alquileres. Desempleo, renuncia y delegado
gremial siguen yendo a la landing: venden el informe de indemnización desde otra calculadora y sin la
landing el informe saldría sin los números de la persona.

## Cómo se juzga

Pagos de esos cinco productos en los 30 días siguientes contra el 1 de 96 de antes. Si sube la
llegada a MercadoPago pero no los pagos, el freno está en MercadoPago y lo va a decir la pregunta
de «qué te frenó» del aviso de retorno (PR #395).
