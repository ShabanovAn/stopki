# Проверяет восстановление из последнего дампа в отдельную БД stopki_restore.
# Запуск: powershell -ExecutionPolicy Bypass -File scripts/restore-test.ps1
$ErrorActionPreference = 'Continue'

$backupDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'backups'
$latest = Get-ChildItem $backupDir -Filter 'stopki-*.dump' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $latest) {
    throw 'Нет дампов в backups/, сначала запустите scripts/backup.ps1'
}

Write-Host "Восстанавливаю из $($latest.FullName)"

docker exec stopki-postgres psql -U stopki -d postgres -c "drop database if exists stopki_restore with (force);" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Не удалось удалить старую stopki_restore' }

docker exec stopki-postgres psql -U stopki -d postgres -c "create database stopki_restore;" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Не удалось создать stopki_restore' }

docker cp $latest.FullName "stopki-postgres:/tmp/restore.dump" | Out-Null
docker exec stopki-postgres pg_restore -U stopki -d stopki_restore --no-owner --no-privileges /tmp/restore.dump 2>$null
if ($LASTEXITCODE -ne 0) { throw 'pg_restore завершился с ошибкой' }
docker exec stopki-postgres rm -f /tmp/restore.dump | Out-Null

$counts = docker exec stopki-postgres psql -U stopki -d stopki_restore -tAc "select 'users=' || count(*) from users union all select 'jobs=' || count(*) from jobs union all select 'sources=' || count(*) from sources union all select 'applications=' || count(*) from applications;"
Write-Host 'Содержимое восстановленной БД:'
$counts | ForEach-Object { Write-Host "  $_" }

$jobs = docker exec stopki-postgres psql -U stopki -d stopki_restore -tAc "select count(*) from jobs;"
if ([int]$jobs -le 0) {
    throw 'В восстановленной БД нет вакансий — проверка не пройдена'
}

docker exec stopki-postgres psql -U stopki -d postgres -c "drop database if exists stopki_restore with (force);" 2>$null | Out-Null
Write-Host 'Restore-тест пройден, временная БД удалена'
