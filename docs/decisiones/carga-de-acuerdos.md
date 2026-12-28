# Los acuerdos de gremios se cargan solos (28/12/2026)

Pedido de Manuel: el acuerdo de Comercio del 27/10 estuvo ocho semanas sin cargar. `datos-vivos` avisaba, pero cargarlo era a
mano. Corre en su PC y no en GitHub Actions porque leer los PDF, casi todos escaneados, necesita una sesión de Claude.

Tarea de Windows «Calcular-Gremios», todos los días a las 17:00 (`scripts/gremios/registrar-tarea.ps1`), en un worktree propio:

1. `rastrearGremios` busca PDF nuevos de Comercio, UOCRA y Camioneros. Sin novedades termina ahí y no usa Claude.
2. Baja los PDF y pasa cada página a imagen.
3. Una lectura a ciegas transcribe la tabla sin ver el repo (`LEER.md`). Otra carga los datos (`CARGAR.md`), sin consola ni red.
4. `controles.mjs` exige que las dos coincidan celda por celda, que no haya saltos raros ni meses borrados y que sólo hayan
   cambiado los archivos de escalas. Si falla, hay una segunda vuelta sin decirle los valores de la otra lectura.
   Sólo puede editar esos archivos, leer el repo y los PDF, y agregar datos: si lo agregado parece código, se descarta.
5. Comprueba que las planillas salgan bien (las que se venden las arma cada build) y abre un PR. Con `-Publicar` lo mergea si el CI da verde. Si algo no coincide, el PR queda como
   «Revisar a mano» y no se publica.

Dos intentos por acuerdo. El registro está en `%USERPROFILE%\.calcular-gremios\cargar.log`. Para frenarla:
`Disable-ScheduledTask -TaskName Calcular-Gremios`. Si la sesión de Claude vence, no carga nada y el aviso de `datos-vivos`
(issue y corrida en rojo) sigue funcionando.

Cada publicación es un deploy aparte: es la excepción a juntar todo de noche (`costo-vercel.md`), y son pocas por año.
