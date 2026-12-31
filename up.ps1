# Somnus Plot in one command:  .\up.ps1 [DIR] [--view NAME] [--no-run] [--offline] [--kit DIR]
# Uses the machine's Node 22+ if there is one; otherwise bootstrap\plot.ps1 fetches the pinned
# build into this folder's .grave\host. Then `plot up` does the rest.
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$node = $env:PLOT_NODE
if (-not $node) {
  $found = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) {
    & $found.Source -e "process.exit(process.versions.node.split('.')[0] >= 22 ? 0 : 1)"
    if ($LASTEXITCODE -eq 0) { $node = $found.Source }
  }
}
if (-not $node) {
  $previous = $env:PLOT_ROOT
  $env:PLOT_ROOT = $here
  $node = & (Join-Path $here 'bootstrap\plot.ps1') --node-path
  $env:PLOT_ROOT = $previous
  if (-not $node) { exit 1 }
}
$env:PATH = (Split-Path -Parent $node) + [IO.Path]::PathSeparator + $env:PATH
& $node (Join-Path $here 'adapters/cli/plot.mjs') up @args
exit $LASTEXITCODE
