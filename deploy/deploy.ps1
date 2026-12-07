# Builds the platform image in ACR and deploys the gateway to vdpoc-aks (private: internal load balancer).
#   .\deploy\deploy.ps1                 build + deploy
#   .\deploy\deploy.ps1 -SkipBuild      deploy the image of the current commits again
#   .\deploy\deploy.ps1 -NewCertificate replace the self-signed TLS certificate (then trust it again on the VMs)
# Prerequisites: deploy\wandtafel.bicep and deploy\entra.ps1 have run; Azure CLI signed in (poc.ps1 login).
param(
  [string]$ResourceGroup = 'learning',
  [string]$Cluster = 'vdpoc-aks',
  [string]$PortalHost = 'portal.wandtafel.internal',
  [string]$AppHost = 'app.wandtafel.internal',
  [string]$IlbIp = '10.10.3.250',
  [string]$AppDir = (Join-Path $PSScriptRoot '..\..\wandtafel'),
  [int]$IdleMinutes = 30,
  [int]$MaxUsers = 8,
  [switch]$SkipBuild,
  [switch]$NewCertificate
)
$ErrorActionPreference = 'Stop'
if (-not $env:AZURE_CONFIG_DIR) { $env:AZURE_CONFIG_DIR = Join-Path $env:LOCALAPPDATA 'videodemo-poc\azcfg' }
$bin = Join-Path $env:LOCALAPPDATA 'videodemo-poc\bin'
$env:PATH = "$bin;$env:PATH"
$work = Join-Path $env:LOCALAPPDATA 'wandtafel-build'
New-Item -ItemType Directory -Force $work | Out-Null
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$AppDir = Resolve-Path $AppDir

# Settings from the Bicep deployment and Entra
$out = az deployment group show -g $ResourceGroup -n wandtafel-platform --query properties.outputs -o json | ConvertFrom-Json
$appClientId = az ad app list --display-name 'Wandtafel Platform (pilot)' --query '[0].appId' -o tsv
if (-not $appClientId) { throw 'Run deploy\entra.ps1 first.' }
$acr = $out.acrLoginServer.value
$apiServerFqdn = az aks show -g $ResourceGroup -n $Cluster --query fqdn -o tsv
$apiServerIp = ([System.Net.Dns]::GetHostAddresses($apiServerFqdn) | Where-Object AddressFamily -eq 'InterNetwork' | Select-Object -First 1).IPAddressToString

$hostSha = git -C $root rev-parse --short HEAD
$appSha = git -C $AppDir rev-parse --short HEAD
$dirty = (git -C $root status --porcelain) -or (git -C $AppDir status --porcelain -- index.html styles.css src vendor)
$tag = "h$hostSha-a$appSha" + $(if ($dirty) { '-' + (Get-Date -Format 'MMddHHmm') } else { '' })

if (-not $SkipBuild) {
  # Build context: this repo + the Wandtafel files the platform serves (outside OneDrive).
  $ctx = Join-Path $work 'ctx'
  if (Test-Path $ctx) { Remove-Item -Recurse -Force $ctx }
  New-Item -ItemType Directory -Force $ctx, "$ctx\wandtafel" | Out-Null
  foreach ($f in 'Dockerfile', '.dockerignore', 'package.json', 'package-lock.json', 'server.js') { if (Test-Path "$root\$f") { Copy-Item "$root\$f" $ctx } }
  foreach ($d in 'modes', 'lib', 'public') { Copy-Item -Recurse "$root\$d" "$ctx\$d" }
  foreach ($f in 'index.html', 'styles.css') { Copy-Item "$AppDir\$f" "$ctx\wandtafel" }
  foreach ($d in 'src', 'vendor') { Copy-Item -Recurse "$AppDir\$d" "$ctx\wandtafel\$d" }
  Write-Host "Building $acr/wandtafel-host:$tag in ACR ..."
  az acr build -r $acr.Split('.')[0] -t "wandtafel-host:$tag" --platform linux/amd64 $ctx -o none
  if ($LASTEXITCODE) { throw 'ACR build failed' }
}

$kc = Join-Path $env:LOCALAPPDATA 'videodemo-poc\kubeconfig'
az aks get-credentials -g $ResourceGroup -n $Cluster --file $kc --overwrite-existing -o none
kubelogin convert-kubeconfig -l azurecli --kubeconfig $kc
$env:KUBECONFIG = $kc

# Manifests
$vars = @{
  ACR = $acr; TAG = $tag; PORTAL_HOST = $PortalHost; APP_HOST = $AppHost; APP_CLIENT_ID = $appClientId
  GATEWAY_CLIENT_ID = $out.gatewayClientId.value; TENANT_ID = $out.tenantId.value; STORAGE = $out.storageAccountName.value
  KEYVAULT_URI = $out.keyVaultUri.value.TrimEnd('/'); SPEECH_ENDPOINT = $out.speechEndpoint.value.TrimEnd('/')
  ILB_IP = $IlbIp; IDLE_MINUTES = "$IdleMinutes"; MAX_USERS = "$MaxUsers"; API_SERVER_IP = $apiServerIp
}
$yaml = Get-Content -Raw (Join-Path $PSScriptRoot 'k8s\wandtafel.yaml')
foreach ($k in $vars.Keys) { $yaml = $yaml.Replace('${' + $k + '}', $vars[$k]) }
if ($yaml -match '\$\{[A-Z_]+\}') { throw "Unreplaced placeholder: $($Matches[0])" }
$yaml | kubectl apply -f -
if ($LASTEXITCODE) { throw 'kubectl apply failed' }

# TLS: a self-signed certificate for both names (private pilot). Its public part must be trusted on the client VMs.
$certFile = Join-Path $work 'wandtafel-internal.cer'
kubectl -n wandtafel get secret gateway-tls -o name 2>$null | Out-Null
if ($LASTEXITCODE -or $NewCertificate) {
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
  $b64 = { param($s) [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($s)) }
  $secret = @"
apiVersion: v1
kind: Secret
metadata:
  name: gateway-tls
  namespace: wandtafel
type: kubernetes.io/tls
data:
  tls.crt: $(& $b64 $cert.ExportCertificatePem())
  tls.key: $(& $b64 $rsa.ExportPkcs8PrivateKeyPem())
"@
  $secret | kubectl apply -f - | Out-Null
  [IO.File]::WriteAllBytes($certFile, $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert))
  Write-Host "New TLS certificate (thumbprint $($cert.Thumbprint)), public part: $certFile"
  kubectl -n wandtafel rollout restart deployment/gateway | Out-Null
}

kubectl -n wandtafel rollout status deployment/gateway --timeout=300s
kubectl -n wandtafel get svc gateway -o wide
Write-Host "Deployed wandtafel-host:$tag. Portal: https://$PortalHost/  App: https://$AppHost/"
