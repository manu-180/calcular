---
paths:
  - "src/data/**"
  - "src/paises/*/series.json"
  - "src/paises/*/datos.json"
  - "src/paises/*/fuentes.ts"
  - "src/lib/datos-vivos/**"
  - "src/motor/vigencia.ts"
  - "src/motor/validar.ts"
  - "scripts/datos-vivos/**"
  - "scripts/datos-paises/**"
  - "scripts/vigia/**"
---

# Datos vivos: se actualizan solos y nada se cae (2026-11-30, Manuel)

Manuel: "el sistema de calcular tiene que estar preparado para poder actualizar los datos
automaticamente siempre que se actualiza un dato de lo que sea. el programa tiene que ser robusto y
capaz de actualizarse y seguir adelante".

## El invariante

Ningún dato nuevo se publica sin las cuatro cosas:

1. **Fuente oficial** con URL, y **fuente de respaldo** distinta (otra API, la planilla del
   organismo, el Boletín Oficial).
2. **Detector**: un paso de datos-vivos (calcular.ar) o un detector en `src/paises/<m>/fuentes.ts`
   (calcularya) que lo trae solo, buscándolo cerca de su fecha de publicación, no por fuerza bruta.
3. **Validación**: rango razonable, salto contra el anterior y, si hay respaldo, coincidencia con él.
4. **Entrada en el inventario**: `src/lib/datos-vivos/inventario.ts` (calcular.ar) con fuente,
   respaldo y cadencia. Lo exige `scripts/check_inventario_datos.ts`.

## Seguir adelante

- **Una fuente atrasada no frena nada.** La serie sigue con su último dato hasta el doble de su
  antigüedad (`FACTOR_ATRASO`, `src/motor/vigencia.ts`) y el sello muestra su fecha. `validarPais`
  frena sólo datos rotos o normas vencidas, nunca un deploy por un atraso (30/11: el IPC de seis
  países iba a dejar rojo todo calcular el 1/12).
- **Un detector que devuelve vacío con el dato publicado es un detector roto**, no una fuente
  atrasada: se arregla con un test que tenga el HTML o el archivo nuevo (30/11: el NBS de Tanzania
  cambió la portada y `check_tz_nbs.ts` lo fija). Si la principal no se puede leer, el respaldo.
- La API secundaria se atrasa más que el organismo: la canasta de datos.gob.ar seguía en septiembre
  con octubre publicado en la planilla del INDEC. El respaldo se usa sólo si coincide con la
  principal en los meses que comparten (`scripts/canasta_indec.ts`).

## Se ve

`/dashboard/frescura` lista cada dato de calcular.ar: al día, por vencer, esperando a la fuente o
atrasado, con fuente y respaldo. La foto la guarda cada corrida de datos-vivos en `ca_frescura`. Las
series atrasadas de calcularya las anota en Kairo la corrida semanal de `ediciones.yml`.
