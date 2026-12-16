$ErrorActionPreference = 'Stop'
$site = Join-Path $env:LOCALAPPDATA 'SpudCode\https'
$ca = [Security.Cryptography.X509Certificates.X509Certificate2]::CreateFromCertFile("$(mkcert -CAROOT)\rootCA.pem")
$id = $ca.GetCertHashString()
if (!(Test-Path "Cert:\CurrentUser\Root\$id") -and !(Test-Path "Cert:\LocalMachine\Root\$id")) {
    throw 'An existing trusted mkcert authority is required. No trust settings changed.'
}
New-Item -ItemType Directory -Path $site -Force | Out-Null
if (!(Test-Path "$site\site.pem") -or !(Test-Path "$site\key.pem") -or
    [Security.Cryptography.X509Certificates.X509Certificate2]::new("$site\site.pem").NotAfter -lt (Get-Date).AddDays(30)) {
    mkcert -cert-file "$site\site.pem" -key-file "$site\key.pem" spudcode.local 127.0.0.2
    if ($LASTEXITCODE) { throw 'Certificate generation failed' }
}

# Only the literal hosts entry is written as administrator. Never run the app elevated.
$mapHost = {
    $ErrorActionPreference = 'Stop'
    $file = Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'
    $entries = Get-Content -LiteralPath $file | ForEach-Object { ($_ -split '#')[0].Trim() } |
        Where-Object { $_ -match '\s+spudcode\.local(\s|$)' }
    if ($entries -and ($entries -match '^(?!127\.0\.0\.2\s)')) { throw 'Conflicting hosts entry for spudcode.local' }
    if (!$entries) { Add-Content -LiteralPath $file -Encoding ASCII -Value "`r`n127.0.0.2  spudcode.local" }
}
try { & $mapHost } catch [System.UnauthorizedAccessException] {
    $command = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($mapHost.ToString()))
    $result = Start-Process -FilePath "$PSHOME\pwsh.exe" -WindowStyle Hidden -Verb RunAs -ArgumentList '-NoProfile','-EncodedCommand',$command -PassThru -Wait
    if ($result.ExitCode) { throw 'Could not add the SpudCode hosts entry.' }
}
if (([Net.Dns]::GetHostAddresses('spudcode.local').IPAddressToString -join ',') -ne '127.0.0.2') {
    throw 'Expected spudcode.local to resolve only to 127.0.0.2'
}
