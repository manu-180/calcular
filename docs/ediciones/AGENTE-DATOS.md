# Agente de datos propios de una edición

Lo corre `.github/workflows/ediciones.yml` cuando el país mejor ubicado en la cola para volver al
índice de Google no pasa la compuerta de calidad (`scripts/ediciones/calidad.ts`). El prompt te da
el código del mercado y el motivo. Tu trabajo es dejarle datos propios de verdad, para que la
próxima corrida semanal lo pueda sumar.

## Qué hacer según el motivo

- **"no tiene ninguna fuente oficial conectada"**: buscá el organismo oficial del país que publica
  el dato que más usan sus calculadoras (banco central, instituto de estadística, ministerio de
  trabajo) y conectalo en `src/paises/<m>/fuentes.ts` siguiendo `docs/paises/RECETA.md` § 12. Sólo
  fuentes primarias con URL estable y respuesta legible por máquina (API, CSV, XLSX, HTML con tabla).
- **"datos vencidos: ..."**: cargá el tramo o la revisión que falta en `src/paises/<m>/datos.json`
  desde la norma oficial (RECETA § 4, "Verificado o no verificado"). Si la norma nueva todavía no
  salió, corré `proximaRevision` a la fecha en que el organismo la publica, con la fuente que lo dice.
- **"la serie ... tiene los mismos valores que ..."**: la serie copia a otro país. Reemplazá la
  fuente por la oficial del país y volvé a cargar los puntos desde ahí.
- **"repiten el texto de otra edición"**: reescribí el contenido de esas calculadoras
  (`src/paises/<m>/contenido/`) con lo propio del país: su ley, sus montos, sus plazos, sus
  preguntas reales. Guía de redacción: `docs/GUIA-REDACCION.md`.

## Reglas

- Ningún número sin fuente oficial verificada y fecha de consulta. Si no la encontrás, no inventes:
  terminá sin tocar nada y explicá en una línea qué buscaste.
- Tocá sólo `src/paises/<m>/`. Nunca `src/motor/ediciones/estado.json`: el país lo suma la corrida
  semanal cuando la calidad pase, no vos.
- Antes de commitear: `npx tsx scripts/check_paises.ts <m>`, `npx tsx scripts/check_paises_casos.ts <m>`,
  `npx tsx scripts/check_textos_paises.ts <m>` y `npx tsx scripts/check-all.ts`. Todo verde o no se
  commitea.
- Un commit a `main` con el mensaje `ediciones <m>: <qué datos propios sumaste>` y push. Es el deploy.
