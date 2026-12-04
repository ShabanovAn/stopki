# Делает дамп базы в backups/stopki-<timestamp>.dump.
# Запуск: powershell -ExecutionPolicy Bypass -File scripts/backup.ps1
$ErrorActionPreference = 'Stop'

$backupDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'backups'
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null

$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dumpName = "stopki-$timestamp.dump"
$target = Join-Path $backupDir $dumpName

docker exec stopki-postgres pg_dump -U stopki -Fc -f /tmp/stopki.dump stopki
if ($LASTEXITCODE -ne 0) {
    throw 'pg_dump завершился с ошибкой'
}

docker cp "stopki-postgres:/tmp/stopki.dump" $target
docker exec stopki-postgres rm -f /tmp/stopki.dump | Out-Null

$size = (Get-Item $target).Length
Write-Host "Backup готов: $target ($([math]::Round($size / 1KB, 1)) KB)"
