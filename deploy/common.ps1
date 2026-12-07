# Shared settings for the deploy scripts (dot-sourced): own Azure CLI profile, kubectl/kubelogin, deployment outputs.
$Ops = Join-Path $env:LOCALAPPDATA 'wandtafel-ops'
$OpsBin = Join-Path $Ops 'bin'
$Kubeconfig = Join-Path $Ops 'kubeconfig'
$BuildDir = Join-Path $env:LOCALAPPDATA 'wandtafel-build'
if (-not $env:AZURE_CONFIG_DIR) { $env:AZURE_CONFIG_DIR = Join-Path $Ops 'azcfg' }
if (Test-Path $OpsBin) { $env:PATH = "$OpsBin;$env:PATH" }
$env:PYTHONIOENCODING = 'utf-8'

# Values of this environment (tenant, subscription, hub, client networks): deploy\environment.json, not committed.
# Start from deploy\environment.example.json; WT_ENVIRONMENT may point to another file.
$EnvironmentFile = if ($env:WT_ENVIRONMENT) { $env:WT_ENVIRONMENT } else { Join-Path $PSScriptRoot 'environment.json' }
if (-not (Test-Path $EnvironmentFile)) {
  throw "Missing $EnvironmentFile. Copy deploy\environment.example.json to deploy\environment.json and fill in your values (docs\konfiguration.md)."
}
$Environment = Get-Content -Raw $EnvironmentFile | ConvertFrom-Json
foreach ($k in 'tenantId', 'subscriptionId', 'location') {
  if (-not $Environment.$k) { throw "$EnvironmentFile`: '$k' is missing." }
}
$Platform = @{
  Tenant       = $Environment.tenantId
  Subscription = $Environment.subscriptionId
  Location     = $Environment.location
  Deployment   = if ($Environment.deploymentName) { $Environment.deploymentName } else { 'wandtafel' }
}

# Outputs of the subscription deployment (main.bicep) as a hashtable, or $null before the first deployment.
function Get-PlatformOutputs {
  $json = az deployment sub show --subscription $Platform.Subscription -n $Platform.Deployment --query properties.outputs -o json 2>$null
  if ($LASTEXITCODE -or -not $json) { return $null }
  $outputs = @{}
  ($json | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $outputs[$_.Name] = $_.Value.value }
  $outputs
}

# kubectl against the platform cluster (Entra sign-in through the Azure CLI profile).
function Connect-PlatformCluster($outputs) {
  if (-not (Test-Path "$OpsBin\kubelogin.exe")) {
    New-Item -ItemType Directory -Force $OpsBin | Out-Null
    az aks install-cli --install-location "$OpsBin\kubectl.exe" --kubelogin-install-location "$OpsBin\kubelogin.exe" -o none
    $env:PATH = "$OpsBin;$env:PATH"
  }
  az aks get-credentials --subscription $Platform.Subscription -g $outputs.resourceGroup -n $outputs.aksName --file $Kubeconfig --overwrite-existing -o none
  if ($LASTEXITCODE) { throw 'az aks get-credentials failed' }
  kubelogin convert-kubeconfig -l azurecli --kubeconfig $Kubeconfig
  $env:KUBECONFIG = $Kubeconfig
}
