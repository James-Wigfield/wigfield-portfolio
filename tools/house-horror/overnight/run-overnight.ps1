<#
Second Breath overnight runner.

Chains unattended Claude Code sessions that build the game, one milestone per session, following
Documents\house-horror\prompt-dumping\build-overnight.md. When a usage limit cuts a session off, it waits,
checks every 15 minutes whether usage is back, and resumes that same session. It keeps the PC and the
display awake while it runs. It stops when a session reports 'paused' (the STOP_AFTER milestone in
build-overnight.md is done), 'done' or 'blocked'.

Start (leave the window open):
  powershell -ExecutionPolicy Bypass -File "C:\Users\james\Documents\personal-projects\wigfield-portfolio\tools\house-horror\overnight\run-overnight.ps1"
Check only (starts no build session):
  ... run-overnight.ps1 -Check
Stop: create a file named STOP in this folder (it stops after the current session), or press Ctrl+C.
#>
param(
  [switch]$Check,
  [int]$MaxSessions = 24,
  [int]$ProbeMinutes = 15,
  [int]$MaxWaitHours = 30,
  [string]$Model = '',
  [string]$Effort = ''
)

$ErrorActionPreference = 'Stop'

$Repo         = 'C:\Users\james\Documents\personal-projects\wigfield-portfolio'
$Vault        = 'C:\Users\james\Documents\james-claude-brain'
$UnrealDir    = 'C:\Users\james\Documents\Unreal Projects'
$ProjectDir   = Join-Path $UnrealDir 'QuietHours'
$UProject     = Join-Path $ProjectDir 'QuietHours.uproject'
$Editor       = 'C:\Program Files\Epic Games\UE_5.8\Engine\Binaries\Win64\UnrealEditor.exe'
$McpPort      = 8011
$Here         = $PSScriptRoot
$PromptFile   = Join-Path $Repo 'Documents\house-horror\prompt-dumping\build-overnight.md'
$McpConfig    = Join-Path $Here 'mcp-unreal.json'
$LogDir       = Join-Path $Here 'logs'
$StopFile     = Join-Path $Here 'STOP'
$StatusFile   = Join-Path $ProjectDir 'STATUS.json'
$ProgressFile = Join-Path $ProjectDir 'PROGRESS.md'
$MinFreeGB    = 22
$HardFloorGB  = 5

New-Item -ItemType Directory -Force $LogDir | Out-Null
$RunLog = Join-Path $LogDir ('runner-{0:yyyyMMdd-HHmm}.log' -f (Get-Date))

function Write-Log([string]$msg) {
  $line = '{0:HH:mm:ss}  {1}' -f (Get-Date), $msg
  Write-Host $line
  Add-Content -Path $RunLog -Value $line -Encoding UTF8
}

# ---- keep the PC and the display awake (released when the runner exits) ----
Add-Type -Namespace QuietHoursRunner -Name Power -MemberDefinition '[System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
function Set-Awake([bool]$on) {
  # ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED = 0x80000003; ES_CONTINUOUS alone = 0x80000000
  if ($on) { [void][QuietHoursRunner.Power]::SetThreadExecutionState([uint32]2147483651) }
  else     { [void][QuietHoursRunner.Power]::SetThreadExecutionState([uint32]2147483648) }
}

function Get-FreeGB { [math]::Round((Get-PSDrive C).Free / 1GB, 1) }

function Get-Editors {
  @(Get-CimInstance Win32_Process -Filter "Name='UnrealEditor.exe' OR Name='UnrealEditor-Cmd.exe'" |
    Select-Object ProcessId, CommandLine)
}
function Get-PortaraEditors { @(Get-Editors | Where-Object { $_.CommandLine -and $_.CommandLine -match 'Portara' }) }
function Get-QuietHoursEditors { @(Get-Editors | Where-Object { $_.CommandLine -and $_.CommandLine -match 'QuietHours' }) }

function Test-Mcp {
  try {
    Invoke-WebRequest -Uri "http://127.0.0.1:$McpPort/mcp" -Method Get -TimeoutSec 5 -UseBasicParsing | Out-Null
    return $true
  } catch {
    # any HTTP answer (405, 406, ...) means the server is up; no response means nothing is listening
    if ($_.Exception.Response) { return $true }
    return $false
  }
}

function Test-Preflight {
  $ok = $true
  $free = Get-FreeGB
  # 22 GB is the gate for starting the build (M0). Once a session has run, the build uses that room and only the 5 GB floor applies.
  $need = $MinFreeGB
  if (Test-Path $StatusFile) { $need = $HardFloorGB }
  if ($free -ge $need) { Write-Log "PASS  disk: $free GB free on C: (needs $need)" }
  else { Write-Log "FAIL  disk: $free GB free on C:, the build needs $need"; $ok = $false }

  if (Test-Path $UProject) { Write-Log "PASS  project: $UProject" }
  else {
    Write-Log "FAIL  project: $UProject does not exist yet."
    Write-Log '      Make it in the Epic Games Launcher: Unreal Engine 5.8 > Games > First Person > Blueprint >'
    Write-Log "      Survival Horror variant, name QuietHours, folder $UnrealDir. Close the editor once it has opened."
    $ok = $false
  }

  if ((Get-PortaraEditors).Count -eq 0) { Write-Log 'PASS  no Portara editor is running' }
  else { Write-Log 'FAIL  a Portara editor is running; save and close it first'; $ok = $false }

  foreach ($f in @($Editor, $PromptFile, $McpConfig)) {
    if (Test-Path $f) { Write-Log "PASS  found $f" } else { Write-Log "FAIL  missing $f"; $ok = $false }
  }
  if ($script:ClaudeExe) { Write-Log "PASS  claude: $script:ClaudeExe" }
  else { Write-Log 'FAIL  claude is not on PATH'; $ok = $false }
  return $ok
}

function Start-QuietHoursEditor {
  $mcpOn = (Test-Path $UProject) -and (Select-String -Path $UProject -Pattern '"ModelContextProtocol"' -Quiet)
  if (-not $mcpOn) { Write-Log 'Editor: the project does not enable the Unreal MCP plugin yet (M0 does that); the session starts the editor itself.'; return }
  if (Test-Mcp) { Write-Log "Editor: the Unreal MCP server is already answering on port $McpPort"; return }
  $running = Get-QuietHoursEditors
  if ($running.Count -gt 0) {
    Write-Log 'Editor: a QuietHours editor is running without MCP; closing it so it can restart with MCP.'
    foreach ($p in $running) { $proc = Get-Process -Id $p.ProcessId -ErrorAction SilentlyContinue; if ($proc) { [void]$proc.CloseMainWindow() } }
    Start-Sleep -Seconds 60
    foreach ($p in $running) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
  }
  Write-Log "Editor: starting QuietHours with the Unreal MCP server on port $McpPort (the first launch compiles shaders; this can take a while)"
  Start-Process -FilePath $Editor -ArgumentList ('"{0}" -ModelContextProtocolStartServer -ModelContextProtocolPort={1}' -f $UProject, $McpPort)
  $deadline = (Get-Date).AddMinutes(45)
  while ((Get-Date) -lt $deadline) {
    if (Test-Mcp) { Write-Log 'Editor: MCP is up'; Start-Sleep -Seconds 20; return }
    Start-Sleep -Seconds 15
  }
  Write-Log 'Editor: MCP did not answer within 45 minutes; starting the session anyway (it ends early and asks for a fresh one).'
}

function Format-Arg([string]$s) {
  if ($s -eq '') { return '""' }
  if ($s -notmatch '[\s"]') { return $s }
  return '"' + ($s -replace '"', '\"') + '"'
}

function Invoke-Claude([string[]]$ArgList, [string]$WorkDir, [string]$Tag, [switch]$Follow) {
  $stamp = '{0:yyyyMMdd-HHmmss}' -f (Get-Date)
  $out = Join-Path $LogDir "$Tag-$stamp.json"
  $err = Join-Path $LogDir "$Tag-$stamp.err.txt"
  $line = ($ArgList | ForEach-Object { Format-Arg $_ }) -join ' '
  $proc = Start-Process -FilePath $script:ClaudeExe -ArgumentList $line -WorkingDirectory $WorkDir -NoNewWindow -PassThru `
    -RedirectStandardOutput $out -RedirectStandardError $err
  $null = $proc.Handle   # so ExitCode is available later (Windows PowerShell quirk)
  $seen = 0
  if ($Follow -and (Test-Path $ProgressFile)) { $seen = @(Get-Content $ProgressFile -Encoding UTF8).Count }
  while (-not $proc.HasExited) {
    Start-Sleep -Seconds 30
    Set-Awake $true
    if ($Follow -and (Test-Path $ProgressFile)) {
      $lines = @(Get-Content $ProgressFile -Encoding UTF8)
      if ($lines.Count -lt $seen) { $seen = 0 }
      if ($lines.Count -gt $seen) {
        $lines[$seen..($lines.Count - 1)] | Where-Object { $_.Trim() } | ForEach-Object { Write-Log ('  progress | ' + $_) }
        $seen = $lines.Count
      }
    }
  }
  $proc.WaitForExit()
  $text = ''; $errText = ''; $json = $null
  if (Test-Path $out) { $text = [string](Get-Content $out -Raw -Encoding UTF8) }
  if (Test-Path $err) { $errText = [string](Get-Content $err -Raw -Encoding UTF8) }
  try { if ($text.Trim()) { $json = $text | ConvertFrom-Json } } catch { $json = $null }
  return [pscustomobject]@{ Exit = $proc.ExitCode; Text = $text; Err = $errText; Json = $json; Out = $out }
}

function Test-Usage {
  $r = Invoke-Claude -ArgList @('-p', 'Reply with the single word READY.', '--output-format', 'json',
    '--no-session-persistence', '--strict-mcp-config', '--no-chrome', '--tools', '') -WorkDir $Here -Tag 'probe'
  $ok = $false
  if ($r.Json -and -not $r.Json.is_error -and ([string]$r.Json.result -match 'READY')) { $ok = $true }
  if (-not $ok) {
    $why = (($r.Text + ' ' + $r.Err) -replace '\s+', ' ').Trim()
    if ($why.Length -gt 300) { $why = $why.Substring(0, 300) + '...' }
    Write-Log "  not yet: $why"
  }
  Remove-Item $r.Out, ($r.Out -replace '\.json$', '.err.txt') -ErrorAction SilentlyContinue
  return $ok
}

function Wait-ForUsage {
  $deadline = (Get-Date).AddHours($MaxWaitHours)
  Write-Log "Usage limit: waiting; checking every $ProbeMinutes minutes."
  while ((Get-Date) -lt $deadline) {
    for ($i = 0; $i -lt $ProbeMinutes * 2; $i++) {
      if (Test-Path $StopFile) { return $false }
      Set-Awake $true
      Start-Sleep -Seconds 30
    }
    if (Test-Usage) { Write-Log 'Usage is back.'; return $true }
  }
  Write-Log "Usage did not come back within $MaxWaitHours hours."
  return $false
}

function Test-LimitText([string]$s) {
  return $s -match '(?i)usage limit|limit reached|hit your .*limit|rate.?limit|429|overloaded|quota|resets? (at )?\d|out of (extra )?usage'
}

function Read-Status {
  if (-not (Test-Path $StatusFile)) { return $null }
  try {
    $s = Get-Content $StatusFile -Raw -Encoding UTF8 | ConvertFrom-Json
    $s | Add-Member -NotePropertyName mtime -NotePropertyValue (Get-Item $StatusFile).LastWriteTime -Force
    return $s
  } catch { return $null }
}

function Test-Transcript([string]$id) {
  return [bool](Get-ChildItem (Join-Path $env:USERPROFILE '.claude\projects') -Recurse -Filter "$id.jsonl" -ErrorAction SilentlyContinue |
    Select-Object -First 1)
}

# ---------------------------------------------------------------- main
$cmd = Get-Command claude -ErrorAction SilentlyContinue
$script:ClaudeExe = $null
if ($cmd) { $script:ClaudeExe = $cmd.Source }

Write-Log "Second Breath overnight runner. This log: $RunLog"
$pre = Test-Preflight

if ($Check) {
  if ($script:ClaudeExe) {
    if (Test-Usage) { Write-Log 'PASS  usage: Claude answered a one-word probe' }
    else { Write-Log 'WAIT  usage: Claude did not answer (limit?); a real run would wait and retry' }
  }
  if ($pre) { Write-Log 'Preflight passed. Run again without -Check to start the build.' } else { Write-Log 'Preflight failed: fix the FAIL lines above.' }
  if ($pre) { exit 0 } else { exit 1 }
}
if (-not $pre) { Write-Log 'Preflight failed: fix the FAIL lines above, then run again.'; exit 1 }
if (Test-Path $StopFile) { Write-Log "A STOP file exists ($StopFile). Delete it to run."; exit 1 }

$FreshPrompt  = "Read the file $PromptFile in full, then follow it. You are a fresh session started by the overnight runner at {0:yyyy-MM-dd HH:mm}."
$ResumePrompt = 'The overnight runner resumed this session after a usage-limit pause. Follow the resume steps in build-overnight.md section 3: re-read the Now section of HANDOFF.md and the end of PROGRESS.md, check the editor is still alive, then carry on from the step you were on.'
$NudgePrompt  = 'This session stopped without writing STATUS.json. Carry on with the milestone as build-overnight.md says, and finish with its end-of-session steps (STATUS.json last).'

$common = @('--output-format', 'json', '--dangerously-skip-permissions', '--strict-mcp-config', '--mcp-config', $McpConfig,
  '--no-chrome', '--add-dir', $Repo, '--add-dir', $Vault, '--add-dir', $UnrealDir)
if ($Model)  { $common += @('--model', $Model) }
if ($Effort) { $common += @('--effort', $Effort) }

Set-Awake $true
try {
  $sessionId = $null
  $mode = 'fresh'
  $fails = 0
  $n = 0
  while ($true) {
    if (Test-Path $StopFile) { Write-Log 'STOP file found; stopping.'; break }
    if ((Get-PortaraEditors).Count -gt 0) { Write-Log 'A Portara editor is running; stopping so nothing touches it.'; break }
    $free = Get-FreeGB
    if ($free -lt $HardFloorGB) { Write-Log "Only $free GB free on C:; stopping."; break }

    $t0 = Get-Date
    if ($mode -eq 'fresh') {
      if ($n -ge $MaxSessions) { Write-Log "Reached $MaxSessions sessions; stopping."; break }
      $n++
      Start-QuietHoursEditor
      $sessionId = [guid]::NewGuid().ToString()
      $argList = @('-p', ($FreshPrompt -f $t0), '--session-id', $sessionId, '--name', "Second Breath build $n") + $common
      Write-Log "Session $n starting (id $sessionId, $free GB free)"
    } else {
      if ($mode -eq 'resume') { $p = $ResumePrompt } else { $p = $NudgePrompt }
      $argList = @('-p', $p, '--resume', $sessionId) + $common
      Write-Log "Session $n resuming (id $sessionId)"
    }

    $r = Invoke-Claude -ArgList $argList -WorkDir $ProjectDir -Tag "session$n" -Follow
    $result = ''
    if ($r.Json -and $r.Json.result) { $result = [string]$r.Json.result }
    $short = ($result -replace '\s+', ' ').Trim()
    if ($short.Length -gt 800) { $short = $short.Substring(0, 800) + '...' }
    if ($short) { Write-Log "Session $n said: $short" }

    $status = Read-Status
    if ($status -and $status.mtime -gt $t0) {
      Write-Log ("STATUS  milestone {0}, state {1}. {2}" -f $status.milestone, $status.state, $status.reason)
      if ($status.state -eq 'done') { Write-Log 'Every milestone is done. Read HANDOFF.md, REVIEW-ME.md and PLAYTEST.md in the project folder.'; break }
      if ($status.state -eq 'blocked') { Write-Log 'Blocked: read the STOP-*.md file and HANDOFF.md in the project folder.'; break }
      if ($status.state -eq 'paused') { Write-Log 'Paused at the stop point (STOP_AFTER in build-overnight.md). Read HANDOFF.md and REVIEW-ME.md; raise STOP_AFTER and run again to continue.'; break }
      $mode = 'fresh'; $fails = 0
      continue
    }

    # the session ended without writing STATUS.json: a usage limit, a crash, or it simply stopped
    $all = $r.Text + ' ' + $r.Err
    $isError = (-not $r.Json) -or ($r.Json.is_error) -or ($r.Exit -ne 0)
    $limited = (Test-LimitText $all) -and ($isError -or $result.Length -lt 400)
    if ($limited) {
      Write-Log 'Session cut off by a usage limit.'
      if (-not (Wait-ForUsage)) { break }
      if (Test-Transcript $sessionId) { $mode = 'resume' } else { $mode = 'fresh'; $n-- }
      continue
    }
    $fails++
    Write-Log ("Session ended without STATUS.json (exit {0}); attempt {1} of 3. Output: {2}" -f $r.Exit, $fails, $r.Out)
    if ($fails -ge 3) { Write-Log 'Three sessions in a row ended without STATUS.json; stopping. Read HANDOFF.md and the logs.'; break }
    Start-Sleep -Seconds 60
    if (Test-Transcript $sessionId) { $mode = 'nudge' } else { $mode = 'fresh'; $n-- }
  }
} finally {
  Set-Awake $false
  Write-Log 'Runner finished. The PC can sleep again.'
}
