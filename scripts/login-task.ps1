# Run once after local-https.ps1. Runs under the signed-in user's account.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node.exe).Source
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$name = 'SpudCode local workspace'
$command = "& '$($node.Replace("'","''"))' scripts/local.cjs --no-browser; exit `$LASTEXITCODE"
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -WorkingDirectory $root -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -Command `"$command`""
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $action -Settings $settings -Trigger $trigger -Principal $principal -Description "Serve https://spudcode.local on loopback from $root at sign-in." -Force
