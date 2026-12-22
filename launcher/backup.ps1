<#
  backup.ps1 - the BACKUP menu's work, dot-sourced by vrg-ui.ps1 (and test\backup-selftest.ps1 against
  throwaway folders). No screens here, only data; vrg-ui.ps1 draws it. Settings: vrg-menu.json "backup".

    BkSync         git push --all/--tags to each repo's bare backup (created on first use, never --force)
                   + the work folders copied into Backup\code\work. Nothing is ever lost: a file the
                   backup would overwrite or drop is moved to Backup\archive\sync\<stamp>\ first.
                   Writes Backup\logs\sync-<stamp>.json and the SHA-256 manifest.
    BkIntegrity    git fsck on the bare repos + every backed-up file re-hashed against the manifest,
                   + what changed in the work folders since the last sync.
    BkLastReport   the newest sync log.
    BkVersions / BkRestore   one file or folder back from the backup or an archived version; the current
                   copy is saved to Backup\archive\restore\<stamp>\ first. Overwrites, never deletes.
    BkInstallers   every tools\ and programs\ folder has an installer in Backup\installers.
    BkOffsite      a copy off this PC, into OneDrive (backup.offsite.dest): one git bundle per repo and one
                   zip per work folder, made only when it changed since the last run. The newest `keep`
                   copies stay; offsite.json lists them with their SHA-256. Built in %TEMP%, then moved in,
                   so OneDrive never uploads a half-written file.

  Needs $GitExe and P (token resolver) from vrg-ui.ps1, or $BkOverride for tests. ASCII, as vrg-ui.ps1.
#>

function BkCfg {
  $b = $R.backup
  # a work folder is a name under `from`, or { name, path, optional }: one that lives elsewhere; optional = it may not exist yet
  $own = @($b.folders | Where-Object { $_ -isnot [string] }); $at = @{}; foreach ($o in $own) { $at[$o.name] = P $o.path }
  $c = [pscustomobject]@{
    full      = P $b.from;  dest = P $b.dest;  archive = P $b.archive;  logs = P $b.logs;  installers = P $b.installers
    folders   = @($b.folders | ForEach-Object { if ($_ -is [string]) { $_ } else { $_.name } });  at = $at;  optional = @($own | Where-Object { $_.optional } | ForEach-Object { $_.name });  repos = @($b.repos | ForEach-Object { [pscustomobject]@{ name = $_.name; path = P $_.path; bare = P $_.bare } })
    xd        = @($b.excludeDirs);  xf = @($b.excludeFiles);  rules = @($b.installerRules)
    offsite   = $(if ($b.offsite) { P $b.offsite.dest } else { '' });  keep = $(if ($b.offsite.keep) { [int]$b.offsite.keep } else { 3 })
  }
  if ($BkOverride) { foreach ($k in $BkOverride.Keys) { $c.$k = $BkOverride[$k] } }
  $c
}
function BkSrc($c, $name) { if ($c.at.ContainsKey($name)) { $c.at[$name] } else { Join-Path $c.full $name } }   # where a work folder really is
function BkLong([string]$p) { if ($p.StartsWith('\\?\')) { $p } else { '\\?\' + $p } }   # paths past 260 characters
function BkStamp { (Get-Date).ToString('yyyyMMdd-HHmmss') }
function BkPats($list) { @($list | ForEach-Object { New-Object Management.Automation.WildcardPattern $_, 'IgnoreCase' }) }
function BkHit($name, $pats) { foreach ($p in $pats) { if ($p.IsMatch($name)) { return $true } }; $false }

# rel path -> size + UTC write time; excluded folders and files skipped, junctions never followed
function BkWalk($root, $xd, $xf) {
  $map = @{}
  $lr = BkLong $root
  if (-not [IO.Directory]::Exists($lr)) { return $map }
  $pd = BkPats $xd; $pf = BkPats $xf
  $cut = $lr.TrimEnd('\').Length + 1
  $stack = New-Object Collections.Stack; $stack.Push((New-Object IO.DirectoryInfo $lr))
  while ($stack.Count) {
    foreach ($e in $stack.Pop().EnumerateFileSystemInfos()) {
      if ($e -is [IO.DirectoryInfo]) {
        if (($e.Attributes -band [IO.FileAttributes]::ReparsePoint) -or (BkHit $e.Name $pd)) { continue }
        $stack.Push($e)
      } elseif (-not (BkHit $e.Name $pf)) {
        $map[$e.FullName.Substring($cut)] = [pscustomobject]@{ len = $e.Length; t = $e.LastWriteTimeUtc.Ticks }
      }
    }
  }
  $map
}
# what a mirror of $src onto $dst would do; same size and write time within 2 s = unchanged
function BkDiff($src, $dst) {
  $new = @(); $changed = @(); $extra = @()
  foreach ($k in $src.Keys) {
    if (-not $dst.ContainsKey($k)) { $new += $k; continue }
    $a = $src[$k]; $b = $dst[$k]
    if ($a.len -ne $b.len -or [Math]::Abs($a.t - $b.t) -gt 20000000) { $changed += $k }
  }
  foreach ($k in $dst.Keys) { if (-not $src.ContainsKey($k)) { $extra += $k } }
  [pscustomobject]@{ new = $new; changed = $changed; extra = $extra }
}
function BkMove($from, $to) {
  [void][IO.Directory]::CreateDirectory((BkLong (Split-Path $to)))
  [IO.File]::Move((BkLong $from), (BkLong $to))
}
function BkHash($file) {
  $sha = [Security.Cryptography.SHA256]::Create()
  $s = [IO.File]::OpenRead((BkLong $file))
  try { -join ($sha.ComputeHash($s) | ForEach-Object { $_.ToString('x2') }) } finally { $s.Dispose(); $sha.Dispose() }
}
function BkRobocopy($src, $dst, $c, [switch]$Mirror) {
  $a = @($src, $dst, $(if ($Mirror) { '/MIR' } else { '/E' }), '/XJ', '/COPY:DAT', '/DCOPY:T', '/R:1', '/W:1', '/NP', '/NFL', '/NDL', '/NJH', '/NJS')
  if ($c.xd.Count) { $a += '/XD'; $a += $c.xd }
  if ($c.xf.Count) { $a += '/XF'; $a += $c.xf }
  $ErrorActionPreference = 'Continue'
  $out = @(& robocopy.exe @a 2>&1 | ForEach-Object { "$_" })
  [pscustomobject]@{ code = $LASTEXITCODE; out = $out }     # robocopy: 0-7 = fine, 8+ = something failed
}

# ------------------------------------------------------------------ manifest (hash, size, time, path; tab-separated)
function BkManifestFile($c) { Join-Path $c.logs 'manifest.tsv' }
function BkReadManifest($c) {
  $m = @{}; $f = BkManifestFile $c
  if (Test-Path -LiteralPath $f) {
    foreach ($l in [IO.File]::ReadAllLines($f)) { $p = $l.Split("`t"); if ($p.Count -eq 4) { $m[$p[3]] = [pscustomobject]@{ hash = $p[0]; len = [long]$p[1]; t = [long]$p[2] } } }
  }
  $m
}
function BkWriteManifest($c) {                   # re-hashes only files whose size or time changed
  $old = BkReadManifest $c; $lines = New-Object Collections.Generic.List[string]; $hashed = 0
  foreach ($name in $c.folders) {
    $map = BkWalk (Join-Path $c.dest $name) @() @()
    foreach ($rel in ($map.Keys | Sort-Object)) {
      $key = "$name\$rel"; $e = $map[$rel]; $o = $old[$key]
      $h = $(if ($o -and $o.len -eq $e.len -and $o.t -eq $e.t) { $o.hash } else { $hashed++; BkHash (Join-Path $c.dest $key) })
      $lines.Add("$h`t$($e.len)`t$($e.t)`t$key")
    }
  }
  [void][IO.Directory]::CreateDirectory($c.logs)
  [IO.File]::WriteAllLines((BkManifestFile $c), $lines, (New-Object Text.UTF8Encoding $false))
  [pscustomobject]@{ files = $lines.Count; hashed = $hashed }
}

# ------------------------------------------------------------------ git: bare backup repos
function BkGit($dir, [string[]]$a) {
  $ErrorActionPreference = 'Continue'
  $out = @(& $GitExe -C $dir @a 2>&1 | ForEach-Object { "$_" })
  [pscustomobject]@{ code = $LASTEXITCODE; out = $out }
}
function BkSameDir($a, $b) { ($a -replace '[\\/]+', '\').TrimEnd('\') -ieq ($b -replace '[\\/]+', '\').TrimEnd('\') }
function BkPushRepo($r) {
  $res = [pscustomobject]@{ name = $r.name; ok = $false; created = $false; rejected = @(); error = ''; log = @() }
  if (-not (Test-Path -LiteralPath (Join-Path $r.path '.git'))) { $res.error = 'nogit'; return $res }
  if (-not (Test-Path -LiteralPath (Join-Path $r.bare 'HEAD'))) {
    [void][IO.Directory]::CreateDirectory($r.bare)
    $head = [string](BkGit $r.path @('rev-parse', '--abbrev-ref', 'HEAD')).out   # HEAD = the repo's branch, so clones check it out
    $i = BkGit $r.bare @('init', '-q', '--bare', '-b', $(if ($head -and $head -ne 'HEAD') { $head } else { 'main' })); $res.log += $i.out
    if ($i.code) { $res.error = 'init'; return $res }
    $res.created = $true
  }
  $url = [string](BkGit $r.path @('remote', 'get-url', 'backup')).out
  if (-not $url -or $url -match '^(error|fatal)') { $null = BkGit $r.path @('remote', 'add', 'backup', $r.bare.Replace('\', '/')) }
  elseif (-not (BkSameDir $url $r.bare)) { $res.error = 'remote'; $res.log += "backup = $url"; return $res }   # someone else's target: leave it
  foreach ($what in '--all', '--tags') {
    $p = BkGit $r.path @('push', '--porcelain', 'backup', $what); $res.log += $p.out
    foreach ($l in $p.out) { if ($l -match '^!\s+(\S+):') { $res.rejected += $Matches[1] } }
    if ($p.code -and -not $res.rejected.Count) { $res.error = 'push'; return $res }
  }
  $res.ok = -not $res.rejected.Count
  if (-not $res.ok) { $res.error = 'rejected' }
  $res
}

# ------------------------------------------------------------------ sync
function BkSyncFolder($c, $name, $stamp) {
  $src = BkSrc $c $name; $dst = Join-Path $c.dest $name
  $res = [pscustomobject]@{ name = $name; new = 0; changed = 0; removed = 0; skipped = ''; code = 0; bytes = 0 }
  $sm = BkWalk $src $c.xd $c.xf
  $dm = BkWalk $dst $c.xd $c.xf
  if (-not $sm.Count -and -not $dm.Count -and $c.optional -contains $name) { return $res }   # not used yet, and nothing saved from it
  if (-not [IO.Directory]::Exists((BkLong $src))) { $res.skipped = 'nosource'; return $res }
  if (-not $sm.Count -and $dm.Count) { $res.skipped = 'empty'; return $res }      # an emptied folder never wipes its backup
  $d = BkDiff $sm $dm
  $arch = Join-Path $c.archive "sync\$stamp\$name"
  foreach ($rel in @($d.changed) + @($d.extra)) { BkMove (Join-Path $dst $rel) (Join-Path $arch $rel) }
  $rc = BkRobocopy $src $dst $c -Mirror
  $res.code = $rc.code; $res.new = $d.new.Count; $res.changed = $d.changed.Count; $res.removed = $d.extra.Count
  foreach ($k in @($d.new) + @($d.changed)) { $res.bytes += $sm[$k].len }
  $res
}
function BkSync([scriptblock]$progress) {
  $c = BkCfg; $stamp = BkStamp; $t = [Diagnostics.Stopwatch]::StartNew()
  $log = [pscustomobject]@{ stamp = $stamp; when = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'); repos = @(); folders = @(); manifest = $null; seconds = 0; ok = $true }
  foreach ($r in $c.repos) {
    if ($progress) { & $progress $r.name }
    $p = BkPushRepo $r; $log.repos += $p; if (-not $p.ok) { $log.ok = $false }
  }
  [void][IO.Directory]::CreateDirectory($c.dest)
  foreach ($n in $c.folders) {
    if ($progress) { & $progress $n }
    $f = BkSyncFolder $c $n $stamp; $log.folders += $f
    if ($f.code -ge 8 -or $f.skipped) { $log.ok = $false }
  }
  if ($progress) { & $progress 'SHA-256' }
  $log.manifest = BkWriteManifest $c
  $log.seconds = [Math]::Round($t.Elapsed.TotalSeconds, 1)
  [void][IO.Directory]::CreateDirectory($c.logs)
  [IO.File]::WriteAllText((Join-Path $c.logs "sync-$stamp.json"), ($log | ConvertTo-Json -Depth 6), (New-Object Text.UTF8Encoding $false))
  $log
}
function BkLastReport {
  $c = BkCfg
  $f = Get-ChildItem -LiteralPath $c.logs -Filter 'sync-*.json' -ErrorAction SilentlyContinue | Sort-Object Name | Select-Object -Last 1
  if (-not $f) { return $null }
  Get-Content -LiteralPath $f.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
}

# ------------------------------------------------------------------ integrity
function BkIntegrity([scriptblock]$progress) {
  $c = BkCfg
  $res = [pscustomobject]@{ repos = @(); bad = @(); missing = @(); unlisted = @(); checked = 0; pending = @(); manifest = $false }
  foreach ($r in $c.repos) {
    if ($progress) { & $progress $r.name }
    if (-not (Test-Path -LiteralPath (Join-Path $r.bare 'HEAD'))) { $res.repos += [pscustomobject]@{ name = $r.name; ok = $false; why = 'nobare' }; continue }
    $f = BkGit $r.bare @('fsck', '--no-progress', '--no-dangling')
    $res.repos += [pscustomobject]@{ name = $r.name; ok = ($f.code -eq 0); why = $(if ($f.code) { ($f.out | Select-Object -First 2) -join ' ' } else { '' }) }
  }
  $m = BkReadManifest $c
  $res.manifest = $m.Count -gt 0
  if ($progress) { & $progress 'SHA-256' }
  $seen = @{}
  foreach ($name in $c.folders) {
    $map = BkWalk (Join-Path $c.dest $name) @() @()
    foreach ($rel in $map.Keys) {
      $key = "$name\$rel"; $seen[$key] = 1
      if (-not $m.ContainsKey($key)) { $res.unlisted += $key; continue }
      $res.checked++
      if ((BkHash (Join-Path $c.dest $key)) -ne $m[$key].hash) { $res.bad += $key }
    }
    $d = BkDiff (BkWalk (BkSrc $c $name) $c.xd $c.xf) (BkWalk (Join-Path $c.dest $name) $c.xd $c.xf)
    $n = $d.new.Count + $d.changed.Count + $d.extra.Count
    if ($n) { $res.pending += [pscustomobject]@{ name = $name; n = $n } }
  }
  foreach ($k in $m.Keys) { if (-not $seen.ContainsKey($k)) { $res.missing += $k } }
  $res
}

# ------------------------------------------------------------------ restore
# "jobs\CLA\a.xlsx" or "H:\VRG\Full\jobs\CLA\a.xlsx" -> folder + rel, or $null when it is not in a synced folder
function BkWhere($c, [string]$path) {
  $p = $path.Trim().Trim('"').Replace('/', '\').TrimEnd('\')
  $full = $c.full.TrimEnd('\') + '\'
  foreach ($n in $c.at.Keys) {                     # a folder that lives elsewhere, by its real path
    $own = $c.at[$n].TrimEnd('\')
    if ($p -ieq $own) { $p = $n } elseif ($p.StartsWith($own + '\', [StringComparison]::OrdinalIgnoreCase)) { $p = $n + $p.Substring($own.Length) }
  }
  if ($p.StartsWith($full, [StringComparison]::OrdinalIgnoreCase)) { $p = $p.Substring($full.Length) }
  $parts = $p.Split('\', 2)
  $f = @($c.folders | Where-Object { $_ -ieq $parts[0] }) | Select-Object -First 1
  if (-not $f) { return $null }
  [pscustomobject]@{ folder = $f; rel = $(if ($parts.Count -gt 1) { $parts[1] } else { '' }) }
}
# newest first: the current backup, then every archived copy (sync\<stamp> and restore\<stamp>)
function BkVersions($path) {
  $c = BkCfg; $w = BkWhere $c $path
  if (-not $w) { return $null }
  $tail = $(if ($w.rel) { "$($w.folder)\$($w.rel)" } else { $w.folder })
  $list = @()
  $cur = Join-Path $c.dest $tail
  if (Test-Path -LiteralPath $cur) { $list += [pscustomobject]@{ label = 'backup'; stamp = ''; path = $cur } }
  foreach ($kind in 'sync', 'restore') {
    $root = Join-Path $c.archive $kind
    foreach ($d in @(Get-ChildItem -LiteralPath $root -Directory -ErrorAction SilentlyContinue)) {
      $p = Join-Path $d.FullName $tail
      if (Test-Path -LiteralPath $p) { $list += [pscustomobject]@{ label = $kind; stamp = $d.Name; path = $p } }
    }
  }
  $first = @($list | Where-Object { $_.label -eq 'backup' })
  $rest = @($list | Where-Object { $_.label -ne 'backup' } | Sort-Object stamp -Descending)
  [pscustomobject]@{ where = $w; target = $(if ($w.rel) { Join-Path (BkSrc $c $w.folder) $w.rel } else { BkSrc $c $w.folder }); tail = $tail; versions = @($first) + $rest }
}
function BkRestore($v, $version) {
  $c = BkCfg; $stamp = BkStamp
  $res = [pscustomobject]@{ saved = ''; code = 0; ok = $false }
  $isDir = Test-Path -LiteralPath $version.path -PathType Container
  if (Test-Path -LiteralPath $v.target) {
    $save = Join-Path $c.archive "restore\$stamp\$($v.tail)"
    if ($isDir) { $rc = BkRobocopy $v.target $save $c; if ($rc.code -ge 8) { $res.code = $rc.code; return $res } }
    else { [void][IO.Directory]::CreateDirectory((BkLong (Split-Path $save))); [IO.File]::Copy((BkLong $v.target), (BkLong $save), $true) }
    $res.saved = $save
  }
  if ($isDir) { $rc = BkRobocopy $version.path $v.target $c; $res.code = $rc.code; $res.ok = $rc.code -lt 8 }
  else {
    [void][IO.Directory]::CreateDirectory((BkLong (Split-Path $v.target)))
    [IO.File]::Copy((BkLong $version.path), (BkLong $v.target), $true); $res.ok = $true
  }
  $res
}

# ------------------------------------------------------------------ installers
# One row per folder in tools\ and programs\: the installer found for it, or none, or no rule at all.
function BkInstallers {
  $c = BkCfg
  $have = @(Get-ChildItem -LiteralPath $c.installers -Recurse -File -ErrorAction SilentlyContinue)
  $rows = @()
  foreach ($kind in 'tools', 'programs') {
    foreach ($d in @(Get-ChildItem -LiteralPath (Join-Path $c.full $kind) -Directory -ErrorAction SilentlyContinue | Where-Object { -not $_.Name.StartsWith('.') } | Sort-Object Name)) {   # .npm-cache and friends are no tools
      $rule = $c.rules | Where-Object { $_.dir -ieq "$kind\$($d.Name)" } | Select-Object -First 1
      if (-not $rule) { $rows += [pscustomobject]@{ dir = "$kind\$($d.Name)"; state = 'norule'; file = ''; note = '' }; continue }
      $hit = @($have | Where-Object { $f = $_; @($rule.match) | Where-Object { $f.Name -like $_ } }) | Select-Object -First 1
      $rows += [pscustomobject]@{ dir = "$kind\$($d.Name)"; state = $(if ($hit) { 'ok' } else { 'missing' })
                                  file = $(if ($hit) { $hit.FullName.Substring($c.installers.TrimEnd('\').Length + 1) } else { '' }); note = [string]$rule.note }
    }
  }
  ,$rows
}

# ------------------------------------------------------------------ off-site (OneDrive)
# offsite.json = { format: 'vrg-offsite', version: 1, updated, repos: [ {name, key, copies} ], folders: [ ... ] }
# copies newest first: { file, stamp, bytes, sha256, (folders) files }. key = what the copy was made from (the refs
# of a repo, the size + time of every file in a folder): the same key next time = nothing to upload.
$BkOffFormat = 'vrg-offsite'
$BkStored = '.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.mp4', '.mov', '.mp3', '.zip', '.7z', '.rar', '.gz', '.apk', '.jar', '.pdf', '.docx', '.xlsx', '.pptx'
function BkSha($text) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($text)) | ForEach-Object { $_.ToString('x2') }) } finally { $sha.Dispose() }
}
function BkFolderKey($map) {
  $sb = New-Object Text.StringBuilder
  foreach ($k in ($map.Keys | Sort-Object)) { [void]$sb.Append($k).Append('|').Append($map[$k].len).Append('|').Append($map[$k].t).Append("`n") }
  BkSha $sb.ToString()
}
# zip every file of $map (rel -> len/t, from BkWalk) under $root; already-compressed kinds are stored as they are.
# A file that cannot be read is listed, not fatal.
function BkZip($root, $map, $zipFile) {
  Add-Type -AssemblyName System.IO.Compression
  $failed = @()
  $fs = [IO.File]::Create((BkLong $zipFile))
  try {
    $z = New-Object IO.Compression.ZipArchive -ArgumentList $fs, ([IO.Compression.ZipArchiveMode]::Create)
    try {
      foreach ($rel in ($map.Keys | Sort-Object)) {
        try { $in = [IO.File]::OpenRead((BkLong (Join-Path $root $rel))) } catch { $failed += $rel; continue }
        try {
          $lvl = $(if ($BkStored -contains [IO.Path]::GetExtension($rel).ToLowerInvariant()) { 'NoCompression' } else { 'Optimal' })
          $e = $z.CreateEntry($rel.Replace('\', '/'), [IO.Compression.CompressionLevel]$lvl)
          $when = New-Object DateTime $map[$rel].t, ([DateTimeKind]::Utc)
          if ($when.Year -ge 1980 -and $when.Year -lt 2108) { $e.LastWriteTime = New-Object DateTimeOffset $when }
          $out = $e.Open(); try { $in.CopyTo($out) } finally { $out.Dispose() }
        } finally { $in.Dispose() }
      }
    } finally { $z.Dispose() }
  } finally { $fs.Dispose() }
  ,$failed
}
function BkReadOffsite($c) {
  $f = Join-Path $c.offsite 'offsite.json'
  if (-not (Test-Path -LiteralPath $f)) { return [pscustomobject]@{ format = $BkOffFormat; version = 1; updated = ''; repos = @(); folders = @() } }
  $j = Get-Content -LiteralPath $f -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($j.format -ne $BkOffFormat) { throw "offsite.json: unknown format '$($j.format)'" }
  $j
}
function BkOffEntry($list, $name) {
  $e = @($list) | Where-Object { $_.name -eq $name } | Select-Object -First 1
  if ($e) { $e } else { [pscustomobject]@{ name = $name; key = ''; copies = @() } }
}
# move the finished file in, put it first, drop copies past $keep (OneDrive keeps deleted files in its recycle bin)
function BkOffStore($c, $entry, $key, $tmpFile, $sub, $fileName, $extra) {
  $dir = Join-Path $c.offsite $sub
  [void][IO.Directory]::CreateDirectory($dir)
  $dst = Join-Path $dir $fileName
  $info = New-Object IO.FileInfo $tmpFile
  $copy = [pscustomobject]@{ file = "$sub\$fileName"; stamp = $extra.stamp; bytes = $info.Length; sha256 = (BkHash $tmpFile) }
  if ($extra.Contains('files')) { $copy | Add-Member files $extra.files }
  [IO.File]::Move($tmpFile, $dst)
  $copies = @($copy) + @($entry.copies)
  foreach ($old in @($copies | Select-Object -Skip $c.keep)) { Remove-Item -LiteralPath (Join-Path $c.offsite $old.file) -Force -ErrorAction SilentlyContinue }
  [pscustomobject]@{ name = $entry.name; key = $key; copies = @($copies | Select-Object -First $c.keep) }
}
function BkOffsite([scriptblock]$progress) {
  $c = BkCfg; $stamp = BkStamp
  $res = [pscustomobject]@{ dest = $c.offsite; stamp = $stamp; error = ''; items = @(); bytes = 0; ok = $true }
  if (-not $c.offsite -or $c.offsite.Contains('{')) { $res.error = 'nodest'; $res.ok = $false; return $res }
  if (-not (Test-Path -LiteralPath (Split-Path $c.offsite))) { $res.error = 'nodest'; $res.ok = $false; return $res }
  try { $idx = BkReadOffsite $c } catch { $res.error = 'format'; $res.ok = $false; return $res }
  [void][IO.Directory]::CreateDirectory($c.offsite)
  $tmp = Join-Path $env:TEMP "VRG\offsite-$stamp"
  [void][IO.Directory]::CreateDirectory($tmp)
  $repos = @(); $folders = @()
  try {
    foreach ($r in $c.repos) {
      if ($progress) { & $progress "$($r.name) (git bundle)" }
      $e = BkOffEntry $idx.repos $r.name
      $it = [pscustomobject]@{ kind = 'repo'; name = $r.name; state = 'same'; bytes = 0; why = '' }
      if (-not (Test-Path -LiteralPath (Join-Path $r.path '.git'))) { $it.state = 'fail'; $it.why = 'nogit'; $res.items += $it; $repos += $e; continue }
      $refs = BkGit $r.path @('for-each-ref', '--format=%(objectname) %(refname)', 'refs/heads', 'refs/tags')
      $hd = BkGit $r.path @('symbolic-ref', '-q', 'HEAD')   # in the key, so bundles made before HEAD was added get remade once
      $key = BkSha ((@($refs.out | Sort-Object) + @("HEAD $([string]$hd.out)")) -join "`n")
      if ($e.key -eq $key -and $e.copies.Count) { $res.items += $it; $repos += $e; continue }
      $f = Join-Path $tmp "$($r.name).bundle"
      $b = BkGit $r.path @('bundle', 'create', '-q', $f.Replace('\', '/'), '--branches', '--tags', 'HEAD')   # HEAD: a plain git clone checks it out
      if ($b.code -or -not (Test-Path -LiteralPath $f)) { $it.state = 'fail'; $it.why = 'bundle'; $res.items += $it; $repos += $e; continue }
      $v = BkGit $r.path @('bundle', 'verify', '-q', $f.Replace('\', '/'))
      if ($v.code) { $it.state = 'fail'; $it.why = 'verify'; $res.items += $it; $repos += $e; continue }
      $e = BkOffStore $c $e $key $f 'git' "$($r.name)-$stamp.bundle" @{ stamp = $stamp }
      $it.state = 'new'; $it.bytes = $e.copies[0].bytes; $res.bytes += $it.bytes
      $res.items += $it; $repos += $e
    }
    foreach ($n in $c.folders) {
      if ($progress) { & $progress "$n (zip)" }
      $e = BkOffEntry $idx.folders $n
      $it = [pscustomobject]@{ kind = 'folder'; name = $n; state = 'same'; bytes = 0; why = ''; unread = @() }
      $src = BkSrc $c $n
      $map = BkWalk $src $c.xd $c.xf
      if (-not $map.Count -and -not $e.copies.Count -and $c.optional -contains $n) { $res.items += $it; continue }
      if (-not $map.Count) { $it.state = 'fail'; $it.why = $(if ([IO.Directory]::Exists((BkLong $src))) { 'empty' } else { 'nosource' }); $res.items += $it; $folders += $e; continue }
      $key = BkFolderKey $map
      if ($e.key -eq $key -and $e.copies.Count) { $res.items += $it; $folders += $e; continue }
      $f = Join-Path $tmp "$n.zip"
      try { $it.unread = BkZip $src $map $f } catch { $it.state = 'fail'; $it.why = 'zip'; $res.items += $it; $folders += $e; continue }
      $e = BkOffStore $c $e $(if ($it.unread.Count) { '' } else { $key }) $f "work\$n" "$n-$stamp.zip" @{ stamp = $stamp; files = ($map.Count - $it.unread.Count) }
      $it.state = 'new'; $it.bytes = $e.copies[0].bytes; $res.bytes += $it.bytes
      $res.items += $it; $folders += $e
    }
  } finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    foreach ($o in @($idx.repos)) { if ($o -and -not (@($repos) | Where-Object { $_.name -eq $o.name })) { $repos += $o } }        # an interrupted run
    foreach ($o in @($idx.folders)) { if ($o -and -not (@($folders) | Where-Object { $_.name -eq $o.name })) { $folders += $o } }  # forgets nothing
    $idx =[pscustomobject]@{ format = $BkOffFormat; version = 1; updated = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'); repos = @($repos); folders = @($folders) }
    [IO.File]::WriteAllText((Join-Path $c.offsite 'offsite.json'), ($idx | ConvertTo-Json -Depth 6), (New-Object Text.UTF8Encoding $false))
    $readme = Join-Path $c.offsite 'README.txt'
    $text = (@(
        'VRG off-site copy, written by START -> BACKUP -> 6. Do not edit by hand.',
        '',
        'git\<repo>-<stamp>.bundle   every branch and tag of the repo (and its HEAD) in one file. Restore:',
        '                             git clone <file>.bundle <folder>   (then: git remote set-url origin <github url>)',
        '                             (HEAD is a commit: if another branch has the same tip, git may check that one out; git switch main)',
        '                             A bundle made before 2026-12-19 has no HEAD: a plain clone leaves an empty folder.',
        '                             Name the branch instead (main for the VRG repos; git bundle list-heads <file> lists them):',
        '                             git clone -b main <file>.bundle <folder>',
        'work\<folder>\<folder>-<stamp>.zip   one work folder (H:\VRG\Full\<folder>), node_modules/.git/caches left out.',
        'offsite.json                 every copy with its SHA-256 (format vrg-offsite, version 1).',
        '',
        'Only the newest copies are kept; older ones go to the OneDrive recycle bin.'
    ) -join "`r`n")
    if (-not (Test-Path -LiteralPath $readme) -or [IO.File]::ReadAllText($readme) -ne $text) {   # rewritten when the notes change
      [IO.File]::WriteAllText($readme, $text, (New-Object Text.UTF8Encoding $false))
    }
  }
  foreach ($it in $res.items) { if ($it.state -eq 'fail' -or ($it.kind -eq 'folder' -and @($it.unread).Count)) { $res.ok = $false } }
  $res
}
