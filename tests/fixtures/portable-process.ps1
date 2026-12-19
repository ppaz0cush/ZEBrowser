param([Parameter(Mandatory=$true)][string]$Executable, [switch]$Close)
$ErrorActionPreference = 'Stop'
$ids = @()
foreach ($process in @(Get-Process -Name 'ZE Browser' -ErrorAction SilentlyContinue)) {
  if ($process.Path -and $process.Path.Equals($Executable, [StringComparison]::OrdinalIgnoreCase)) {
    $ids += $process.Id
    if ($Close -and $process.MainWindowHandle -ne 0) {
      $process.CloseMainWindow() | Out-Null
      if (-not $process.WaitForExit(20000)) { throw 'The disposable application did not close.' }
    }
  }
}
ConvertTo-Json -InputObject @($ids) -Compress
