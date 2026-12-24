# Builds the platform image in the registry and deploys the gateway to the cluster (private: internal load balancer).
#   .\deploy\deploy.ps1                 build + deploy
#   .\deploy\deploy.ps1 -SkipBuild      deploy the image of the current commits again
#   .\deploy\deploy.ps1 -NewCertificate replace the self-signed TLS certificate (then trust it again on the client VMs)
# Prerequisites: .\deploy\infra.ps1 deploy and .\deploy\entra.ps1 have run.
param(
  [string]$PortalHost,
  [string]$AppHost,
  [string]$AppDir = (Join-Path $PSScriptRoot '..\app'),
  [int]$IdleMinutes = 30,
  [int]$MaxUsers = 8,
  [switch]$SkipBuild,
  [switch]$NewCertificate
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')
New-Item -ItemType Directory -Force $BuildDir | Out-Null
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$AppDir = Resolve-Path $AppDir
az account set --subscription $Platform.Subscription | Out-Null

# Settings from the infrastructure deployment and Entra
$out = Get-PlatformOutputs
if (-not $out) { throw 'Run .\deploy\infra.ps1 deploy first.' }
if (-not $PortalHost) { $PortalHost = "portal.$($out.dnsZone)" }
if (-not $AppHost) { $AppHost = "app.$($out.dnsZone)" }
# The sign-in app: by the id entra.ps1 saved, otherwise by its exact name (exactly one match).
$appClientId = $Environment.entra.appId
if (-not $appClientId) {
  $apps = @(az ad app list --filter "displayName eq 'Wandtafel Platform (pilot)'" --query '[].appId' -o tsv)
  if ($apps.Count -ne 1) { throw "Expected exactly one app 'Wandtafel Platform (pilot)', found $($apps.Count). Run .\deploy\entra.ps1 (it saves the id in the environment file)." }
  $appClientId = $apps[0]
}
$acr = $out.acrLoginServer

$hostSha = git -C $root rev-parse --short HEAD
# Last commit that changed the app (app/ in this repository, or the HEAD of a separate checkout given with -AppDir).
$appSha = git -C $AppDir log -1 --format=%h -- .
$dirty = (git -C $root status --porcelain) -or (git -C $AppDir status --porcelain -- index.html styles.css src vendor)
$tag = "h$hostSha-a$appSha" + $(if ($dirty) { '-' + (Get-Date -Format 'MMddHHmm') } else { '' })

if ($Environment.sharedAi.enabled -eq $true) {
  foreach ($k in 'dayLimitUsd', 'monthLimitUsd') {
    $v = $Environment.sharedAi.$k
    if ($v -is [string] -or $v -is [bool] -or -not ($v -gt 0)) { throw "$EnvironmentFile`: sharedAi.$k must be a number above 0 (the gateway would not start)." }
  }
}

# Accounts people create themselves (Entra External ID): set up with .\deploy\signup.ps1.
$signUp = $Environment.signUp
if ($signUp.enabled -eq $true) {
  foreach ($k in 'tenantId', 'host', 'appId') { if (-not $signUp.$k) { throw "$EnvironmentFile`: signUp.$k is missing. Run .\deploy\signup.ps1." } }
  if ($signUp.host -cnotmatch '^[a-z0-9-]+\.ciamlogin\.com$') { throw "$EnvironmentFile`: signUp.host must be <name>.ciamlogin.com." }
  if ($signUp.tenantId -eq $Environment.tenantId) { throw "$EnvironmentFile`: signUp.tenantId must be a tenant of its own, not the platform's." }
}

if (-not $SkipBuild) {
  # Build context: this repo + the Wandtafel files the platform serves (outside OneDrive).
  $ctx = Join-Path $BuildDir 'ctx'
  if (Test-Path $ctx) { Remove-Item -Recurse -Force $ctx }
  New-Item -ItemType Directory -Force $ctx, "$ctx\wandtafel" | Out-Null
  foreach ($f in 'Dockerfile', '.dockerignore', 'package.json', 'package-lock.json', 'server.js') { if (Test-Path "$root\$f") { Copy-Item "$root\$f" $ctx } }
  foreach ($d in 'modes', 'lib', 'public') { Copy-Item -Recurse "$root\$d" "$ctx\$d" }
  foreach ($f in 'index.html', 'styles.css') { Copy-Item "$AppDir\$f" "$ctx\wandtafel" }
  foreach ($d in 'src', 'vendor') { Copy-Item -Recurse "$AppDir\$d" "$ctx\wandtafel\$d" }
  Write-Host "Building $acr/wandtafel-host:$tag in the registry ..."
  az acr build -r $out.acrName -t "wandtafel-host:$tag" --platform linux/amd64 $ctx -o none
  if ($LASTEXITCODE) { throw 'Registry build failed' }
}

Connect-PlatformCluster $out

# Manifests
$vars = @{
  ACR = $acr; TAG = $tag; PORTAL_HOST = $PortalHost; APP_HOST = $AppHost; APP_CLIENT_ID = $appClientId
  GATEWAY_CLIENT_ID = $out.gatewayClientId; TENANT_ID = $out.tenantId; STORAGE = $out.storageAccountName
  KEYVAULT_URI = $out.keyVaultUri.TrimEnd('/'); SPEECH_ENDPOINT = $out.speechEndpoint.TrimEnd('/')
  ILB_IP = $out.network.ilbIp; PE_SUBNET = $out.network.privateEndpointSubnet; APISERVER_SUBNET = $out.network.apiServerSubnet
  IDLE_MINUTES = "$IdleMinutes"; MAX_USERS = "$MaxUsers"
  # Admin view: cost of both resource groups (platform and cluster nodes) and the monthly budget.
  COST_SCOPES = (@($out.resourceGroup, $(if ($out.nodeResourceGroup) { $out.nodeResourceGroup } else { "$($out.resourceGroup)-aks-nodes" })) | ForEach-Object { "/subscriptions/$($Platform.Subscription)/resourceGroups/$_" }) -join ','
  BUDGET_AMOUNT = "$($out.budgetAmount)"
  # AI at the operator's cost (deploy\environment.json, sharedAi): off without that section. Limits in US dollars.
  SHARED_AI = $(if ($Environment.sharedAi.enabled -eq $true) { '1' } else { '0' })
  SHARED_AI_DAY_LIMIT = "$($Environment.sharedAi.dayLimitUsd)"
  SHARED_AI_MONTH_LIMIT = "$($Environment.sharedAi.monthLimitUsd)"
  SIGNUP_TENANT_ID = $(if ($signUp.enabled -eq $true) { $signUp.tenantId } else { '' })
  SIGNUP_HOST = $(if ($signUp.enabled -eq $true) { $signUp.host } else { '' })
  SIGNUP_CLIENT_ID = $(if ($signUp.enabled -eq $true) { $signUp.appId } else { '' })
}
$yaml = Get-Content -Raw (Join-Path $PSScriptRoot 'k8s\wandtafel.yaml')
foreach ($k in $vars.Keys) { $yaml = $yaml.Replace('${' + $k + '}', $vars[$k]) }
if ($yaml -match '\$\{[A-Z_]+\}') { throw "Unreplaced placeholder: $($Matches[0])" }
$yaml | kubectl apply -f -
if ($LASTEXITCODE) { throw 'kubectl apply failed' }

# TLS: one self-signed certificate for both names (private pilot), kept on this PC encrypted for the current Windows
# user, so a new cluster gets the same certificate and the client VMs keep trusting it.
$tlsFile = Join-Path $BuildDir 'tls\gateway-tls.dpapi'
$certFile = Join-Path $BuildDir 'wandtafel-internal.cer'
Add-Type -AssemblyName System.Security
if ($NewCertificate -or -not (Test-Path $tlsFile)) {
  $rsa = [System.Security.Cryptography.RSA]::Create(3072)
  $req = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new("CN=$PortalHost, O=Wandtafel Pilot", $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $san = [System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
  $san.AddDnsName($PortalHost); $san.AddDnsName($AppHost)
  $req.CertificateExtensions.Add($san.Build())
  $req.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false, $false, 0, $true))
  $req.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new([System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]'DigitalSignature, KeyEncipherment', $true))
  $eku = [System.Security.Cryptography.OidCollection]::new(); [void]$eku.Add([System.Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.1'))
  $req.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($eku, $false))
  $cert = $req.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-5), [DateTimeOffset]::UtcNow.AddYears(2))
  $pem = @{ crt = $cert.ExportCertificatePem(); key = $rsa.ExportPkcs8PrivateKeyPem() } | ConvertTo-Json -Compress
  New-Item -ItemType Directory -Force (Split-Path $tlsFile) | Out-Null
  [IO.File]::WriteAllBytes($tlsFile, [Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($pem), $null, 'CurrentUser'))
  Write-Host "New TLS certificate (thumbprint $($cert.Thumbprint)). Trust its public part on the client VMs: $certFile"
}
$pem = [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($tlsFile), $null, 'CurrentUser')) | ConvertFrom-Json
$cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::CreateFromPem($pem.crt)
[IO.File]::WriteAllBytes($certFile, $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert))
$b64 = { param($s) [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($s)) }
$current = kubectl -n wandtafel get secret gateway-tls -o jsonpath='{.data.tls\.crt}' 2>$null
if ($current -ne (& $b64 $pem.crt)) {
  @"
apiVersion: v1
kind: Secret
metadata:
  name: gateway-tls
  namespace: wandtafel
type: kubernetes.io/tls
data:
  tls.crt: $(& $b64 $pem.crt)
  tls.key: $(& $b64 $pem.key)
"@ | kubectl apply -f - | Out-Null
  kubectl -n wandtafel rollout restart deployment/gateway | Out-Null
}

kubectl -n wandtafel rollout status deployment/gateway --timeout=300s
kubectl -n wandtafel get svc gateway -o wide
Write-Host "Deployed wandtafel-host:$tag (certificate $($cert.Thumbprint)). Portal: https://$PortalHost/  App: https://$AppHost/"
