# Stores or replaces the operator's Anthropic key (AI at the operator's cost) in Key Vault. The key is typed in hidden,
# goes to Azure as a secure deployment parameter (not kept in the deployment history) and is written to no file.
#   .\deploy\ai-key.ps1
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')
$out = Get-PlatformOutputs
if (-not $out) { throw 'The platform is not deployed yet (infra.ps1 deploy).' }

$secure = Read-Host 'Anthropic API key (input hidden)' -AsSecureString
$key = [System.Net.NetworkCredential]::new('', $secure).Password.Trim()
if ($key -notmatch '^sk-ant-api[A-Za-z0-9_-]{20,}$') { throw 'This is not an Anthropic API key (sk-ant-api...). Admin keys and subscription tokens do not belong here.' }
try {
  $env:WT_AI_KEY = $key
  $env:WT_KEYVAULT_NAME = ([Uri]$out.keyVaultUri).Host.Split('.')[0]
  az deployment group create --subscription $Platform.Subscription -g $out.resourceGroup -n wandtafel-ai-key --parameters (Join-Path $PSScriptRoot 'ai-key.bicepparam') -o none
  if ($LASTEXITCODE) { throw 'Storing the key failed' }
} finally { Remove-Item Env:WT_AI_KEY, Env:WT_KEYVAULT_NAME -ErrorAction SilentlyContinue; $key = $null }
Write-Host 'Stored. The gateway uses it within 5 minutes.'
