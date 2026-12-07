# Shared settings for the deploy scripts (dot-sourced): own Azure CLI profile, kubectl/kubelogin, deployment outputs.
$Ops = Join-Path $env:LOCALAPPDATA 'wandtafel-ops'
$OpsBin = Join-Path $Ops 'bin'
$Kubeconfig = Join-Path $Ops 'kubeconfig'
$BuildDir = Join-Path $env:LOCALAPPDATA 'wandtafel-build'
if (-not $env:AZURE_CONFIG_DIR) { $env:AZURE_CONFIG_DIR = Join-Path $Ops 'azcfg' }
if (Test-Path $OpsBin) { $env:PATH = "$OpsBin;$env:PATH" }
$env:PYTHONIOENCODING = 'utf-8'

$Platform = @{
  Tenant       = '95a89542-21b4-4fb2-b2b6-c91aa4cceaa6'
  Subscription = 'a1646ab0-a469-4c5a-a2db-44a7e61a87f2'
  Location     = 'switzerlandnorth'
  Deployment   = 'wandtafel'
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
