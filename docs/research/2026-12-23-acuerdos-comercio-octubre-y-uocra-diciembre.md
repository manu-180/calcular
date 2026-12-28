# Acuerdos de Comercio (27/10/2026) y UOCRA (15/12/2026)

Leídos de los PDF oficiales el 23/12/2026. Cargados en `src/data/convenios/comercio.ts` y
`src/data/convenios/uocra.ts`.

## Comercio, CCT 130/75

Fuentes: [circular de escalas de FAECYS](https://www.faecys.org.ar/circular-escalas-acuerdo-octubre-2026-cct-130/),
[texto del acuerdo](https://www.faecys.org.ar/circular-acuerdo-27-octubre-2026/),
[homologación](https://www.faecys.org.ar/14433-2/) (expediente EX-2026-104615077).

- **Aumento**: 1,9 % en octubre, 1,9 % en noviembre y 1,9 % en diciembre. Es nominal y no acumulativo: los tres se
  calculan sobre los básicos de septiembre más las sumas no remunerativas.
- **Suma no remunerativa única**: $50.000, en dos cuotas de $25.000 (con octubre y con noviembre), proporcional a la
  jornada y a las ausencias injustificadas. En el recibo va como «Suma No Remunerativa Única - Revisión octubre 2026».
- **Absorción**: sólo lo pagado a cuenta desde el 1/7/2026.
- **Próxima reunión**: enero de 2027. Desde enero la escala cargada es la del último mes acordado.
- **Aparte**: Río Grande, Tierra del Fuego, tiene su propio acuerdo.
- Mientras no estuvo homologado, se pagó como «Pago anticipado Revisión Octubre 2026».

| Vendedor B | Publicado hasta el 23/12 | Escala oficial |
|---|---|---|
| Octubre 2026 | $1.226.349 | $1.251.931 |
| Noviembre 2026 | $1.226.349 | $1.277.511 |
| Diciembre 2026 | $1.246.349 | $1.323.091 |

El número de la disposición de homologación no figura en el PDF de FAECYS: la prensa da uno, pero sin documento oficial
no se publica.

## UOCRA, CCT 76/75

Fuentes: [circular CAMARCO 091/26](https://www.camarco.org.ar/laboral/nota-circular-no-091-26-acuerdo-salarial-uocra-c-c-t-no-76-75-y-577-10/),
[PDF con las planillas](https://www.camarco.org.ar/wp-content/uploads/2026/12/CI-091-26-ADJ-Ac-Sal-UOCRA-dic26-feb27-1.pdf).

- **Aumento**: 2 % en diciembre sobre los básicos de noviembre, 1,8 % en enero sobre diciembre y 1,8 % en febrero sobre
  enero. Acumulativo.
- Es el tramo diciembre a febrero de la paritaria abril 2026 a marzo 2027. Las partes se vuelven a reunir en febrero para
  definir marzo.

## Por qué se cargó tarde

El semáforo de datos (`scripts/vigia/check-datos-vencen.ts`) sólo le preguntaba al gremio cuando la escala ya había
vencido por calendario. La de Comercio llegaba hasta mayo de 2027, así que nadie miró la circular de octubre durante 57
días. Desde hoy se les pregunta a los tres gremios en cada corrida (`scripts/vigia/veredicto-gremios.ts`) y una circular
sin cargar vence la fila aunque los meses estén completos.

El rastreador también lee la biblioteca de medios de cada sitio. Al estrenarlo aparecieron tres PDF que no son escala
nueva y quedaron anotados en `YA_CARGADAS`: la contribución patronal de UOCRA del 30/7/2026 y las planillas firmadas de
Camioneros de julio y agosto, cuyos 18 básicos coinciden con los cargados.
