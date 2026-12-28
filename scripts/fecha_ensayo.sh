#!/usr/bin/env bash
# Fecha del ensayo del calendario (.github/workflows/ci.yml): la que se pidió o dentro de 14 días.
set -euo pipefail
FECHA="${HOY:-$(TZ=America/Argentina/Buenos_Aires date -d '+14 days' +%F)}"
if ! [[ "$FECHA" =~ ^20[0-9]{2}-[01][0-9]-[0-3][0-9]$ ]]; then echo "::error::La fecha va como AAAA-MM-DD"; exit 1; fi
{ echo "CALCULAR_HOY=$FECHA"; echo "PAISES_TOLERANTE=1"; } >> "$GITHUB_ENV"
echo "Corrido como si fuera **$FECHA**." >> "$GITHUB_STEP_SUMMARY"
