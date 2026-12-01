# Afiliados y publicidad

Empezó el 2026-10-23 con Wise y Deel en «Tu sueldo en el mundo». El 2026-12-01 se sumó el bloque genérico
para calcular.ar (Mercado Pago y Cocos), el `AdSlot` y el asiento de ingresos sin webhook. Todo apagado
hasta que Manuel cargue cada link.

## Cómo se prende cada cosa

Variables de entorno de Vercel (Production), link completo con `https://` (otro esquema se ignora). Son
`NEXT_PUBLIC_`: entran en el build, cambiarlas pide redeploy. Sin la variable, el bloque no se pinta y su JS
no se baja.

| Variable | Socio | Dónde aparece |
|---|---|---|
| `NEXT_PUBLIC_AFILIADO_WISE_URL` | Wise | «Tu sueldo en el mundo», calcular.ar y calcularya |
| `NEXT_PUBLIC_AFILIADO_DEEL_URL` | Deel | ídem |
| `NEXT_PUBLIC_AFILIADO_MERCADOPAGO_URL` | Mercado Pago | resultado de `/plazo-fijo`, `/aguinaldo` y el post «Qué hacer con el aguinaldo» |
| `NEXT_PUBLIC_AFILIADO_COCOS_URL` | Cocos | ídem |
| `NEXT_PUBLIC_ADSENSE_SLOT_CONTENIDO` | AdSense (id del bloque «In-article») | `/canasta-basica` y el post del aguinaldo, antes de las preguntas |

Socio nuevo: una línea en `SOCIOS` y otra en `URLS` de `src/lib/patrocinados.ts` (el nombre de la variable
va literal, si no Next no la mete en el build), su fila en `ca_ingreso_fuentes` (migración) y su color en
`src/components/panel/Ingresos.tsx`. El protocolo de `/api/e` toma la lista de `SOCIOS_AR` solo.

## Reglas del bloque

- Siempre debajo del resultado y de la planilla, nunca antes: una planilla paga ~100 veces un clic afuera
  (`src/lib/paginas-que-venden.ts`).
- Etiqueta «Enlaces patrocinados» a la vista, `rel="sponsored noopener"`, aviso de comisión. Nunca popup ni
  banner. En las calculadoras aparece recién cuando hay un resultado.
- Cada línea dice qué hace el servicio; nada de «el mejor» ni tasas prometidas.
- El `AdSlot` no se pinta en ninguna página que vende (`vendeAlgo`), igual que los auto ads.

## Medición

- vio: cada fila lleva `data-oferta="afiliado-<socio>"` → `vista_oferta` con ese producto al estar 1 s a la vista.
- tocó: `afiliado_clic` con `props.socio` (+ `pais` en el mundo, `desde` en calcular.ar). Esquema en
  `src/app/api/e/protocolo.ts`; el CHECK de `ca_eventos` ya lo acepta (migración 20261023170000).
- pagó: ningún socio de hoy tiene webhook. Se asienta a mano al cobrar, una vez por mes por socio:

      envkit run --only SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY -- npx tsx scripts/asentar-ingreso.ts --fuente afiliado-wise --monto 40 --moneda USD --nota "Partnerize nov-2026"

  Fuentes válidas: `afiliado-wise|deel|mercadopago|cocos` y `adsense`. Devolución = monto negativo. Lo lee
  `ca_panel_ingresos` (panel de calcular.ar y Centro de Comando).

## Programas investigados (consultado 2026-12-01)

| Programa | Qué paga | Fuente | Estado |
|---|---|---|---|
| Wise (Partnerize) | CPA por cliente nuevo que hace una transferencia entre monedas; terceros dicen £10 personal / £50 empresa (Wise no publica el monto) | [wise.com/gb/affiliate-program](https://wise.com/gb/affiliate-program), [acuerdo 17/2/2026](https://wise.com/partner/terms) | bloque listo |
| Deel (PartnerStack) | USD 500 por referido calificado + USD 1.000 si paga; cookie 90 días | [deel.com/partner/affiliates](https://www.deel.com/partner/affiliates/) | bloque listo |
| Mercado Pago «Invitá y ganá» | ~$10.000 por referido que hace su primera operación, tope 100 referidos (monto según prensa; las bases están en la app) | [iProUP](https://www.iproup.com/economia-digital/63517-mercado-pago-sistema-de-referidos-como-ganar-1-millon-de-pesos-en-2026) | bloque listo; antes de cargar el link, leer en las bases de la app si permiten publicarlo en un sitio |
| Cocos Capital referidos | recompensa por referido (FAQ oficial, monto en la app) | [FAQ Cocos](https://intercom.help/cocoscapital/es/articles/16074795-preguntas-frecuentes-programa-de-referidos) | bloque listo; misma salvedad |
| Mercado Libre Afiliados | hasta 15% por categoría (abril 2026) | [mercado.com.ar](https://mercado.com.ar/marketing/mercado-libre-lanzo-en-el-pais-su-programa-de-afiliados-y-creadores-con-comisiones-de-hasta-15) | no aplica: nada de lo que vende encaja con la intención de una calculadora |
| Soicos (red argentina) | CPA de terceros; en AR la inversión en afiliados es telcos 65%, finanzas 15%, seguros 10% | [soicos.com](https://soicos.com/blog/24-it-is-about-obtaining-results), [iProfesional](https://www.iprofesional.com/tecnologia/381258-marketing-de-afiliacion-argentina-en-el-podio-de-america-latina) | vía para seguros y bancos: hay que pedir alta y ver qué anunciantes acepta |
| Payoneer «Refer your network» | monto variable (~USD 35) cuando el referido mueve USD 30.000 en 150 días | [términos](https://payoneer.com/raf-terms-of-use) | descartado: el umbral no lo alcanza un empleado |
| Prepagas | ninguna prepaga publica un programa para sitios (Sancor tiene referidos para socios, con descuento en la factura) | búsqueda 2026-12-01 | sin programa; un acuerdo por lead se negocia directo |
| Ualá, Naranja X | no se encontró programa de referidos vigente | búsqueda 2026-12-01 | sin programa |

## AdSense

Cuenta `pub-1118110129260994`. Google rechazó calcular.ar dos veces, la última el 15/9/2026 («contenido de
bajo valor»). Las dos causas se corrigieron el 19/9 y desde entonces falta que Manuel apriete «Solicitar
revisión»: en su mail no hay ningún aviso de AdSense posterior al 15/9 (revisado el 1/12). El script de auto
ads ya se carga en las páginas que no venden; al aprobarse, se crea el bloque «In-article» y se carga su id
en `NEXT_PUBLIC_ADSENSE_SLOT_CONTENIDO`.
