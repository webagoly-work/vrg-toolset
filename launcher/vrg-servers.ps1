# vrg-servers.ps1 - every local server of launcher\vrg-menu.json at once (the desktop VRG folder's 6 / 7 / 8).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File launcher\vrg-servers.ps1 -Do start  [-Page <file.html>] [-Open]
#   ... -Do stop     the node / cmd process listening on each server port is stopped (nothing else is touched)
#   ... -Do status   one line per server: up or down
#   ... -Do page -Page <file.html> [-Open]   writes the localhost page: every address, live up/down dots
#
# start = what START O does for one server, for all of them: a minimised console titled "VRG <port>" per server, the
# same node, script, arguments and working folder; a server already answering on its port is left alone. Batch-file
# servers (bat) are started too, unless -NoBat. Output stays ASCII (console codepage); the names come from the JSON.
param(
  [ValidateSet('start', 'stop', 'status', 'page')]
  [string]$Do = 'status',
  [string]$Page = '',
  [switch]$Open,
  [switch]$NoBat,
  [string]$Registry = (Join-Path $PSScriptRoot 'vrg-menu.json')
)
$ErrorActionPreference = 'Stop'

$Repo = Split-Path $PSScriptRoot -Parent
$Full = Split-Path $Repo -Parent
$Vrg  = Split-Path $Full -Parent
$R = Get-Content -LiteralPath $Registry -Raw -Encoding UTF8 | ConvertFrom-Json
$PathTok = [ordered]@{}; if ($R.paths) { foreach ($p in $R.paths.PSObject.Properties) { $PathTok[$p.Name] = $p.Value } }
function P([string]$s) {
  if (-not $s) { return $s }
  for ($i = 0; $i -lt 3 -and $s.Contains('{'); $i++) { foreach ($k in $PathTok.Keys) { $s = $s.Replace('{' + $k + '}', $PathTok[$k]) } }
  $s.Replace('{repo}', $Repo).Replace('{full}', $Full).Replace('{vrg}', $Vrg)
}
# no portable node next to the repo: the one on PATH (as vrg-ui.ps1 does)
if (-not (Test-Path -LiteralPath (P '{node}'))) {
  $c = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($c) { $PathTok['node'] = $c.Source }
}
function Q([string]$s) { if ($s -match '[\s"]') { '"' + $s.Replace('"', '\"') + '"' } else { $s } }
function Up($port) {
  $c = New-Object Net.Sockets.TcpClient
  try { $null = $c.ConnectAsync('127.0.0.1', [int]$port).Wait(250); $c.Connected } catch { $false } finally { $c.Close() }
}
function Url($s) { 'http://localhost:' + $s.port + $(if ($s.open) { $s.open } else { '/' }) }
function Ascii([string]$s) {                       # console lines: accents dropped, other non-ASCII to '-'
  $d = $s.Normalize([Text.NormalizationForm]::FormD)
  $b = New-Object Text.StringBuilder
  foreach ($ch in $d.ToCharArray()) {
    $cat = [Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch)
    if ($cat -eq [Globalization.UnicodeCategory]::NonSpacingMark) { continue }
    if ([int]$ch -lt 128) { [void]$b.Append($ch) } else { [void]$b.Append('-') }
  }
  $b.ToString()
}
function Say($tag, $s) { Write-Host (('{0,-8} {1,6}  {2}' -f $tag, $s.port, (Ascii $s.name))) }

function StartOne($s) {
  if (Up $s.port) { Say 'running' $s; return }
  $cwd = $(if ($s.cwd) { P $s.cwd } else { $Repo })
  if ($s.bat) {
    if ($NoBat) { Say 'skipped' $s; return }
    $f = P $s.bat
    if (-not (Test-Path -LiteralPath $f)) { Say 'MISSING' $s; return }
    Start-Process cmd.exe -ArgumentList "/c title VRG $($s.port) && call `"$f`"" -WorkingDirectory (Split-Path $f) -WindowStyle Minimized
  } else {
    $js = P $s.js; $node = P '{node}'
    if (-not (Test-Path -LiteralPath $js)) { Say 'MISSING' $s; return }
    $args2 = @(@($s.args) | Where-Object { $null -ne $_ } | ForEach-Object { Q (P $_) })
    $line = "/c title VRG $($s.port) && `"$node`" `"$js`" " + ($args2 -join ' ')
    Start-Process cmd.exe -ArgumentList $line -WorkingDirectory $cwd -WindowStyle Minimized
  }
  Say 'started' $s
}

function StopOne($s) {
  $pids = @()
  try { $pids = @(Get-NetTCPConnection -State Listen -LocalPort ([int]$s.port) -ErrorAction Stop | Select-Object -ExpandProperty OwningProcess -Unique) } catch { }
  if (-not $pids.Count) { Say 'down' $s; return }
  foreach ($id in $pids) {
    $pr = Get-Process -Id $id -ErrorAction SilentlyContinue
    if (-not $pr) { continue }
    if ($pr.ProcessName -notmatch '^(node|cmd)$') { Say ('kept:' + $pr.ProcessName) $s; continue }   # never another program
    try { Stop-Process -Id $id -Force -ErrorAction Stop; Say 'stopped' $s } catch { Say 'FAILED' $s }
  }
}

function WritePage($file) {
  $enc = { param($t) [Net.WebUtility]::HtmlEncode([string]$t) }
  $rows = foreach ($s in ($R.servers | Sort-Object { [int]$_.port })) {
    $u = Url $s
    "<li data-port=""$($s.port)""><span class=""dot""></span><a href=""$(& $enc $u)"" target=""_blank"">$(& $enc $s.name)</a><code>$(& $enc $u)</code></li>"
  }
  $html = @"
<!doctype html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>VRG localhost</title>
<style>
:root{--bg:#0b1620;--fg:#d8e6ee;--dim:#7d93a1;--up:#3fbf7f;--down:#5a6670;--line:#1d2f3c}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,Segoe UI,sans-serif}
main{max-width:860px;margin:0 auto;padding:24px 16px}
h1{font-size:20px;margin:0 0 4px}p{color:var(--dim);margin:0 0 16px}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:10px;align-items:center;padding:8px 4px;border-bottom:1px solid var(--line);flex-wrap:wrap}
a{color:var(--fg);text-decoration:none;flex:1 1 280px}a:hover{text-decoration:underline}
code{color:var(--dim);font-size:13px}.dot{width:10px;height:10px;border-radius:50%;background:var(--down);flex:none}
li.up .dot{background:var(--up)}li.down a{color:var(--dim)}
</style></head><body><main>
<h1>VRG localhost</h1>
<p>Minden helyi szerver a launcher\vrg-menu.json-b&oacute;l. Z&ouml;ld: v&aacute;laszol. Ind&iacute;t&aacute;s: a VRG mappa 6-os parancsikonja. <span id="n"></span></p>
<ul>
$($rows -join "`n")
</ul></main>
<script>
async function probe(li){const p=li.dataset.port;try{await fetch('http://localhost:'+p+'/',{mode:'no-cors',cache:'no-store'});li.className='up'}catch(e){li.className='down'}}
async function all(){const l=[...document.querySelectorAll('li')];await Promise.all(l.map(probe));document.getElementById('n').textContent=l.filter(x=>x.className==='up').length+' / '+l.length+' fut.'}
all();setInterval(all,5000);
</script></body></html>
"@
  $dir = Split-Path $file
  if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  [IO.File]::WriteAllText($file, $html, (New-Object Text.UTF8Encoding $false))
  Write-Host "page: $file"
}

switch ($Do) {
  'start'  { foreach ($s in $R.servers) { StartOne $s } }
  'stop'   { foreach ($s in $R.servers) { StopOne $s } }
  'status' { foreach ($s in $R.servers) { Say $(if (Up $s.port) { 'up' } else { 'down' }) $s } }
  'page'   { if (-not $Page) { throw '-Page <file.html> is needed' } }
}
if ($Page -and ($Do -eq 'page' -or $Do -eq 'start')) { WritePage $Page }
if ($Open -and $Page) { Start-Process $Page }
if ($Do -eq 'start' -or $Do -eq 'stop') { Write-Host ''; Write-Host 'Done. This window closes in 10 s.'; Start-Sleep -Seconds 10 }
