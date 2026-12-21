# Restart only this checkout's Windows development server.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
function Get-SpudCodeListener {
    (Get-NetTCPConnection -State Listen -LocalPort 443 -ErrorAction SilentlyContinue |
        Where-Object LocalAddress -eq '127.0.0.2').OwningProcess
}
$task = Get-ScheduledTask -TaskName 'SpudCode local workspace' -ErrorAction SilentlyContinue
if ($task -and ($task.Actions.Count -ne 1 -or $task.Actions[0].WorkingDirectory -ne $root -or
    $task.Actions[0].Arguments -notmatch 'scripts/local\.cjs --no-browser')) {
    throw 'The SpudCode sign-in task belongs to a different installation.'
}
$ownerId = Get-SpudCodeListener
if ($ownerId) {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$ownerId"
    if ($process.Name -ne 'node.exe' -or $process.CommandLine -notmatch ' scripts[/\\]local\.cjs( --no-browser)?$') {
        throw 'Another program owns 127.0.0.2:443. Left it running.'
    }
}
if ($task -and $task.State -eq 'Running') {
    Stop-ScheduledTask -InputObject $task
    Start-Sleep -Milliseconds 500
}
# Task Scheduler may stop the wrapper but leave its Node child listening.
if ($ownerId -and $ownerId -eq (Get-SpudCodeListener)) {
    Stop-Process -Id $ownerId
    Wait-Process -Id $ownerId -Timeout 10 -ErrorAction SilentlyContinue
}
if (Get-SpudCodeListener) { throw 'The previous listener is still active.' }
if ($task -and $task.State -ne 'Disabled') {
    Start-ScheduledTask -InputObject $task
} else {
    Start-Process -FilePath (Get-Command node.exe).Source -WorkingDirectory $root -ArgumentList 'scripts/local.cjs','--no-browser' -WindowStyle Hidden
}
for ($i=0; $i -lt 25; $i++) {
    Start-Sleep -Milliseconds 400
    try {
        $response = Invoke-WebRequest -Uri 'https://spudcode.local/' -NoProxy -TimeoutSec 3
        if ($response.Headers['X-SpudCode-Launcher'] -eq 'current') {
            Write-Output 'Ready at https://spudcode.local/ — choose Open connected tab to reconnect.'
            return
        }
    } catch { $detail = $_.Exception.Message }
}
throw "SpudCode failed its readiness check. $detail"
