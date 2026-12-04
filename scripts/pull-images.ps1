# Скачивает образы для инфраструктуры Stopki.
# Docker Hub из этой сети отдаёт манифесты с ошибкой TLS/EOF, поэтому
# используется публичное зеркало mirror.gcr.io с локальным перетегированием.
# Если Docker Hub у вас работает — можно просто: docker pull postgres:16-alpine

$ErrorActionPreference = 'Stop'

$images = @(
  @{ Source = 'mirror.gcr.io/library/postgres:16-alpine'; Target = 'postgres:16-alpine' },
  @{ Source = 'mirror.gcr.io/library/redis:7-alpine';    Target = 'redis:7-alpine' }
)

foreach ($image in $images) {
  $existing = docker images --format '{{.Repository}}:{{.Tag}}' | Where-Object { $_ -eq $image.Target }
  if ($existing) {
    Write-Host "Уже есть: $($image.Target)"
    continue
  }

  Write-Host "Тяну $($image.Source)..."
  docker pull $image.Source
  docker tag $image.Source $image.Target
  Write-Host "Готово: $($image.Target)"
}

# MinIO (профиль files) в этом зеркале недоступен. Когда понадобится хранилище
# резюме — скачайте официальный сервер с https://dl.min.io/server/minio/release/windows-amd64/minio.exe
# или запустите контейнер с доступным реестром.
Write-Host ''
Write-Host 'Инфраструктура готова. Запуск: docker compose -f infra/docker-compose.yml up -d'
