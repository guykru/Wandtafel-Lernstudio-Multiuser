# Opens the private platform from this PC without a client VM: a kubectl tunnel to the gateway on local port 443, and
# a separate Edge window that sends portal.<zone> and app.<zone> to it and trusts only the gateway's certificate.
#   .\deploy\tunnel.ps1            tunnel + Edge window (the tunnel runs in this window; Ctrl+C ends it)
#   .\deploy\tunnel.ps1 -NoBrowser tunnel only
# Needs: cluster running (infra.ps1 start), deploy.ps1 run once on this PC (certificate), local port 443 free.
# The browser test goes through the Kubernetes API, not the hub firewall, so it checks the app, not the client network path.
param(
  [switch]$NoBrowser,
  [int]$LocalPort = 443
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')
az account set --subscription $Platform.Subscription | Out-Null

$out = Get-PlatformOutputs
if (-not $out) { throw 'Run .\deploy\infra.ps1 deploy first.' }
$portal = "portal.$($out.dnsZone)"; $app = "app.$($out.dnsZone)"
# The sign-in redirect URI is https://portal.<zone>/auth/callback, so the browser must use port 443.
if ($LocalPort -ne 443) { Write-Warning 'Sign-in only works on port 443 (redirect URI of the app registration).' }
if (Get-NetTCPConnection -State Listen -LocalPort $LocalPort -ErrorAction SilentlyContinue) { throw "Local port $LocalPort is in use." }

Connect-PlatformCluster $out

if (-not $NoBrowser) {
  $certFile = Join-Path $BuildDir 'wandtafel-internal.cer'
  if (-not (Test-Path $certFile)) { throw "No certificate at $certFile. Run .\deploy\deploy.ps1 once on this PC." }
  $cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($certFile)
  $spki = [Convert]::ToBase64String([System.Security.Cryptography.SHA256]::HashData($cert.PublicKey.ExportSubjectPublicKeyInfo()))
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $edge) { throw 'Microsoft Edge not found.' }
  # Own profile, so the mapping and the certificate exception never touch the normal browser.
  $profileDir = Join-Path $Ops 'edge'
  $url = if ($LocalPort -eq 443) { "https://$portal/" } else { "https://${portal}:$LocalPort/" }
  $edgeArgs = @("--user-data-dir=`"$profileDir`"", '--no-first-run', '--new-window',
    "`"--host-resolver-rules=MAP $portal 127.0.0.1,MAP $app 127.0.0.1`"", "--ignore-certificate-errors-spki-list=$spki", $url)
  # Opens once the tunnel listens.
  Start-Job -ArgumentList $edge, $edgeArgs, $LocalPort {
    param($edge, $edgeArgs, $port)
    for ($i = 0; $i -lt 60; $i++) {
      if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) { Start-Process -FilePath $edge -ArgumentList $edgeArgs; return }
      Start-Sleep -Milliseconds 500
    }
  } | Out-Null
  Write-Host "Edge opens $url (sign in with an account in the group 'Wandtafel Pilot')."
}

Write-Host "Tunnel 127.0.0.1:$LocalPort -> gateway. Ctrl+C ends it; after a gateway redeploy start it again."
kubectl -n wandtafel port-forward svc/gateway "${LocalPort}:443"
