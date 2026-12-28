# ASCII-only. Registra la tarea diaria que carga los acuerdos de gremios. Re-ejecutable.
# Sin -Publicar deja un PR y no lo mergea.
param([string]$Arbol = "", [string]$Hora = "17:00", [switch]$Publicar)

$comun = git -C $PSScriptRoot rev-parse --path-format=absolute --git-common-dir
$repo = (Split-Path $comun) -replace "/", "\"
if (-not $Arbol) { $Arbol = "$repo-gremios" }
# Fuera de %LOCALAPPDATA%: lo que la app de Claude escribe ahi no lo ve Windows, y la tarea no arranca.
$base = Join-Path $env:USERPROFILE ".calcular-gremios"
New-Item -ItemType Directory -Force $base | Out-Null
$boot = Join-Path $base "correr.ps1"
Copy-Item (Join-Path $PSScriptRoot "correr.ps1") $boot -Force

$fin = ""
if ($Publicar) { $fin = " -Publicar" }
# conhost --headless: powershell.exe directo dibuja una consola y roba el foco aunque lleve -WindowStyle Hidden.
$accion  = New-ScheduledTaskAction -Execute "conhost.exe" -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$boot`" -Repo `"$repo`" -Arbol `"$Arbol`"$fin"
$disparo = New-ScheduledTaskTrigger -Daily -At $Hora
$ajustes = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Hours 5) -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName "Calcular-Gremios" -Action $accion -Trigger $disparo -Settings $ajustes -RunLevel Limited -Force | Out-Null
Write-Host "Tarea Calcular-Gremios registrada ($Hora) -> $Arbol$fin"
