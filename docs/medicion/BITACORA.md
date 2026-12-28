# Bitácora de mejora continua

Una entrada por corrida, la más nueva arriba. Es la memoria del agente (`docs/medicion/AGENTE.md`):
qué se cambió, con qué hipótesis, contra qué valor de antes y cuándo se evalúa.

Formato:

```
## AAAA-MM-DD
- **<página>** · fuga <paso> (<valor> vs <referencia>, <n> perdidas)
  - Cambio: <qué ve distinto la persona> · <experimento <id> | directo>
  - Antes: <métrica de base, con n>
  - Se evalúa: <fecha o «cuando el experimento tenga veredicto»>
- Evaluado: <cambio anterior> → <resultado con números> · <se queda | se revierte>
```

## 2026-12-28 (corrida del agente)
- **ALARMA calcularya** (27 impresiones contra 39, 79.163 en el mejor período de seis meses; clics 0 contra 1). No es
  una caída nueva: sigue afuera de Google desde el 2/11. Serie diaria del informe: entre 0 y 7 impresiones por día
  del 27/11 al 26/12, sin un solo día que marque vuelta (la señal es > 5.000 por día durante 14 días). Estado de las
  cinco URLs: `/` y `/at/kalorienbedarf` «enviada e indexada» (rastreadas el 24/12 y el 19/10),
  `/ca-fr/calcul-hypotheque-taux-variable` indexada (18/10), `/at/urlaubsanspruch-rechner` y `/bo/regla-de-tres`
  «rastreada: actualmente sin indexar» (18/10). Desde mediados de octubre Google casi no vuelve a rastrear las
  páginas de país. Ningún cambio en calcularya en esta corrida. No es el primer lunes del mes, así que no
  hay repaso por país (`hn`, el más grande, 122 sesiones).
- **calcular.ar también bajó, sin llegar a alarma**: 96.059 impresiones contra 136.950 (−30 %) y 1.059 clics contra
  1.922 (−45 %). La ventana (14/12-28/12) cae en las fiestas y no entra en la regla de la mitad. Si el informe del
  4/1 sigue abajo con una ventana que ya no cae en las fiestas, mirarlo por página antes de tocar títulos.
- **/convenios/comercio/por-horas** · fuga buscador (1,8 % vs 13 %, 605 impresiones, 69 perdidas, 3.ª de Google).
  Las dos consultas de arriba son «cuánto cobra un empleado de comercio por 4 horas» con y sin «2026», en posición
  2,2-2,4: aparece arriba y casi nadie entra.
  - Cambio: title «¿Cuánto cobra un empleado de comercio por 4 horas en diciembre 2026?» (antes «Comercio por 4
    horas: $ 770.841 en diciembre 2026»). Description «Un empleado de comercio por 4 horas cobra $ 770.841 brutos
    en diciembre 2026 (Vendedor B con presentismo), unos $ 647.381 en mano. Y por 6 y 8 horas, en cada categoría,
    con la escala de FAECYS.» (antes sin monto). Mes y montos salen de `calcularComercio` y rotan solos. H1 y
    schema, igual · directo
  - Hipótesis: la misma forma que veteranos (21/12): el title es la pregunta con las palabras de la gente y la
    cifra pasa a la description. Ojo: el monto del title subió el 23/12 con la escala corregida (#456, en
    producción desde el 28/12), así que la ventana de «antes» mostró la cifra vieja.
  - Antes: «cuánto cobra un empleado de comercio por 4 horas 2026» 6/202 (pos 2,4); «cuanto cobra un empleado de
    comercio por 4 horas» 0/168 (pos 2,2); «cuanto se le paga a un empleado de comercio por hora» 0/14 (pos 5,4).
    Página: 11 de 605.
  - Se evalúa: 4 semanas después de que llegue a producción, esas tres consultas.
- **/desempleo** · fuga buscador (1,4 % vs 3,8 %, 806 impresiones, 20 perdidas, 6.ª de Google). Las ocho consultas
  dicen «fondo de desempleo» y piden el monto del mes o del año. El title decía «Seguro de desempleo diciembre
  2026: monto y duración», sin la palabra que usa la gente y sin la cifra.
  - Cambio: title «Fondo de desempleo diciembre 2026: cuánto se cobra». Description «¿Cuánto es el fondo de
    desempleo en diciembre 2026? El 75% de tu mejor sueldo neto, entre $ 203.200 y $ 406.400 por mes, y baja desde
    el quinto mes. Calculá tus cuotas una por una.» (antes, sin piso ni techo). Mes, piso y techo salen del SMVM
    vigente y rotan solos. H1, FAQ y schema, igual · directo
  - Antes: «fondo de desempleo diciembre 2026» 0/70 (pos 8,8); «cuanto se cobra por fondo de desempleo 2026» 0/69
    (pos 8,7); «cuanto es el fondo de desempleo 2026» 0/61 (pos 8,0). Página: 11 de 806.
  - Se evalúa: 4 semanas después de que llegue a producción, esas tres consultas. En posición 8-9 el techo de un
    title es bajo: si no se mueve, el problema es la posición y no el texto.
- Los dos van en la rama **`mejora/2026-12-28`** con PR, por la misma regla de costo de las corridas anteriores:
  **mergearlo antes de las 23:50 UTC** para que salga con el build de `datos-paises`. No van a calcularya: son la
  escala de FAECYS y la prestación de la Ley 24.013, sin página equivalente allá, y además calcularya está bajo la
  regla de la alarma.
- Experimentos: `calculadora-arriba` → **sin datos** (entró con el #456 el 27/12): no se toca. `comercio-quien`
  sigue en el informe como «sigue» porque quedan vistas viejas en la ventana, pero ya no está en `EXPERIMENTOS`
  desde el #444. Ignorarlo hasta que salga de la ventana.
- Elegidas con la regla de las 4 semanas. Lo que quedó afuera:
  - Trabajadas en las últimas 4 semanas, se esperan: `/inflacion/alquiler` (rebote y rabia), `/empleada-domestica`,
    `/pension-veteranos-malvinas` (uso, rebote y title), `/cuota-alimentaria` (resultado y title, se evalúa el
    7/1), `/` (INP y rebote), `/aportes-empleada-domestica`, `/convenios/comercio` (escala y textos del 23-26/12; la
    fuga 1 de Google, 313 perdidas, se mira cuando la página quede quieta) y `/asignaciones-familiares` (title
    del 15/12, que llegó con el #454 el 28/12).
  - `/desempleo` INP 250 ms (n=37, #aportes 3 y #neto 2): venía bajando (210 → 186 → 168) y vuelve a subir con
    pocos casos. Si el informe del 4/1 lo repite con n ≥ 50, arreglo directo sobre esos dos inputs.
  - `/reingreso` uso (20 %, n=49) y `/honorarios-periciales` uso (17 %, n=35): primera vez y con poca base.
  - `/ganancias` rabia 10 % (n=86): 6 casos de 1 cada uno, sobre texto y `html.__variable_*`. No se reproduce.
  - Errores de JS: `WebViewJavascriptBridge` (webview de una app, en `/co/trm`) y `Object Not Found Matching Id`
    no están en el código del repo.
- Línea de base: `check-all` en `main` limpio 182/197. Heredadas: `check_pack_empleador`, `check_planilla_*` (11),
  `check_prefill_planillas` y `check_suscripcion` («token mal validado»). Las de planillas son los `.xlsx` de
  `private/` sin regenerar. Con el cambio, 183/197 (las mismas menos `check_suscripcion`, que pasó en la segunda
  corrida y parece depender de la hora) y `npm run build` verde. El build regenera los `.xlsx` de `private/`: se
  descartaron y no van en el PR.

## 2026-12-27 (a mano, PR #456 publicado: día cero)

Mergeado a las 23:08 (hora argentina) por pedido de Manuel, un día antes de lo previsto. El deploy quedó listo a las
23:24 y las ocho páginas de control respondieron bien; `/convenios/comercio` ya muestra la escala corregida.
Todo lo que se mida de estos cambios cuenta desde el 28/12.

## 2026-12-26 (a mano, PR #456: revisión del sitio armado, en celular y escritorio)
- **/planillas/casas-particulares** · en el celular, la barra de compra escondida asomaba 41 píxeles con un botón que no
  respondía
  - Cambio: ya no asoma, y aparece entera cuando la compra del encabezado sale de la pantalla · directo. Es un defecto
    corregido, no una hipótesis: no se evalúa. La tarjeta de compra sigue igual.
- **Catálogo de planillas e informes de calcularya** · el precio quedaba tapado por un recorte en todas las tarjetas
  - Cambio: el precio va en su propio renglón y las secciones dejan de estar pegadas · directo, todos los idiomas
  - Se evalúa: cuando calcularya vuelva a Google. Hoy no hay visitas para medirlo.

## 2026-12-25 (a mano, PR #456: las fugas del informe del 20/12)
Todo sale con el merge del #456: ese día es el cero de cada medición.

- **Rabia de los dos sitios** · 55 de los 119 casos eran la barra de desplazamiento
  - Cambio: Chrome manda esos toques con destino `<html>` y ya no se cuentan. El campo donde se trabó la
    persona sale por su nombre, sin el valor pegado («Horas por semana: 10») · directo, los dos sitios
  - Antes: `/inflacion/alquiler` 3,3 %, con 22 de sus 29 casos en la barra. Baja sola: no es una mejora.
- **/empleada-domestica** · fuga uso (23 %, n=200)
  - Cambio: con retiro o sin retiro como opciones a la vista; las horas se escriben o se deslizan; antigüedad,
    zona y horas extras quedan en un desplegable que dice qué tiene cargado. En un teléfono la calculadora
    empezaba a 1.037 px y el resultado a 1.875 · directo
  - Experimento `calculadora-arriba`: la «b» deja la respuesta en dos renglones y saca la bajada.
  - Se evalúa: el experimento, con 200 vistas por variante o el 8/2/2027. El cambio directo, a las 4
    semanas y sólo con la variante «a».
- **/aportes-empleada-domestica** · fuga uso (18 %, n=79)
  - Cambio: tres opciones con su importe en vez de un deslizante de 1 a 48 horas, porque ARCA cobra por
    tramo · directo. Parte del poco uso es sano: la respuesta de arriba ya da los tres montos.
- **/pension-veteranos-malvinas** · fuga uso (12 %, n=108)
  - Cambio: primero quién cobra (el veterano o su familia), después el mes, y sin «derechohabientes» ni
    «causante» · directo. Título aparte, el del 21/12: se evalúa por Search Console, no por uso.
- **/inflacion/alquiler** · uso 76 % → 64 % (n=879)
  - Cambio: antes no mostraba nada hasta cargar el monto; ahora arranca con el porcentaje del último aumento,
    cuándo toca el próximo y la tabla para 3, 4, 6 y 12 meses · directo. La caída sigue pareciendo de quién
    entra en diciembre: comparar con enero, no con noviembre.
- **/** · INP 264 ms (n=99)
  - Se reproduce: abrir el buscador deja el fondo inerte y el navegador recalcula cada elemento dibujado.
  - Cambio: el pie no se dibuja hasta acercarse, como ya hacía calcularya. De 690 a 521 elementos y 15 % menos
    de trabajo en el toque. En la portada de un país de calcularya, la lista también: de 889 a 396 · directo
  - Se evalúa: INP de `/` con n ≥ 100, límite 200 ms.
- **UOCRA**: la respuesta corta daba un neto sin el 2 % solidario ($ 1.297.257) y la calculadora y la planilla,
  con él ($ 1.265.998). Ahora coinciden.
- **Ojo al comparar el uso**: un `<button>` no cuenta como uso y un `input` sí. En casas, veteranos y
  alquileres parte de la suba va a ser de la medición. Mirar también cuántos llegan a un resultado, que hasta
  hoy no se anotaba si la persona sólo tocaba opciones o casillas (los dos sitios).
- Sin cambio, con su porqué. El rebote de `/` (39 %, n=120): se mide contra la mediana de páginas a las que se
  llega buscando una cuenta puntual, y la portada no tiene calculadora. En el celular la primera pantalla ya
  trae la pregunta, el buscador y lo más buscado, y no hay un toque o un error que reproducir. Se mira de nuevo
  si pasa de 200 entradas. `/cuota-alimentaria` se evalúa el 7/1/2027.
- **Pie de calcularya en escritorio**: repartía los 12 grupos de cada país en 12 columnas de 63 px, ilegibles.
  Ahora fluyen en 5 (el pie de `/mx` baja de 1.832 a 1.520 px). Se vio al revisar el sitio, no venía del informe.
- A calcularya van la medición y el buscador. Casas, aportes, veteranos, alquileres y UOCRA son ley argentina.

## 2026-12-24 (a mano, PR #456: por qué bajaron las ventas)
- **Lo probado: se vendían y publicaban números viejos.** El acuerdo de Comercio del 27/10 nunca se
  cargó (Vendedor B de diciembre: $ 1.246.349 publicado contra $ 1.323.091 firmado, y faltaba el bono
  de $ 50.000), y UOCRA estuvo 23 días vencida con el issue abierto. El vigilante sólo le preguntaba al
  gremio con la escala vencida por calendario. El tráfico no cayó: cayó el paso de «Comprar» a pagar.
  Que una cosa explique la otra es una inferencia, no un dato.
- Cambios, con la fecha de llegada a producción como día cero:

  | Cambio | Cómo se mide, a 30 días |
  |---|---|
  | Comercio y UOCRA corregidos, vigilante diario, corrida en rojo si hay una circular sin cargar | pagos de las cuatro planillas de convenio por visita a su landing |
  | Planilla de Comercio con la hoja «Novedades» (extras, feriados, faltas, adelantos) | pagos de `planilla-comercio` por visita a `/planillas` |
  | Atajo a la planilla pegado al resultado en Comercio, UOCRA, Camioneros y casas | llegada a la oferta (`vista_oferta`) sobre los que ven un resultado |
  | `/feriado-trabajado`, `/paritarias` y `/monotributo/aumento` | impresiones, clics y paso a una landing |
  | Suscripción mensual presentada como entrada barata, fuera del mail de entrega | altas; que no bajen los pagos únicos |
  | «12 meses de actualizaciones» en vez de «las del año», y planillas sin año en el nombre | pagos por visita en enero contra diciembre |
  | Mail de los lunes con lo que cambió en la semana; si no cambió nada, no sale | clics y bajas |
  | Reintento a los 6 s cuando MercadoPago no contesta | checkouts sin URL de pago |

- **Ya hecho, no repetir:** el «2026» fijo de `/cuota-alimentaria` y de todos los títulos (lo cuida
  `check_anio_nuevo`), y la canasta y el IPC de noviembre.
- La revisión de la tarjeta de compra del 28/12 sigue en pie. Su estructura no se tocó, pero cambiaron
  los textos de la garantía, de las bajadas y de la suscripción: anotarlo al leer el número.
- El aviso a quien ya compró una planilla está escrito y apagado (`AVISO_COMPRADORES`, ver
  `docs/decisiones/aviso-compradores.md`): lo enciende Manuel.
- No va a calcularya: convenios, feriados y monotributo son ley argentina.

## 2026-12-21 (corrida del agente)
- Sin «ALARMA» en el informe. calcularya sigue afuera de Google (42 impresiones contra 58, 0 clics):
  ningún cambio allá, igual que en las corridas anteriores. No es el primer lunes del mes: no toca el
  repaso por país (el mercado más grande, `hn`, tiene 125 sesiones).
- **Retomado el cambio del 15/12, que nunca se mergeó** (PR #445, rama `mejora/2026-12-15`; su entrada
  queda abajo tal cual). **/asignaciones-familiares** sigue en el informe: fuga 5 de Google (0,3 % vs
  3,2 %, 1.665 impresiones, 48 perdidas). Mismo title y description, copiados sin cambios sobre `main`
  de hoy (el archivo no se tocó en `main` desde el 13/10).
  - Antes, revalidado: «cuanto es la asignacion por hijo» 0/217 (pos 8,7); «asignacion familiar por
    hijo cuanto es» 0/69 (pos 7,8); «cuanto cobra la asignacion por hijo» 0/51 (pos 9,3). Página: 5 de
    1.665.
  - Se evalúa: 4 semanas después de que llegue a producción, esas tres consultas.
- **/pension-veteranos-malvinas** · fuga buscador (1,0 % vs 9,3 %, 580 impresiones, 48 perdidas, 4.ª de
  Google; además fuga 3 del sitio en uso: 12 % de 108, lo que encaja con gente que entra a buscar un
  número y no a calcular).
  - Cambio: title «¿Cuánto cobra un veterano de Malvinas en diciembre 2026?» (antes «Pensión veteranos
    de Malvinas diciembre 2026: $ 1.361.390»). Description «La pensión de veteranos y ex combatientes
    de Malvinas es de $ 1.361.390 en diciembre 2026: tres haberes mínimos, aparte de la jubilación. Y
    cuánto cobra la familia.» (antes sin monto y sin las palabras de la búsqueda). Mes y monto salen
    del dato y rotan solos. H1, Open Graph y schema, igual · directo
  - Hipótesis: el 15/12 se descartó porque el title ya traía el monto («la gente lee la respuesta en
    Google y no entra»). Justamente por eso: el title pasa a ser la pregunta que hace la gente y el
    monto queda en la description, que además promete lo que Google no muestra (la familia, la
    compatibilidad). Es la misma forma que `/cuota-alimentaria` (10/12, temprano todavía: 1,1 % → 1,7 %).
  - Antes: «cuanto cobra un veterano de malvinas 2026» 2/131 (pos 2,2); «cuanto cobra un ex combatientes
    de malvinas» 0/50 (pos 4,3); «cuanto cobra un veterano de malvinas» 0/49 (pos 3,7). Página: 6 de 580.
  - Se evalúa: 4 semanas después de que llegue a producción, esas tres consultas.
- Los dos van en la rama **`mejora/2026-12-21`** con PR, que reemplaza al #445 (se puede cerrar). Misma
  regla de costo que el 8/12 y el 15/12: **mergearlo antes de las 23:50 UTC** para que salga con el
  build de `datos-paises`. No se llevan a calcularya: son prestaciones argentinas (ANSES, Decreto
  1357/2004) sin página equivalente allá, y calcularya no tiene datos de Search Console para elegir un
  title.
- Experimentos: `comercio-quien` → **vencido**, queda la «a». No toco el código: lo saca el PR #444 de
  Manuel (abierto), que ya lo cerró dejando la «a». Vencido, el script ya no lo asigna y todos ven la
  «a». Con el #444 `EXPERIMENTOS` queda vacío.
- Evaluado a medias: **aria-live en 66 calculadoras** (#425, en producción desde el 11/12) → la medición
  ya ve el resultado: `/empleada-domestica` 0 % → 56 % (25 de 45, p < 0,001), `/renuncia` 21/28,
  `/actualizacion-creditos-laborales` 7/12; «usos con resultado medido» 100 %. La ventana (7/12-21/12)
  todavía mezcla días sin el arreglo: la lectura completa es el informe del 28/12 · se queda.
- No tocado, anotado:
  - **Pendiente urgente para el 28/12**: `/cuota-alimentaria` sigue con «2026» fijo en title, H1, FAQ y
    schema (ver 8/12). El #444 no lo toca. La corrida del 28/12 tiene que pasarlo a derivar el año de la
    fecha antes del 1/1/2027, aunque mueva la medición del title (se evalúa el 2027-01-07).
  - `/convenios/comercio` (fuga 1 de Google, 333 perdidas): la pista de «noviembre 2026» del 15/12 ya no
    está; ahora arriba van «cuanto cobra un empleado de comercio por 8 horas» 6/252 (pos 2,4) y «por 4
    horas 2026» 10/199 (pos 1,5). El title ya dice la cifra de 8 horas; la idea para cuando se mergee
    el #444 es sumar las 4 horas o pasar a la forma de pregunta si veteranos y cuota dan bien.
  - `/cuota-alimentaria` resultado (59 %, «Hijo 1» 22) y `/empleada-domestica` uso (23 %): trabajadas en
    las últimas 4 semanas, se esperan.
  - `/` INP 264 ms (n=99, fuga 4 del sitio): primera vez, y los selectores lentos son tres distintos con
    1 caso cada uno (el buscador del hero, un link, un span). Si se repite, arreglo directo.
  - `/inflacion/alquiler` uso 76 % → 64 % y rebote 15 % → 24 % (n=879): ni la página ni
    `CalculadoraAlquiler` cambiaron desde el 20/11; parece quién entra en diciembre, no la página.
    Rabia 3,3 % sobre `html.__variable_*` (toques al fondo), igual que antes.
  - `/ganancias` rabia 0,8 % → 9,1 % (n=88): 8 casos de 1 cada uno, 6 sobre `html.__variable_*` y el resto
    sobre texto. No se reproduce, no se toca.
  - Errores `n.standardSelectors` en `/convenios/comercio` (3) y `Object Not Found Matching Id` (2): no
    están en el código del repo (scripts de terceros o extensiones).
  - Compra directa y planilla de Comercio para el que paga: siguen sin poder medirse desde acá.
- Línea de base: `check-all` en `main` limpio 186/186 verdes, sin rojas heredadas.

## 2026-12-15 (corrida del agente)
- **/asignaciones-familiares** · fuga buscador (0,3 % vs 3,7 %, 1.526 impresiones, 53 perdidas, 4.ª de
  Google). Las 8 consultas de arriba son variantes de «¿cuánto es la asignación por hijo?» y casi
  ninguna tiene clics: el title («Asignaciones familiares diciembre 2026: cuánto por hijo») repetía la
  pregunta sin contestarla.
  - Cambio: title «Asignaciones familiares diciembre 2026: $ 81.549 por hijo» y description «¿Cuánto es
    la asignación por hijo en diciembre 2026? $ 81.549 con un ingreso familiar de hasta $ 1.262.514; la
    AUH, $ 163.075 ($ 130.460 por mes). Calculá tu tramo y tu zona.» Mes y montos salen de
    `asignacionesVigentes()` y cambian solos. H1 y schema siguen igual · directo
  - Antes: «cuanto es la asignacion por hijo» 0/189 (pos 8,3); «asignacion familiar por hijo cuanto es»
    0/74 (pos 8,2); «cuanto se cobra por asignacion por hijo» 0/58 (pos 9,2). Página: 4 de 1.526.
  - Se evalúa: 4 semanas después de que llegue a producción, en Search Console, esas tres consultas.
  - En la rama **`mejora/2026-12-15`** con PR, por la misma regla de costo del 8/12 (`CLAUDE.md` y
    `costo-vercel.md` ganan sobre el «push a `main`» de `AGENTE.md`): **mergearlo antes de las 23:50
    UTC** para que salga con el build de `datos-paises`.
- Un solo cambio en esta corrida. Los demás candidatos no tenían evidencia suficiente o ya estaban
  trabajados:
  - `/convenios/comercio` (fuga 1 de Google, 317 perdidas): el experimento terminó, pero lo cierra el
    PR #444 (ver abajo) y la página todavía no quedó fija. Hay una pista para la próxima: 5 de las 8
    consultas piden «noviembre 2026» (1.249 impresiones, unos 22 clics) y desde el 1/12 el title dice
    «diciembre 2026», porque el sueldo de un mes se cobra los primeros días del siguiente. Sería la
    primera idea si sigue arriba una vez mergeado el #444.
  - `/empleada-domestica` y `/renuncia` resultado (7,3 % y 19 %): el aria-live (#425) entró el 10/12 y la
    ventana todavía mezcla días sin él (de 0 % pasaron a 7,3 % y 19 %, p < 0,01: la medición ya ve el
    resultado). Se mira con la primera ventana completa (informe del 29/12). Si `/empleada-domestica`
    sigue baja, la pista es «Años completos de antigüedad» (31).
  - `/cuota-alimentaria` (resultado, rebote, buscador): el title se mergeó el 10/12 y se evalúa el
    2027-01-07. Va 1,8 % de 4.792 contra 1,1 % de 4.449: es temprano para leerlo. Lo del «2026» fijo
    antes del 1/1 sigue pendiente (ver 8/12): no lo hago en esta corrida.
  - `/aportes-empleada-domestica` uso (13 %): el #440 le cambió el title el 12/12 y cambia quién
    entra. Se espera.
  - `/pension-veteranos-malvinas` (0,7 %, pos 2,4): el title ya trae el monto, así que puede ser que la
    gente lea la respuesta en Google y no entre. Cambiar el texto no tiene una hipótesis clara.
- Experimentos: el informe da **ganador** a la «b» de `comercio-quien` (5,9 % n=205 contra 0,9 %
  n=222, P=100 %), pero Manuel ya lo cerró a mano dejando la «a» en el PR #444 (abierto): la
  diferencia viene sólo de compartir, y en compra quedaron iguales. Se respeta esa decisión y acá no
  se toca el código del experimento. Tampoco se abre otro: `EXPERIMENTOS` queda vacío con el #444.
- **calcularya**: 36 impresiones contra 115 y 0 clics. El informe no abre con «ALARMA»: el #444 arregla
  ese aviso. Aun así se aplica la regla: ningún cambio en calcularya. La serie diaria y la inspección
  de URL tampoco se pudieron pedir: `GOOGLE_APPLICATION_CREDENTIALS` sigue vacío. Este cambio no se
  lleva a calcularya: sale de consultas argentinas y allá no hay datos de Search Console para elegir
  un title.
- Evaluaciones que vencían hoy: **compra directa** y **planilla de Comercio para el que paga** (15/12)
  → siguen sin poder medirse desde acá (Supabase no entra en el paso del agente).
- Sin cambio, anotado: `/inflacion/alquiler` rabia 3,8 % sobre `html.__variable_*` y `M_ID` (igual que
  el 8/12: no se reproduce). `/canasta-basica` INP bajó a 152 ms y `/desempleo` a 168: ya no son fugas.
- Línea de base: `check-all` en `main` limpio, 186 suites en verde, ninguna roja heredada.

## 2026-12-15 (a mano)
- Evaluado: `comercio-quien` → **queda la «a»**, aunque el informe del 14/12 daba ganadora a la «b»
  (5,9 % n=205 contra 0,9 % n=222). La métrica `acciones` suma compartir e imprimir, y ahí está toda la
  diferencia: 7 personas compartieron en la «b» contra 1. La hipótesis era que tocara más el que paga, y
  no pasó: `cta_compra` 3 contra 1 personas, checkouts 4 a 4, pagos 0 a 0, y la oferta la vieron menos
  (60 contra 89), porque la «b» la empuja hacia abajo. Experimento borrado del código.
- Para la próxima: una hipótesis de venta se mide con `compras`, no con `acciones`.
- La alarma de buscador compara también contra el mejor período de seis meses: con calcularya en 36
  impresiones contra 115 ya no avisaba. El informe trae la serie diaria y la inspección de cinco URLs.

## 2026-12-08 (corrida del agente)
- **ALARMA calcularya** (informe: 58 impresiones contra 549, clics 2 contra 19; ventana 23/11-7/12
  contra 9/11-22/11): sigue afuera de Google desde el 2/11 y sin señal de vuelta. Ya no es el eco
  del 31/10-1/11 (eso explicaba la alarma del 1/12): el período anterior ya era todo posterior a la
  baja, y aun así cae de 549 a 58. En `ultimo.json` sólo 4 páginas de calcularya tienen impresiones:
  `/ca-fr/plafond-cotisation-reer` 19 (pos 58,7), `/pe/fuentes` 4 (pos 2,5), `/` 2 (pos 57),
  `/es/iprem` 1 (pos 71).
  - Serie diaria e inspección de URL: otra vez no se pudieron pedir. El paso del agente sigue sin la
    cuenta de Search Console (`GSC_SERVICE_ACCOUNT_JSON` sólo entra en el paso del informe;
    `GOOGLE_APPLICATION_CREDENTIALS` viene vacío). Para que la regla de la alarma se pueda cumplir,
    alguien tiene que pasarle ese secreto al paso `agente` de `mejora-continua.yml` (yo no toco
    workflows). Último estado conocido: el del 1/12 (`docs/decisiones/desindexacion-2026-11.md`).
  - Ningún cambio en calcularya (regla de la alarma). El repaso por país del primer lunes del mes
    tampoco aplica: ningún mercado llega a 100 sesiones (el más grande, `hn`, 67).
- **Retomado por segunda vez el arreglo de medición del 24/11**: `mejora/2026-12-01` tampoco se
  mergeó y el informe vuelve a leer 0 % donde la medición no ve el resultado: `/empleada-domestica`
  fuga 1 del sitio (0 % vs 95 %, 127 perdidas, 0 resultados de 151 que empezaron), `/renuncia` fuga 4
  (0 %, 26 perdidas, 0/41), `/actualizacion-creditos-laborales` 0/29. `/cuota-alimentaria` sigue 2.ª
  de Google (1,1 % vs 4,9 %, 4.449 impresiones, 166 perdidas). Mismo commit (aria-live en 66
  calculadoras + title y description de `/cuota-alimentaria`), rebasado sin conflictos sobre `main`
  de hoy en **`mejora/2026-12-08`**, con PR abierto (#425) para que no quede otra rama huérfana. Son los
  dos cambios de esta corrida.
  - Antes, revalidado: `/cuota-alimentaria` 50 clics de 4.449; «cuanto corresponde de cuota
    alimentaria por hijo 2026 argentina» 1/321 (pos 4,5); «cuota alimentaria por hijo 2026» 7/263
    (pos 4,1); «cuanto es la cuota alimentaria por hijo 2026» 5/241 (pos 4,4).
  - Se evalúa: aria-live, en el primer informe con ventana completa desde el merge; el title, 4
    semanas después del merge en Search Console, con esas tres consultas.
  - Por qué PR y no push a `main`: `AGENTE.md` dice push, pero `CLAUDE.md` y
    `.claude/rules/costo-vercel.md` dicen que ningún workflow commitea código a `main` y que lo no
    urgente se mergea a la noche para compartir el build de `datos-paises`. Gana la regla de costo.
    Dos semanas sin merge dejan al agente ciego en esas páginas: **mergear el #425 antes de las
    23:50 UTC**. `mejora/2026-11-24` y `mejora/2026-12-01` quedan reemplazadas y se pueden borrar.
  - Pendiente para el cambio de año: `/cuota-alimentaria` tiene «2026» fijo en title, H1, FAQ y
    schema (el title nuevo también, para no quedar desparejo con la página). Antes del 1/1/2027
    hay que pasarlo a 2027 o derivarlo de `hoyAR()` en toda la página, no sólo en el title.
- Evaluaciones que vencían:
  - **Links calcular.ar → calcularya** (24/10, cierre 5/12) → no se puede leer: la desindexación del
    2/11 tapa cualquier efecto (58 impresiones en 14 días en todo calcularya). Queda sin veredicto
    hasta que vuelva la señal.
  - **Compra directa** y **planilla de Comercio para el que paga** (15/12) → siguen sin poder
    medirse desde acá (Supabase no está en el paso del agente).
- Experimentos: `comercio-quien` **sigue** (a 2,3 % n=217, b 4,1 % n=218, P=84 %; falta P ≥ 95 %):
  no se toca. Vence el 2026-12-15.
- Sin cambio, anotado:
  - `/desempleo` INP: bajó a 186 ms (era 210): ya no es fuga, no se toca.
  - `/canasta-basica` INP 204 ms (límite 200, fuga 9, `#edad-0` y el input): apenas arriba, primera
    vez. Si el próximo informe lo repite, arreglo directo.
  - `/inflacion/alquiler` rabia 4,2 % (19) sobre `html.__variable_*` (toques sobre el fondo, no
    sobre un control) y errores `M_ID` ahí y en `/despido-empleada-domestica` (6 y 3): `M_ID` no
    está en el código del repo, parece de un script de terceros o una extensión. No se reproduce,
    no se toca.
  - `/cuota-alimentaria` fuga resultado (67 % vs 95 %, 39, «Hijo 1» 23): la idea del 24/11 (mostrar
    el costo de crianza apenas se elige la edad) espera a que el title esté medido.
- Línea de base: `check-all` en `main` limpio 185/185 verdes, sin rojas heredadas.

## 2026-12-02 (turno noche)
- **Ofertas debajo del resultado** (indemnización, cuota alimentaria, crédito laboral, Ganancias,
  alquileres) · fuga entre «Ver mi informe» y pagar (1 pago de 96 personas en 45 días; los botones
  con precio que van directo a pagar: 13 de 115)
  - Cambio: el botón dice «Quiero mi informe · $precio» y abre MercadoPago con los números cargados;
    la landing queda como enlace secundario («Ver cómo es», `ubicacion: resultado-ver-landing`) ·
    directo. Retoma la parte de alquileres de #262, que nunca se mergeó.
  - Antes: 96 personas tocaron el botón (`calculadora-resultado`), 0 fueron a MercadoPago desde ahí,
    1 pagó desde la landing. Mediana en la landing: 9 s (alquileres), 16 s (indemnización).
  - Se evalúa: 2/1/2027, pagos de esos cinco productos en 30 días.
  - Detalle: `docs/decisiones/comprar-desde-resultado.md`.

## 2026-12-01 (corrida del agente)
- **ALARMA calcularya** (informe: 115 impresiones contra 26.498, clics 3 contra 174): no es una caída
  nueva, es el eco de la del 2/11. `saludBuscador` corre las fechas 3 días por la demora de Search
  Console: la ventana del 17/11-1/12 lee del 14/11 al 27/11 y el período anterior del 31/10 al 13/11,
  que todavía arrastra el 31/10 (15.471) y el 1/11 (9.855), los dos últimos días antes de la baja.
  Sin esos dos días el período anterior suma unas 1.170, contra 115 ahora: calcularya sigue afuera y
  sin señal de vuelta (la señal es > 5.000 impresiones por día durante 14 días). El informe del 8/12
  ya compara 14/11-27/11 contra 28/11-11/12 y la alarma debería apagarse sola aunque nada mejore.
  - Serie diaria e inspección de URL: no se pudieron pedir. El paso del agente no tiene la cuenta de
    Search Console (`GSC_SERVICE_ACCOUNT_JSON` sólo entra en el paso del informe). Último estado
    conocido (`docs/decisiones/desindexacion-2026-11.md`, 27/11): de 2 a 19 impresiones por día del
    15 al 24/11; `/py/salario-por-hora`, `/ec/jornada-parcial`, `/cr/trabajo-domestico` y
    `/bo/jubilacion` «rastreada, sin indexar», `/py` «Google no reconoce esta URL», home indexada.
    En `ultimo.json` sólo 6 páginas de calcularya tienen impresiones; la que más, 36
    (`/ca-fr/plafond-cotisation-reer`, posición 71).
  - Ningún cambio en calcularya en esta corrida (regla de la alarma), y por eso tampoco el repaso
    por país del primer lunes del mes: ningún mercado llega a 100 sesiones (el más grande, `ni`, 53).
- **Retomado el cambio del 24/11, que nunca se mergeó**: la rama `mejora/2026-11-24` quedó sin
  mergear una semana y el informe de hoy lo confirma: `/empleada-domestica` es la fuga 1 del sitio
  (0 % vs 98 %, 88 perdidas), `/actualizacion-creditos-laborales` la 4 (0 %, 27) y `/renuncia` la 5
  (0 %, 23), las tres por la medición, no por la gente. `/cuota-alimentaria` sigue 2.ª de Google
  (0,9 % vs 4,9 %, 3.576 impresiones, 145 perdidas). Revalidado con el informe nuevo, el cambio es el
  mismo de la entrada del 24/11 (aria-live en 66 calculadoras de calcular.ar; title y description de
  `/cuota-alimentaria`), rebasado sobre `main` de hoy en la rama **`mejora/2026-12-01`**. Un conflicto
  en `CalculadoraRenuncia.tsx` (el #343 sumó la oferta del informe y un fragmento `<>`): se resolvió
  dejando el fragmento y poniendo `aria-live` en el bloque del resultado, no en el de la oferta.
  `check_medicion_fugas` pasa de 10 a 11 pruebas. Son los dos cambios de esta corrida.
  - Antes, revalidado: `/empleada-domestica` 0 de 107 que empezaron a completar; `/renuncia` 0/36;
    `/actualizacion-creditos-laborales` 0/41. `/cuota-alimentaria`: «cuanto corresponde de cuota
    alimentaria por hijo 2026 argentina» 1/279 (pos 4.7); «cuanto es la cuota alimentaria por hijo
    2026» 3/259 (pos 4.9); «cuota alimentaria 2026» 0/252 (pos 5.7). Página: 0,9 % de 3.576.
  - Se evalúa: aria-live, en el primer informe con ventana completa desde el merge; el title, 4
    semanas después del merge en Search Console, con esas tres consultas. Las fechas del 24/11
    (8/12 y 22/12) ya no valen.
  - **Hay que mergear `mejora/2026-12-01` a `main` antes de las 23:50 UTC** (comparte el build de
    `datos-paises`). Si queda otra vez sin mergear, la próxima corrida va a volver a leer 0 % en esas
    páginas. `mejora/2026-11-24` queda reemplazada y se puede borrar.
- Evaluaciones que vencían hoy:
  - **/planillas** title sin «calculadora» (3/11) → sigue rankeando por consultas de calculadora:
    33 impresiones, 0 clics, posición 59; «calculadora empleados de comercio» 4 (pos 77),
    «calcular sueldo empleado de comercio» 2 (pos 66). «planilla liquidacion de sueldo» aparece con
    2 impresiones en posición 14; «planilla liquidación sueldos comercio excel» no aparece. Muy poco
    volumen para decidir nada · se queda, se vuelve a mirar el 2026-12-29.
  - **Compra directa** (3/11) y **planilla de Comercio para el que paga** (15/12) → no se pueden
    medir desde acá: `tools/embudo-planillas.ts` necesita Supabase y el paso del agente no tiene la
    clave. Quedan para una sesión con Manuel o para cuando el informe traiga el embudo de compra.
- Experimentos: `comercio-quien` **sigue** (a 2.8 % n=246, b 1.7 % n=230, P=23 %): no se toca. Vence
  el 2026-12-15.
- Sin cambio, anotado: `/desempleo` INP 210 ms (límite 200, fuga 12, `#aportes` y `#neto`): apenas
  arriba del límite; si el próximo informe lo repite, es candidato a arreglo directo.
- Línea de base: `check-all` en `main` limpio 177/178, roja heredada `check_horas_ar` («al menos 6
  ítems publicados»: nafta, tanque, spotify…, datos de precios de la sección horas, no mía). Con el
  cambio, la misma roja y nada más (177/178); `npm run build` verde, las páginas tocadas siguen
  estáticas (`○`).

## 2026-11-24 (corrida del agente)
- **66 calculadoras de calcular.ar** (entre ellas `/empleada-domestica`, `/renuncia`, `/reingreso`,
  `/aportes-empleada-domestica`, `/ganancias-jubilados`, `/licencia-por-maternidad`,
  `/actualizacion-creditos-laborales`) · fuga resultado (`/empleada-domestica` 0 % vs 98 %, 42
  perdidas, 2.ª del sitio; `/renuncia` 0 % vs 98 %, 22 perdidas, 4.ª)
  - Diagnóstico: no era la gente, era la medición. Esas calculadoras mostraban el resultado fuera de
    una región `aria-live` y `rastreo.ts` sólo detecta el resultado ahí: daban 0 % siempre. En la
    ventana, 26 páginas con usos medidos tenían 0 resultados (380 de los 2011 usos medidos del
    sitio). calcularya no tiene el problema: `PielCalculadora` ya tenía la región (0 páginas en
    cero).
  - Cambio: `aria-live="polite"` en el bloque de resultado de las 66, la misma forma que ya usaban
    indemnización o aguinaldo (un lector de pantalla además lee el resultado al cambiar). Sin tocar
    textos, cifras ni lógica. `check_medicion_fugas` suma una prueba: toda calculadora importada por
    una página de `(ar)` tiene que llegar a una región `aria-live` (la de una `Oferta*` no cuenta),
    probada en las dos direcciones · directo
  - Antes: 0 resultados en las 26 páginas con datos (`/empleada-domestica` 0/58, `/renuncia` 0/35).
  - Se evalúa: informe del 2026-12-08 (primera ventana completa con el cambio). La tasa real de
    esas páginas reemplaza el 0 %: `/empleada-domestica` y `/renuncia` salen del ranking o quedan con
    su fuga real, y recién ahí se mira qué campo traba («Años completos de antigüedad» 17,
    «Último día trabajado» 19).
- **/cuota-alimentaria** · fuga buscador (1.1 % vs 4.9 %, 3567 impresiones, 135 perdidas, 2.ª de
  Google)
  - Cambio: title «¿Cuánto corresponde de cuota alimentaria por hijo en 2026?» (antes «Cuota
    alimentaria por hijo 2026: de $ 557.303 a $ 713.070», con montos desde el 16/10 y el CTR igual
    de bajo). La description pasa a llevar los montos y la respuesta al porcentaje: «Criar a un
    hijo cuesta de $ 557.303 a $ 713.070 por mes (INDEC, agosto 2026). No hay porcentaje fijo:
    calculá cuánto le toca a cada progenitor, con 1, 2 o más hijos.» (montos y mes salen del dato,
    rotan solos) · directo
  - Antes: «cuanto es la cuota alimentaria por hijo 2026» 6/309 (pos 4.4); «cuanto corresponde de
    cuota alimentaria por hijo 2026 argentina» 2/272 (pos 5.5); «porcentaje de cuota alimentaria
    por 2 hijos 2026» 1/224 (pos 5.6). Página: 40/3567.
  - Se evalúa: 2026-12-22 (4 semanas desde que llegue a producción) en Search Console, esas tres
    consultas.
- Evaluado: **/convenios/comercio** title con la cifra de 8 horas (24/10) → «cuanto cobra un
  empleado de comercio por 8 horas» 0/214 pos 7.6 → 9/410 pos 2.4; «cuánto cobra… por 4 horas
  2026» 2/198 pos 4.2 → 12/218 pos 1.5; «cuanto cobra… por 4 horas» 1/180 pos 7.1 → 3/207 pos 2.9.
  Página: 0.9 % de 4610 → 1.0 % de 10283 (106 clics en 14 días). Subió mucho de posición y de
  clics, pero el CTR en posición 1,5-2,9 sigue muy abajo de lo típico · se queda. Sigue primera
  fuga de Google (430 perdidas), ahora con «sueldo empleado de comercio noviembre 2026» 22/802 y
  «cuanto gana un empleado de comercio» 1/409. No se tocó hoy: corre `comercio-quien` en la misma
  página y cambiar el title cambia quién entra a mitad del experimento. Candidata para cuando el
  experimento cierre.
- Evaluado: **/convenios/comercio/[mes]** title «desde <mínimo>» (24/10) → sin dato comparable:
  `octubre-2026` quedó en 0/48 (pos 10.3) porque el mes pasó, y `noviembre-2026` no tiene
  impresiones; Google manda las consultas del mes a `/convenios/comercio` · se queda (no hay
  señal de daño).
- Evaluado a medias: **links calcular.ar → calcularya** (24/10, ventana 21/11-5/12) → primer dato
  de Search Console de calcularya en el informe: 66 páginas con impresiones, 313 impresiones y 7
  clics en 14 días (antes, sin propiedad). Cierre el 2026-12-05.
- Experimentos: `comercio-quien` **sigue** (a 2.3 % n=306, b 0.8 % n=250, P=11 %): no se toca.
- Sin cambio, anotado: **/cuota-alimentaria** fuga resultado (64 % vs 98 %, 42 perdidas, «Hijo 1»
  20). La calculadora no muestra nada hasta que se carga el ingreso, así que quien elige la edad
  no ve respuesta. Idea de experimento: mostrar el costo de crianza apenas se elige la edad. Ojo al
  armarlo: un número nuevo en la región `aria-live` contaría solo como «resultado» y la «b» ganaría
  por construcción; medir con `acciones` o dejar la vista previa fuera de la región. No se hizo hoy
  porque la página ya tiene el cambio de title (dos cambios a la vez en la misma página no se
  pueden separar).
- Publicación: por la regla de costo de `CLAUDE.md` (23/11: ningún workflow commitea código a
  `main`, se mergea a la noche para compartir el build de `datos-paises`) el código quedó en la rama
  `mejora/2026-11-24`, sin `[preview]`, para mergear antes de las 23:50 UTC. Esta bitácora (docs,
  no construye) va a `main`. Las fechas de evaluación cuentan desde el merge. `AGENTE.md` todavía
  dice «push a `main`»: hay que alinearlo (yo no puedo tocarlo).
- Línea de base: `check-all` en `main` limpio 165/167, rojas heredadas `check_paises` (`ch`, `ch-fr`,
  `ch-it`: `saron-hypothek-rechner` publicada sin dato de SARON ni tasa del BNS en 10 días) y
  `check_planillas_intl` (`cl/sueldo-y-liquidacion` a la venta con un problema de catálogo). Con el
  cambio, las mismas dos y nada más; `npm run build` verde, las páginas tocadas siguen estáticas (`○`).

## 2026-11-03 (Comercio: ofrecerle la planilla al que paga, no al que cobra)
- **/convenios/comercio** · fuga accion sobre la oferta (654 vieron la oferta de la planilla en
  30 días, 10 la tocaron: 1,5 %, contra 9,7 % en `/convenios/uocra` y 7,9 % en
  `/convenios/camioneros` con el mismo componente)
  - Cambio: encabezar la oferta con la pregunta que separa públicos. «b» = dos tarjetas arriba de la
    oferta: «¿Liquidás sueldos de comercio?» (la planilla es para vos) y «¿Sos empleado de comercio?»
    (lo tuyo es gratis: copiá o compartí el resultado, o mirá `/sueldo-neto/comercio`). La oferta y
    su botón quedan iguales en las dos variantes · experimento `comercio-quien`
    (`^/convenios/comercio$`, métrica `acciones`, hasta 2026-12-15)
  - Hipótesis: a esta página entran empleados mirando su sueldo («cuánto cobra un empleado de
    comercio por 8 horas», 11.488 impresiones en 14 días) y la planilla liquida sueldos. Si el que
    paga se reconoce antes de la oferta, la toca más; el empleado deja de rebotar contra ella.
  - Antes: 654 vieron / 10 tocaron Comprar (1,5 %), 0 compras desde esta página en 60 días.
  - Se evalúa: cuando el informe dé veredicto (≥ 200 por variante, P ≥ 95 %) o el 2026-12-15. Leer
    `acciones` por variante y, aparte, `cta_compra` y `checkout` por variante en `ca_eventos`: el
    link a `/sueldo-neto/comercio` no lleva `data-evento` a propósito, para que un toque del
    empleado no cuente como acción de la «b».
- **/convenios/comercio/[mes], blog de comercio, /libro-de-sueldos, /certificado-de-trabajo**
  (`PlanillaComercioCTA`) · fuga accion (233 vieron / 26 tocaron «Ver la planilla» / 0 ventas en
  `/convenios/comercio/octubre-2026`; 77 / 11 / 0 en el post del modelo de recibo)
  - Cambio: el CTA dice para quién es antes del botón («Para quien paga sueldos · ¿Liquidás sueldos
    de comercio?»), nombra el recibo imprimible, y al pie manda al empleado a lo gratis
    (`/sueldo-neto/comercio`). El mismo CTA se suma a `/libro-de-sueldos` y `/certificado-de-trabajo`
    (páginas del que paga, antes de «Fuentes») · directo
  - No se sumó a `/aguinaldo`: su calculadora no sabe el convenio de la persona (no hay selector), así
    que no se puede ofrecer la planilla de Comercio sólo a quien liquida comercio.
  - Antes: 233 / 26 / 0 en `octubre-2026`; 77 / 11 / 0 en el post del recibo (30 días al 3/11).
  - Se evalúa: 2026-12-15, con `tools/embudo-planillas.ts --dias 40`: toques de `cta_compra` con
    `ubicacion=calculadora` desde los meses y el blog, y checkouts desde las dos páginas nuevas.
- **/planillas** · fuga buscador (rankea por «calculadora faecys», «calcular sueldo empleado de
  comercio», posición 63: consultas de calculadora, no de planilla)
  - Cambio: title «Planilla de liquidación de sueldos de Comercio 2026 en Excel» y description con
    «liquidar sueldos de empleados de comercio (CCT 130/75)», escala, antigüedad, presentismo, jornada
    parcial y recibo; sin la palabra «calculadora». «Qué trae el archivo» suma la hoja Recibo · directo
  - Antes: posición 63 en consultas de calculadora; sin impresiones registradas para «planilla
    liquidación sueldos comercio excel» en `ultimo.json`.
  - Se evalúa: 2026-12-01 en Search Console: impresiones y posición de «planilla liquidación sueldos
    comercio excel», «planilla sueldos comercio excel», «liquidar sueldo empleado de comercio».
- **Planilla de Comercio** · hoja «Recibo» nueva (`scripts/gen_planilla_comercio.ts`): recibo
  imprimible por duplicado que lee la liquidación del mes (categoría, período, haberes, aportes,
  neto); el check `check_planilla_comercio` evalúa el .xlsx real y exige el mismo bruto y neto que la
  Liquidación y que calcular.ar. Changelog de la planilla con la entrada del 03/11/2026 · directo
  - Hipótesis: los lectores del post «modelo de recibo de sueldo» piden un recibo (14 % de toques,
    0 ventas), y Casas particulares, que lo tiene, vende 5 de 5 checkouts.
  - Se evalúa: 2026-12-15, ventas de Comercio iniciadas desde el post del recibo y desde los meses.

## 2026-11-03 (sesión con Manuel: por qué ven la planilla y no compran)
- **Todas las ofertas de planillas e informes** · fuga accion (2271 vieron una oferta en 30 días,
  128 tocaron Comprar, 27 abrieron el diálogo del mail, 13 llegaron a MercadoPago)
  - Cambio: «Comprar» va derecho a MercadoPago, sin el diálogo que pedía el mail; el mail queda
    opcional en `/planillas/comprar` (sin JS) y en el POST · directo (`docs/decisiones/compra-directa.md`)
  - Hipótesis: el diálogo perdía a la mitad (27 → 13) y el recordatorio que justificaba pedir el
    mail no recuperó ninguna de las 16 ventas de 90 días (todas pagadas a los minutos). MP devuelve
    el mail en el pago: la entrega no lo necesita antes.
  - Antes: 13 checkouts / 128 toques de Comprar (10 %) · MP 4/9 → 3/11: 35 preferencias, 13 pagos
    (37 %) · ~5 ventas/mes.
  - Se evalúa: 2026-12-01 con `tools/embudo-planillas.ts --dias 28` y el informe: checkouts por
    toque, ventas/mes y tasa checkout → pago en MP (si baja de 25 % sin más ventas, se revierte).
- Sin cambio, anotado para el agente (`docs/medicion/analisis-planillas-2026-11-03.md` § Qué sigue):
  Comercio es el 46 % de las vistas de oferta y el 8 % de las ventas; las páginas que la ofrecen
  (`/convenios/comercio`, los meses, el blog de recibos) reciben empleados, no empleadores. No
  gastar experimentos de copy en `/planillas`: el problema es a quién se le ofrece.

## 2026-10-24 (calcular.ar → calcularya: links por concepto)
- **13 calculadoras de calcular.ar** (`/sueldo-neto`, `/aguinaldo`, `/indemnizacion`, `/vacaciones`,
  `/horas-extras`, `/salario-minimo`, `/empleada-domestica`, `/ganancias`, `/monotributo`,
  `/inflacion`, `/plazo-fijo`, `/cuota-alimentaria`, `/jubilacion`) y el footer de todo el sitio
  - Cambio: al final de cada calculadora, «¿Vivís o trabajás en otro país?» con links dofollow
    «<concepto> en <país>» a la calculadora equivalente de calcularya (`src/components/OtrosPaises.tsx`,
    sale de `registro.equivalentes` del concepto en modo producción: un país nuevo se suma solo). Ocho
    a la vista (Uruguay, Chile, España, México, Brasil, Paraguay, Estados Unidos, Italia primero) y el
    resto en un desplegable. 367 links a 367 URLs distintas de calcularya, todas con 200 al probarlas.
    Footer: «CalcularYa: calculadoras para otros países» a la home · directo
  - Hipótesis: calcularya no tiene autoridad propia; los links desde calcular.ar (~5.000 clics/mes de
    Google) son lo único que le pasa peso entre dominios.
  - Antes: calcularya sin propiedad en Search Console (se da de alta hoy); casi ningún link de
    calcular.ar hacia calcularya (solo `/sueldo-en-el-mundo`).
  - Se evalúa: 2026-11-21 a 2026-12-05 (4 a 6 semanas), mirando impresiones y páginas indexadas de
    calcularya en Search Console, por país de las calculadoras enlazadas.

## 2026-10-24 (corrida del agente, publicada)
- Se retoman los dos cambios «listos para la próxima corrida», revalidados con el mismo informe
  (`informes/2026-10-23.md`: siguen siendo las fugas 1 y 2 de Google). Publicados con la regla de
  la línea de base: `check-all` en `main` limpio da rojo en `check_hreflang`, `check_mes_en_render`,
  `check_ofertas_intl` y `check_panel_sql` (heredadas, las mismas de la entrada de abajo); con el
  cambio, las mismas cuatro y nada más (`check_mes_en_render` sigue con sus 11 páginas, ninguna de
  comercio). `npm run build` verde, las dos páginas siguen estáticas.
- **/convenios/comercio** · fuga buscador (0.9 % vs 4.9 %, 4610 impresiones, 181 perdidas)
  - Cambio: title «Sueldo de Comercio octubre 2026: $ 1.458.545 por 8 horas» y description con el
    bruto y el neto de 8 horas de un Vendedor B y «por 4 horas, la mitad», en `generateMetadata`
    desde `calcularComercio` del mes vigente (rota solo) · directo
  - Antes: «cuanto cobra un empleado de comercio por 8 horas» 0/214 (pos 7.6); «cuánto cobra un
    empleado de comercio por 4 horas 2026» 2/198 (pos 4.2); «cuanto cobra un empleado de comercio
    por 4 horas» 1/180 (pos 7.1). Página entera: 0.9 % de CTR sobre 4610 impresiones.
  - Se evalúa: 2026-11-23 (4 semanas en Search Console). Ojo con `/convenios/comercio/por-horas`
    (2026-10-16), que apunta a las mismas consultas: mirar los clics de las dos juntas.
- **/convenios/comercio/[mes]** (fuga en `/convenios/comercio/octubre-2026`, 2.0 % vs 9.4 %, 1372
  impresiones, 102 perdidas)
  - Cambio: title «Sueldo de Comercio <mes>: desde <total más bajo de la escala>» (octubre:
    $ 1.303.900) en vez de «Maestranza A <básico>»; la description arranca con «Cuánto cobra un
    empleado de comercio en <mes>, categoría por categoría». Cambia todos los meses · directo
  - Antes: «sueldo empleado de comercio octubre 2026» 14/733 (pos 4.1); «sueldo comercio octubre
    2026» 0/72 (pos 2.4); «sueldo empleados de comercio octubre 2026» 2/66 (pos 2.7).
  - Se evalúa: 2026-11-23, con las consultas equivalentes de noviembre si octubre ya no tiene
    impresiones.

## 2026-10-24 (corrida del agente)
- Sin cambios publicados: `check-all` da rojo en `main` limpio (probado con el cambio guardado
  aparte), en cuatro suites que no toqué:
  - `check_mes_en_render`: 11 páginas evalúan `textosDe()`/`textosMundo()`/`textosSueldos()` a
    nivel de módulo (auth, cuenta, login, registro, recuperar, sueldo-en-el-mundo, sueldos-reales).
  - `check_panel_sql`: no cuenta las 6 tablas `ca_sueldos_*` ni sus funciones `security definer`
    (llegaron con «sueldos reales», migración `20261024150000`).
  - `check_ofertas_intl`: `cl/sueldo-liquido` y `cl/finiquito` difieren de la planilla en el tope
    imponible (3.707.987 contra 3.708.942: parece la UF desfasada entre planilla y calculadora).
  - `check_hreflang`: clústeres de inflación de calcularya en producción no recíprocos
    (`/xx/inflacion` contra `au`/`nz`/`sg`/`hk`/`my`/`ph`/`kw`/`inflation-calculator`).
- Sin experimentos para cerrar ni cambios anteriores para evaluar.
- Lo elegido, listo para la próxima corrida con `check-all` en verde (no se tocan cifras: todo sale
  de `calcularComercio` y de la escala):
  - **/convenios/comercio** · fuga buscador (0.9 % vs 4.9 %, 4610 impresiones, 181 perdidas)
    - Cambio: `generateMetadata` con la cifra de 8 horas del mes vigente. Title «Sueldo de Comercio
      octubre 2026: $ 1.458.545 por 8 horas»; description «Cuánto cobra un empleado de comercio por
      8 horas en octubre 2026: $ 1.458.545 brutos un Vendedor B con presentismo, unos $ 1.228.792
      en mano. Por 4 horas, la mitad. Calculá tu categoría con la escala de FAECYS.» · directo
    - Antes: «cuanto cobra un empleado de comercio por 8 horas» 0/214 (pos 7.6); «cuánto cobra un
      empleado de comercio por 4 horas 2026» 2/198 (pos 4.2); «cuanto cobra un empleado de comercio
      por 4 horas» 1/180 (pos 7.1). Ojo: `/convenios/comercio/por-horas` es del 2026-10-16 y apunta a
      las mismas consultas; puede que todavía no se vea en los datos.
  - **/convenios/comercio/octubre-2026** · fuga buscador (2.0 % vs 9.4 %, 1372 impresiones, 102 perdidas)
    - Cambio: en la plantilla `[mes]`, title «Sueldo de Comercio <mes>: desde <mínimo de básico +
      no remunerativo entre categorías>» (octubre: $ 1.303.900) en vez del básico de Maestranza A
      solo; la description empieza con «Cuánto cobra un empleado de comercio en <mes>, categoría por
      categoría». Cambia todos los meses de comercio, no sólo octubre · directo
    - Antes: «sueldo empleado de comercio octubre 2026» 14/733 (pos 4.1); «sueldo comercio octubre
      2026» 0/72 (pos 2.4); «sueldo empleados de comercio octubre 2026» 2/66 (pos 2.7).

## 2026-10-24
- Arranca la medición de fugas (migración `20261024160000`): resultado, campo donde se traban,
  clics de rabia, Web Vitals por carga y experimentos A/B. El paso «resultado» y la velocidad
  empiezan a tener datos desde hoy; el primer informe con ventana completa es el del 2026-11-09.
- Primer informe (`informes/2026-10-23.md`): la fuga más grande está antes de entrar, en Google.
  `/convenios/comercio` sale para «cuánto cobra un empleado de comercio por 8 / 4 horas» y casi nadie
  la elige (0/214, 2/198). En el sitio, la home rebota 57 % contra 20 % de referencia.

## 2026-11-23
- **calcularya.com está fuera de Google desde el 2/11** (18.911 impresiones el 30/10, 198 el 2/11, 9 el
  20/11). Sin acción manual. Detalle y causa probable en `docs/decisiones/desindexacion-2026-11.md`.
- Cambios: 5.017 universales podadas (quedan 649), legales por edición a noindex, alarma de sitio entero
  en el informe, países nuevos frenados.
- Se evalúa cada lunes en «Google, sitio entero». Valor de antes: 549 impresiones y 19 clics en 14 días
  (6/11 a 19/11). No tocar títulos de calcularya mientras tanto: sin impresiones no hay cómo medirlos.
