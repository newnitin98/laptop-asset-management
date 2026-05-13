param(
  [string]$OutputPath,
  [string]$DatabaseUrl = $env:DATABASE_URL
)

$ErrorActionPreference = "Stop"

if (-not $DatabaseUrl) {
  throw "DATABASE_URL is required. Set it in the environment or pass -DatabaseUrl."
}

$pgDumpCommand = Get-Command pg_dump -ErrorAction SilentlyContinue

if (-not $pgDumpCommand) {
  throw "pg_dump was not found on PATH. Install PostgreSQL client tools or run from an environment that provides pg_dump."
}

if (-not $OutputPath) {
  $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
  $OutputPath = Join-Path -Path (Join-Path $PSScriptRoot "..\\backups") -ChildPath "itam-$timestamp.sql"
}

$resolvedOutputPath = [System.IO.Path]::GetFullPath($OutputPath)
$outputDirectory = Split-Path -Parent $resolvedOutputPath

if (-not (Test-Path $outputDirectory)) {
  New-Item -ItemType Directory -Path $outputDirectory | Out-Null
}

Write-Host "Writing PostgreSQL backup to $resolvedOutputPath"

& $pgDumpCommand.Source "--file=$resolvedOutputPath" "--format=plain" "--no-owner" "--no-privileges" $DatabaseUrl

if ($LASTEXITCODE -ne 0) {
  throw "pg_dump failed with exit code $LASTEXITCODE."
}

Write-Host "Backup completed successfully."
