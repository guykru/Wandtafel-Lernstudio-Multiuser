# Wandtafel platform infrastructure (Bicep, deploy\main.bicep): sign in, preview, deploy, start, stop, status.
#   .\deploy\infra.ps1 login      Azure sign-in with MFA (this tenant rejects create/change/delete calls without MFA)
#   .\deploy\infra.ps1 whatif     preview what a deployment would change
#   .\deploy\infra.ps1 deploy     deploy everything (spoke, hub peering and firewall rules, platform, client routes, budget)
#   .\deploy\infra.ps1 start      start the cluster (stopped = no node cost; disks and data stay)
#   .\deploy\infra.ps1 stop
#   .\deploy\infra.ps1 status
# Afterwards: .\deploy\entra.ps1 (sign-in app) and .\deploy\deploy.ps1 (image and Kubernetes objects).
# Settings for this environment are in deploy\environment.json (from environment.example.json, not committed). The
# scripts use their own Azure CLI profile (%LOCALAPPDATA%\wandtafel-ops\azcfg), so your normal az sign-in stays as it is.
param(
  [Parameter(Mandatory)][ValidateSet('login', 'whatif', 'deploy', 'start', 'stop', 'status')][string]$Action
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')
$template = Join-Path $PSScriptRoot 'main.bicep'
New-Item -ItemType Directory -Force $BuildDir | Out-Null

# The registry (Basic) sends image layers from a shared blob host. The firewall must allow exactly that host, so
# ask the registry: download the first layer of an image without following the redirect.
function Get-AcrDataHost([string]$acrName) {
  $reg = "$acrName.azurecr.io"
  $repo = az acr repository list -n $acrName --subscription $Platform.Subscription -o tsv 2>$null | Select-Object -First 1
  $temporary = $false
  if (-not $repo) {
    az acr import -n $acrName --subscription $Platform.Subscription --source mcr.microsoft.com/azurelinux/busybox:1.36 --image probe/busybox:1.36 -o none
    if ($LASTEXITCODE) { throw 'az acr import failed' }
    $repo = 'probe/busybox'; $temporary = $true
  }
  try {
    $tag = az acr repository show-tags -n $acrName --subscription $Platform.Subscription --repository $repo --orderby time_desc --top 1 -o tsv | Select-Object -First 1
    $refresh = az acr login -n $acrName --subscription $Platform.Subscription --expose-token --query accessToken -o tsv 2>$null
    $access = (Invoke-RestMethod -Method Post -Uri "https://$reg/oauth2/token" -Body @{ grant_type = 'refresh_token'; service = $reg; scope = "repository:${repo}:pull"; refresh_token = $refresh }).access_token
    $headers = @{ Authorization = "Bearer $access"; Accept = 'application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json' }
    $manifest = Invoke-RestMethod -Uri "https://$reg/v2/$repo/manifests/$tag" -Headers $headers
    if ($manifest.manifests) { $manifest = Invoke-RestMethod -Uri "https://$reg/v2/$repo/manifests/$($manifest.manifests[0].digest)" -Headers $headers }
    $request = [System.Net.HttpWebRequest]::Create("https://$reg/v2/$repo/blobs/$($manifest.layers[0].digest)")
    $request.AllowAutoRedirect = $false
    $request.Headers.Add('Authorization', "Bearer $access")
    try { $response = $request.GetResponse() } catch [System.Net.WebException] { $response = $_.Exception.Response }
    try { $location = $response.Headers['Location'] } finally { $response.Close() }
    if (-not $location) { throw "Registry $reg did not redirect the layer download." }
    ([uri]$location).Host
  } finally {
    if ($temporary) { az acr repository delete -n $acrName --subscription $Platform.Subscription --repository $repo --yes -o none }
  }
}

# ARM parameter file from deploy\environment.json: everything under "parameters", plus the location.
function Write-ParameterFile {
  $values = [ordered]@{ location = @{ value = $Platform.Location } }
  if ($Environment.parameters) { $Environment.parameters.PSObject.Properties | ForEach-Object { $values[$_.Name] = @{ value = $_.Value } } }
  $file = Join-Path $BuildDir 'main.parameters.json'
  @{ '$schema' = 'https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#'; contentVersion = '1.0.0.0'; parameters = $values } |
    ConvertTo-Json -Depth 20 | Set-Content -Encoding utf8 $file
  $file
}

function Get-DeploymentArguments([string]$acrDataHost) {
  $me = az ad signed-in-user show --query id -o tsv
  # Defender for Containers writes to the subscription's default workspace in the platform's region, unless set.
  $defender = $Environment.parameters.defenderWorkspaceId
  if (-not $defender) {
    $defender = az resource list --subscription $Platform.Subscription --resource-type Microsoft.OperationalInsights/workspaces `
      --query "[?starts_with(name, 'DefaultWorkspace-$($Platform.Subscription)') && location=='$($Platform.Location)'].id | sort(@) | [0]" -o tsv 2>$null
  }
  @('--subscription', $Platform.Subscription, '--name', $Platform.Deployment, '--location', $Platform.Location,
    '--template-file', $template, '--parameters', "@$(Write-ParameterFile)",
    '--parameters', "adminObjectId=$me", "acrDataHost=$acrDataHost", "defenderWorkspaceId=$defender", "signUpHost=$($Environment.signUp.host)")
}

# Only the hub module (firewall rules), with the parameters main.bicep used plus the registry's blob host.
function Update-HubRules($outputs, [string]$acrDataHost) {
  $p = $outputs.hubParameters
  $p.acrDataHost = $acrDataHost
  $file = Join-Path $BuildDir 'hub.parameters.json'
  $values = [ordered]@{}
  $p.PSObject.Properties | ForEach-Object { $values[$_.Name] = @{ value = $_.Value } }
  @{ '$schema' = 'https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#'; contentVersion = '1.0.0.0'; parameters = $values } |
    ConvertTo-Json -Depth 10 | Set-Content -Encoding utf8 $file
  Write-Host "Firewall rules: allowing the registry's blob host $acrDataHost ..."
  az deployment group create --subscription $p.hub.subscriptionId -g $p.hub.resourceGroup -n "$($Platform.Deployment)-hub-rules" `
    --template-file (Join-Path $PSScriptRoot 'modules\hub.bicep') --parameters "@$file" -o none
  if ($LASTEXITCODE) { throw 'Hub deployment failed' }
}

if ($Action -ne 'login') { az account set --subscription $Platform.Subscription | Out-Null }

switch ($Action) {
  'login' {
    $claims = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('{"access_token":{"amr":{"essential":true,"values":["mfa"]}},"id_token":{"amr":{"essential":true,"values":["mfa"]}}}'))
    az account clear
    az login --tenant $Platform.Tenant --claims-challenge $claims -o none
    az account set --subscription $Platform.Subscription
  }
  'whatif' {
    $outputs = Get-PlatformOutputs
    $dataHost = if ($outputs) { Get-AcrDataHost $outputs.acrName } else { '' }
    az deployment sub what-if @(Get-DeploymentArguments $dataHost)
  }
  'deploy' {
    $outputs = Get-PlatformOutputs
    $dataHost = if ($outputs) { Get-AcrDataHost $outputs.acrName } else { '' }
    Write-Host 'Deploying main.bicep (first run: 15-25 minutes; the firewall policy alone takes several minutes per change) ...'
    az deployment sub create @(Get-DeploymentArguments $dataHost) -o none
    if ($LASTEXITCODE) { throw 'Deployment failed' }
    $outputs = Get-PlatformOutputs
    if (-not $dataHost) { Update-HubRules $outputs (Get-AcrDataHost $outputs.acrName) }
    [pscustomobject]@{
      resourceGroup = $outputs.resourceGroup; cluster = $outputs.aksName; registry = $outputs.acrLoginServer
      gateway = "$($outputs.network.ilbIp) (portal.$($outputs.dnsZone), app.$($outputs.dnsZone))"
      next = '.\deploy\entra.ps1, then .\deploy\deploy.ps1'
    } | Format-List
  }
  'start' { $o = Get-PlatformOutputs; az aks start --subscription $Platform.Subscription -g $o.resourceGroup -n $o.aksName }
  'stop' { $o = Get-PlatformOutputs; az aks stop --subscription $Platform.Subscription -g $o.resourceGroup -n $o.aksName }
  'status' {
    $o = Get-PlatformOutputs
    if (-not $o) { 'Not deployed yet.'; return }
    az aks show --subscription $Platform.Subscription -g $o.resourceGroup -n $o.aksName --query '{power:powerState.code, state:provisioningState, version:currentKubernetesVersion, nodes:agentPoolProfiles[0].count}' -o json
  }
}
