# Levél: show a letter card in this terminal.  .\card.ps1 <file> [--crt[=green]] [--plain] [--width N]
# Uses the portable Node beside the repository (Full\tools\node), else the node on PATH. ASCII only.
$node = Join-Path $PSScriptRoot '..\..\..\tools\node\node.exe'
if (-not (Test-Path $node)) { $node = 'node' }
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
& $node (Join-Path $PSScriptRoot 'card.js') show @args
exit $LASTEXITCODE
