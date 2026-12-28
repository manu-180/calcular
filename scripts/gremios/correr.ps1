# ASCII-only a proposito: PS 5.1 sin BOM rompe el parseo con acentos.
# Lo corre la tarea "Calcular-Gremios" desde una copia fuera del worktree (registrar-tarea.ps1).
param([Parameter(Mandatory = $true)][string]$Repo, [Parameter(Mandatory = $true)][string]$Arbol, [switch]$Publicar)

$BASE = Join-Path $env:LOCALAPPDATA "calcular-gremios"
New-Item -ItemType Directory -Force $BASE | Out-Null
$LOG = Join-Path $BASE "tarea.log"
function L($m) { Add-Content -Path $LOG -Value ("[{0}] {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $m) -Encoding UTF8 }

git -C $Repo fetch -q origin main
if (-not (Test-Path $Arbol)) { git -C $Repo worktree add -q --detach $Arbol origin/main }
if (-not (Test-Path (Join-Path $Arbol ".git"))) { L "no hay worktree en $Arbol"; exit 1 }
Set-Location $Arbol
git checkout -q --detach -f origin/main
if ($LASTEXITCODE -ne 0) { L "git checkout fallo"; exit 1 }
Copy-Item (Join-Path $Arbol "scripts\gremios\correr.ps1") (Join-Path $BASE "correr.ps1") -Force -ErrorAction SilentlyContinue

$extra = @()
if ($Publicar) { $extra = @("--publicar") }
node scripts/gremios/cargar.mjs @extra | Out-Null
$codigo = $LASTEXITCODE
L "cargar.mjs exit=$codigo (detalle en cargar.log)"
exit $codigo
