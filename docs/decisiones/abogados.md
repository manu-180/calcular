# Revisión con un abogado laboralista (1/12/2026)

El trabajador que calcula su despido puede pedir que un estudio de su provincia revise su caso. El
pedido va solo al estudio adherido; el estudio paga una cuota fija mensual. Fuente de ingreso
`lead-abogado` en `revenue_events`, con `[sub:abogado-<id del estudio>]` en `note` para el MRR.

## Por qué cuota fija y no por contacto ni por caso

Código de Ética del CPACF (leído el 1/12/2026 en https://new.cpacf.org.ar/noticia/5142/codigo-de-etica):

- Art. 16 (captación de clientes): el abogado debe abstenerse de acciones «directos o indirectos, por sí
  o por interpósita persona, para atraer asuntos».
- Art. 17: «Todo abogado debe abstenerse de utilizar o aceptar la intervención de gestores o corredores
  para captar clientes.»
- Art. 10, inc. f: publicitar con «mesura y decoro», no en base al monto de honorarios ni de forma que
  pueda inducir a engaño.

Un precio por contacto o un porcentaje del caso convierte a calcular.ar en «corredor» y expone al estudio
a una sanción (hay antecedentes: advertencias del Tribunal de Disciplina confirmadas por la Cámara a
estudios que usaban a un tercero para repartir tarjetas, abogados.com.ar). La cuota fija por un espacio
de publicidad no depende de los asuntos que lleguen. Además, compartir honorarios con quien no es abogado
aparece como prohibido en la normativa (no pude leer el texto de la Ley 23.187 desde el PDF oficial: queda
sin verificar el artículo exacto). Las normas bonaerenses tampoco se pudieron leer: la página le pide al
estudio que revise las de su colegio.

Lo que la oferta al trabajador no hace: no promete resultados ni montos, no da asesoramiento (lo dice el
formulario), y el texto no menciona honorarios.

## Precio

- Benchmark: un contacto web de un estudio laboral en Argentina cuesta USD 16-22 en Google Ads (Zenia
  Partners, blog de agencia, consultado 1/12/2026: zeniapartners.com/blog/lead-web-abogados-estudio-juridico-argentina.html).
  Referencia de EE. UU.: USD 131 por contacto legal (WordStream 2025). Los dos son de agencias.
- Volumen medido (ca_vistas, 30 días al 1/12/2026): 1.100 vistas a páginas de despido, 282 en
  /indemnizacion con 134 resultados mostrados. Estimado: 5 a 15 pedidos por mes en todo el país.
- Panel de founder-consumer (20 estudios simulados, seed 94597) con $60.000/mes: 0 de 20 compraron. Motivo
  principal: no conocen calcular.ar y no hay prueba de que los pedidos sean casos reales (14 de 20). Van
  Westendorp: PMC $15.133 · OPP $15.313 · IPP $34.661 · PME $79.971.
- Decisión: $35.000/mes en CABA y Provincia de Buenos Aires (el IPP), $20.000 en el resto, y un primer mes
  de $15.000 (el PMC) para bajar el riesgo de probar. Sin permanencia. La página muestra las visitas reales
  y los pedidos por provincia de los últimos 90 días: es la respuesta a la objeción de confianza.
- Lo simulado elige qué probar, no predice ventas. Se mide con estudios reales: altas por invitación
  enviada y renovaciones del segundo mes.

## Embudo

- Plata (lo lee ca_panel_ingresos): vista de /abogados (`vista_oferta` lead-abogado), alta
  (`cta_compra` lead-abogado), pago (revenue_events).
- Trabajador (aparte, para no mezclar): `vista_oferta`, `cta_compra` y `checkout` con producto
  `pedido-abogado`.

## Estados del pedido

nuevo → enviado → aceptado → cobrado (ver la migración 20261201180000_ca_abogados.sql). Sin estudio en la
provincia queda «nuevo», se avisa a Manuel en `messages` (una vez por día) y se reparte solo cuando un
estudio de esa provincia paga. A los 180 días sin estudio se borran los datos.
