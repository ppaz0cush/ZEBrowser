<#
  Updates this portable ZE Browser folder from a newer portable ZIP.
  - The "data" folder (accounts, settings, logins) is never touched.
  - The previous program files are kept in "app.previous" until the next update.
  - If anything fails, the previous version is restored.
#>
param([string]$ZipPath)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$app = Join-Path $root 'app'
$previous = Join-Path $root 'app.previous'
$exe = Join-Path $app 'ZE Browser.exe'

function Fail([string]$message) { Write-Host "`nUpdate not done: $message" -ForegroundColor Red; exit 1 }

if (-not $ZipPath) {
  Add-Type -AssemblyName System.Windows.Forms
  $dialog = New-Object System.Windows.Forms.OpenFileDialog
  $dialog.Title = 'Choose the new ZE Browser portable ZIP'
  $dialog.Filter = 'ZE Browser portable (*.zip)|*.zip'
  if ($dialog.ShowDialog() -ne 'OK') { Fail 'no file was chosen.' }
  $ZipPath = $dialog.FileName
}
if (-not (Test-Path -LiteralPath $ZipPath -PathType Leaf)) { Fail "file not found: $ZipPath" }

$running = Get-Process -Name 'ZE Browser' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($app, [StringComparison]::OrdinalIgnoreCase) }
if ($running) { Fail 'ZE Browser is still running. Close it and run Update.bat again.' }

$temp = Join-Path ([IO.Path]::GetTempPath()) ("ze-update-" + [Guid]::NewGuid())
try {
  Write-Host "Extracting $ZipPath ..."
  Expand-Archive -LiteralPath $ZipPath -DestinationPath $temp
  $newRoot = Join-Path $temp 'ZE Browser'
  $newApp = Join-Path $newRoot 'app'
  if (-not (Test-Path -LiteralPath (Join-Path $newApp 'ZE Browser.exe'))) { Fail 'this ZIP is not a ZE Browser portable package.' }
  $newVersion = (Get-Content -LiteralPath (Join-Path $newRoot 'VERSION.txt') -ErrorAction SilentlyContinue | Select-Object -First 1)
  $oldVersion = (Get-Content -LiteralPath (Join-Path $root 'VERSION.txt') -ErrorAction SilentlyContinue | Select-Object -First 1)

  if (Test-Path -LiteralPath $previous) { Remove-Item -LiteralPath $previous -Recurse -Force }
  Rename-Item -LiteralPath $app -NewName 'app.previous'
  try {
    Move-Item -LiteralPath $newApp -Destination $app
    foreach ($file in 'Start.bat', 'Update.bat', 'README.txt', 'VERSION.txt') {
      $source = Join-Path $newRoot $file
      if (Test-Path -LiteralPath $source) { Copy-Item -LiteralPath $source -Destination (Join-Path $root $file) -Force }
    }
    Copy-Item -LiteralPath (Join-Path $newRoot 'tools\update.ps1') -Destination (Join-Path $root 'tools\update.ps1.new') -Force
  } catch {
    if (Test-Path -LiteralPath $app) { Remove-Item -LiteralPath $app -Recurse -Force }
    Rename-Item -LiteralPath $previous -NewName 'app'
    throw
  }
  Write-Host "`nZE Browser updated from $oldVersion to $newVersion. Your data folder was not changed." -ForegroundColor Green
  Write-Host "The previous version is kept in 'app.previous' until the next update."
} catch {
  Fail $_.Exception.Message
} finally {
  if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue }
}
# Replace this script last (it is running).
$pending = Join-Path $root 'tools\update.ps1.new'
if (Test-Path -LiteralPath $pending) { Start-Process -WindowStyle Hidden powershell -ArgumentList '-NoProfile', '-Command', "Start-Sleep 2; Move-Item -Force -LiteralPath '$pending' -Destination '$($PSCommandPath)'" }
