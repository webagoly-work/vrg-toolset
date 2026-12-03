# night-lib.ps1 - shared helpers of the night driver, its launcher and its supervisor. Dot-source it. ASCII only.

# Where everything is, worked out from this folder (tools\night) so the same files run from any work root
# (C:\VRG-rescue\VRG\Full since the H: dropout of 2026-12-01, H:\VRG\Full again once that drive is trusted):
#   Checkout  the checkout these scripts sit in (the main checkout, or a worktree)
#   Main      the main checkout (a worktree's .git file names it: gitdir: <main>/.git/worktrees/<name>)
#   Full      the work root one above it; NightRoot = <Full>\night holds state and logs for every checkout
function Get-NightPaths([string]$here) {
  $checkout = [IO.Path]::GetFullPath((Join-Path $here '..\..'))
  $main = $checkout
  $dotGit = Join-Path $checkout '.git'
  if (Test-Path -LiteralPath $dotGit -PathType Leaf) {
    $line = ([string](Get-Content -LiteralPath $dotGit -TotalCount 1)) -replace '^gitdir:\s*', ''
    $gitdir = [IO.Path]::GetFullPath([IO.Path]::Combine($checkout, $line.Trim()))
    $main = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $gitdir))
  }
  $full = Split-Path -Parent $main
  $git = Join-Path $full 'tools\git\cmd\git.exe'
  if (-not (Test-Path -LiteralPath $git)) { $git = 'git' }
  [pscustomobject]@{
    Checkout  = $checkout
    Main      = $main
    Full      = $full
    NightRoot = (Join-Path $full 'night')
    Git       = $git
    WT        = (Join-Path $full 'tools\terminal\wt.exe')
  }
}

# Is this failed run a usage limit (wait, do not count it as an attempt)? The CLI reports one as a normal result line
# with is_error, api_error_status 429 / api_error_type rate_limit_error and a text such as
# "You've hit your 5-hour limit - resets 1:30am (Europe/Budapest)" (night 1, 2026-11-30 23:50).
function Test-NightLimit($result, [string]$text, [string]$err) {
  if ($result) {
    if ([string]$result.api_error_status -eq '429') { return $true }
    if ([string]$result.api_error_type -eq 'rate_limit_error') { return $true }
    # a run that ended normally (no NIGHT-DONE, say) may well mention "rate limit" in its own text: not a limit,
    # or the driver would wait and retry it without ever counting an attempt
    if ($result.PSObject.Properties['is_error'] -and -not $result.is_error) { return $false }
  }
  return (($text + ' ' + $err) -match '(?i)usage limit|rate.?limit|limit reached|hit your [^.]*limit|\b429\b|overloaded|resets|quota')
}

# Minutes to wait after a limit: until 2 minutes past the reset time the message names ("resets 1:30am",
# "resets 1am", "resets 13:30"), at least 3. No readable time of day (a weekly limit names a date), or more than
# 5 hours away: 20, so the driver polls instead of sleeping through the night on a misread.
function Get-NightLimitWait([string]$text, [datetime]$now) {
  $m = [regex]::Match($text, '(?i)\bresets\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b')
  if (-not $m.Success) { return 20 }
  $h = [int]$m.Groups[1].Value
  $min = if ($m.Groups[2].Success) { [int]$m.Groups[2].Value } else { 0 }
  $ap = $m.Groups[3].Value.ToLower()
  if ($ap -eq 'pm' -and $h -lt 12) { $h += 12 } elseif ($ap -eq 'am' -and $h -eq 12) { $h = 0 }
  if ($h -gt 23 -or $min -gt 59) { return 20 }
  $at = $now.Date.AddHours($h).AddMinutes($min)
  if ($at -le $now) { $at = $at.AddDays(1) }
  $wait = [int][Math]::Ceiling(($at - $now).TotalMinutes) + 2
  if ($wait -gt 300) { return 20 }
  return [Math]::Max($wait, 3)
}
