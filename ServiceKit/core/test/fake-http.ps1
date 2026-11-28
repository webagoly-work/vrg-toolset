# A tiny local HTTP server for the ServiceKit download tests. Loopback only (127.0.0.1), never the internet.
#   powershell -File fake-http.ps1 -Root <dir> -PortFile <file> -LogFile <file>
# Writes its port to -PortFile once listening; appends "METHOD PATH RANGE" per request to -LogFile; GET /stop ends it.
# Routes (the rest of the path names a file under -Root):
#   /f/<file>        the file; HEAD, Range (206) supported; strong ETag, If-Range honoured (mismatch = full 200)
#   /404/<any>       404 Not Found
#   /500/<any>       500 Internal Server Error, always
#   /flaky/<file>    503 on the first request for that path, then the file
#   /partial/<file>  a GET without Range announces the full length, sends half and closes; a Range GET gets the rest (206)
#   /slow/<file>     the file in 4 KB chunks with a short pause between them
#   /html/<any>      200 text/html page (a "download page" where a binary was expected)
param([string]$Root, [string]$PortFile, [string]$LogFile, [int]$Port = 0)

$ErrorActionPreference = 'Stop'
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()
$p = ([System.Net.IPEndPoint]$listener.LocalEndpoint).Port
[IO.File]::WriteAllText($PortFile, [string]$p)
$seen = @{}

function Send-Head($Stream, [int]$Code, [string]$Text, $Headers) {
    $h = "HTTP/1.1 $Code $Text`r`n"
    foreach ($k in $Headers.Keys) { $h += "${k}: $($Headers[$k])`r`n" }
    $h += "Connection: close`r`n`r`n"
    $b = [Text.Encoding]::ASCII.GetBytes($h)
    $Stream.Write($b, 0, $b.Length)
}

function Send-Text($Stream, [int]$Code, [string]$Text, [string]$Body, [string]$Type, [bool]$Head) {
    $b = [Text.Encoding]::UTF8.GetBytes($Body)
    Send-Head $Stream $Code $Text @{ 'Content-Type' = $Type; 'Content-Length' = $b.Length }
    if (-not $Head) { $Stream.Write($b, 0, $b.Length) }
}

$running = $true
while ($running) {
    $client = $listener.AcceptTcpClient()
    try {
        $client.ReceiveTimeout = 10000
        $ns = $client.GetStream()
        $rd = New-Object IO.StreamReader($ns, [Text.Encoding]::ASCII)
        $line = $rd.ReadLine()
        if (-not $line) { continue }
        $parts = $line.Split(' ')
        $method = $parts[0]; $path = [Uri]::UnescapeDataString($parts[1])
        $range = ''; $ifRange = ''
        while ($true) {
            $hl = $rd.ReadLine(); if (-not $hl) { break }
            if ($hl -match '^Range:\s*(.+)$') { $range = $matches[1].Trim() }
            if ($hl -match '^If-Range:\s*(.+)$') { $ifRange = $matches[1].Trim() }
        }
        $ir = ''; if ($ifRange) { $ir = ' if-range=' + $ifRange }
        [IO.File]::AppendAllText($LogFile, ($method + ' ' + $path + ' ' + $range + $ir + "`r`n"))
        $head = ($method -eq 'HEAD')
        $m = [regex]::Match($path, '^/([^/]+)/(.*)$')
        $route = ''; $rest = ''
        if ($m.Success) { $route = $m.Groups[1].Value; $rest = $m.Groups[2].Value }
        if ($path -eq '/stop') { Send-Text $ns 200 'OK' 'bye' 'text/plain' $false; $running = $false; continue }
        # (if/elseif, not switch: 'continue' inside a switch would not reach the while loop)
        if ($route -eq '404') { Send-Text $ns 404 'Not Found' '<html><body>not here</body></html>' 'text/html' $head; continue }
        if ($route -eq '500') { Send-Text $ns 500 'Internal Server Error' 'boom' 'text/plain' $head; continue }
        if ($route -eq 'html') { Send-Text $ns 200 'OK' "<!DOCTYPE html>`n<html><head><title>Download</title></head><body>Click here</body></html>" 'text/html' $head; continue }
        if ($route -eq 'flaky' -and -not $head) {
            if (-not $seen.ContainsKey($path)) { $seen[$path] = 1; Send-Text $ns 503 'Service Unavailable' 'later' 'text/plain' $false; continue }
        }
        $file = Join-Path $Root ($rest.Replace('/', '\'))
        if (-not ($route -eq 'f' -or $route -eq 'flaky' -or $route -eq 'partial' -or $route -eq 'slow') -or -not (Test-Path -LiteralPath $file)) {
            Send-Text $ns 404 'Not Found' 'no such file' 'text/plain' $head; continue
        }
        $bytes = [IO.File]::ReadAllBytes($file)
        $len = $bytes.Length
        # Strong ETag from length + write time; an If-Range that does not match it turns a Range GET into a full 200.
        $etag = '"' + $len + '-' + (Get-Item -LiteralPath $file).LastWriteTimeUtc.Ticks + '"'
        if ($ifRange -and $ifRange -ne $etag) { $range = '' }
        $start = 0; $end = $len - 1
        $rm = [regex]::Match($range, 'bytes=(\d+)-(\d*)')
        if ($rm.Success) {
            $start = [int]$rm.Groups[1].Value
            if ($rm.Groups[2].Value) { $end = [Math]::Min([int]$rm.Groups[2].Value, $len - 1) }
            if ($start -ge $len) { Send-Head $ns 416 'Range Not Satisfiable' @{ 'Content-Range' = "bytes */$len"; 'Content-Length' = 0 }; continue }
            Send-Head $ns 206 'Partial Content' @{ 'Content-Type' = 'application/octet-stream'; 'Content-Length' = ($end - $start + 1); 'Content-Range' = "bytes $start-$end/$len"; 'Accept-Ranges' = 'bytes'; 'ETag' = $etag }
        } else {
            Send-Head $ns 200 'OK' @{ 'Content-Type' = 'application/octet-stream'; 'Content-Length' = $len; 'Accept-Ranges' = 'bytes'; 'ETag' = $etag }
        }
        if ($head) { continue }
        $count = $end - $start + 1
        if ($route -eq 'partial' -and -not $rm.Success) { $count = [int]($len / 2) }
        if ($route -eq 'slow') {
            $o = $start
            while ($o -lt $start + $count) { $n = [Math]::Min(4096, $start + $count - $o); $ns.Write($bytes, $o, $n); $ns.Flush(); $o += $n; Start-Sleep -Milliseconds 5 }
        } else { $ns.Write($bytes, $start, $count) }
        $ns.Flush()
    } catch {
        try { [IO.File]::AppendAllText($LogFile, ('ERR ' + $_.Exception.Message + "`r`n")) } catch { }
    } finally {
        try { $client.Close() } catch { }
    }
}
$listener.Stop()
