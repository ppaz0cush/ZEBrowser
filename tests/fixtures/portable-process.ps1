param([Parameter(Mandatory=$true)][string]$Executable, [switch]$Close, [switch]$ShortPath)
$ErrorActionPreference = 'Stop'
if ($ShortPath) {
  $directory = (New-Object -ComObject Scripting.FileSystemObject).GetFolder((Split-Path -Parent $Executable)).ShortPath
  Join-Path $directory (Split-Path -Leaf $Executable)
  exit 0
}
$Executable = (Get-Item -LiteralPath $Executable).FullName
$ids = @()
foreach ($process in @(Get-Process -Name 'ZE Browser' -ErrorAction SilentlyContinue)) {
  $path = $process.Path
  if (-not $path) { continue }
  try { $path = (Get-Item -LiteralPath $path -ErrorAction Stop).FullName }
  catch [Management.Automation.ItemNotFoundException] {
    if ($process.HasExited) { continue }
    throw
  }
  if ($path.Equals($Executable, [StringComparison]::OrdinalIgnoreCase)) {
    $ids += $process.Id
    if ($Close -and $process.MainWindowHandle -ne 0) {
      $process.CloseMainWindow() | Out-Null
      if (-not $process.WaitForExit(20000)) { throw 'The disposable application did not close.' }
    }
  }
}
ConvertTo-Json -InputObject @($ids) -Compress
