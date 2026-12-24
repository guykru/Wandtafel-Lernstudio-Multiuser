# Lets people register themselves (docs\betrieb.md, "Registrierung"). Needs an external tenant (Microsoft Entra External ID),
# created once in the Entra admin center, and an account there that may create apps and grant consent.
#   .\deploy\signup.ps1 -TenantId <id of the external tenant> -HostName <name>.ciamlogin.com
# Idempotent. In the external tenant it creates or updates the app registration "Wandtafel Registrierung": web sign-in,
# no client secret (the gateway uses its service account token), no app roles (admins only come from the platform's own
# tenant). It saves the ids in the environment file and leaves `enabled` as it is. The user flow is added by hand.
param(
  [Parameter(Mandatory)][ValidatePattern('^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$')][string]$TenantId,
  [Parameter(Mandatory)][ValidatePattern('^[a-z0-9-]+\.ciamlogin\.com$')][string]$HostName,
  [string]$PortalHost,
  [string]$ServiceAccount = 'system:serviceaccount:wandtafel:gateway'
)
$ErrorActionPreference = 'Stop'
$TenantId = $TenantId.ToLowerInvariant() # the tokens name it in lower case
. (Join-Path $PSScriptRoot 'common.ps1')
if ($TenantId -eq $Environment.tenantId) { throw 'The external tenant must be a tenant of its own, not the platform''s.' }
$graph = 'https://graph.microsoft.com/v1.0'
$out = Get-PlatformOutputs
if (-not $out) { throw 'Run .\deploy\infra.ps1 deploy first.' }
if (-not $PortalHost) { $PortalHost = "portal.$($out.dnsZone)" }

function Invoke-Graph($method, $url, $body, [string[]]$query = @()) {
  $qp = if ($query.Count) { @('--uri-parameters') + $query } else { @() }
  if ($body) {
    $f = New-TemporaryFile
    $body | ConvertTo-Json -Depth 10 -Compress | Set-Content -Encoding utf8 $f
    try { $r = az rest --method $method --url $url --body "@$f" --headers 'Content-Type=application/json' @qp -o json } finally { Remove-Item $f }
  } else { $r = az rest --method $method --url $url @qp -o json }
  if ($LASTEXITCODE -ne 0) { throw "Graph $method $url $query failed" }
  if ($r) { $r | ConvertFrom-Json }
}

# A separate CLI profile, so the sign-in to the platform's own tenant stays as it is.
$previous = $env:AZURE_CONFIG_DIR
$env:AZURE_CONFIG_DIR = Join-Path $Ops 'azcfg-signup'
try {
  $current = az account show --query tenantId -o tsv 2>$null
  if ($current -ne $TenantId) {
    az login --tenant $TenantId --allow-no-subscriptions -o none
    if ($LASTEXITCODE) { throw 'Sign-in to the external tenant failed' }
  }
  if ((az account show --query tenantId -o tsv) -ne $TenantId) { throw 'Signed in to another tenant than -TenantId.' }

  $name = 'Wandtafel Registrierung'
  $appBody = @{
    displayName = $name
    # redirectUris: where people return after signing in and after signing out
    signInAudience = 'AzureADMyOrg'
    web = @{ redirectUris = @("https://$PortalHost/auth/account/callback", "https://$PortalHost/"); implicitGrantSettings = @{ enableIdTokenIssuance = $false; enableAccessTokenIssuance = $false } }
    requiredResourceAccess = @(@{ resourceAppId = '00000003-0000-0000-c000-000000000000'; resourceAccess = @(
      @{ id = '37f7f235-527c-4136-accd-4a02d197296e'; type = 'Scope' },  # openid
      @{ id = '14dad69e-099b-42c9-810b-d002981feec1'; type = 'Scope' },  # profile
      @{ id = '64a6cdd6-aab1-4aaf-94b8-3cc8405e90d0'; type = 'Scope' }   # email
    ) })
    optionalClaims = @{ idToken = @(@{ name = 'email'; essential = $false }) }
  }
  # By the saved id; on the first run by the exact name (none or exactly one).
  $known = if ($Environment.signUp.tenantId -eq $TenantId) { $Environment.signUp.appId }
  $filter = if ($known) { "appId eq '$known'" } else { "displayName eq '$name'" }
  $apps = @((Invoke-Graph get "$graph/applications" $null @("`$filter=$filter")).value | Where-Object { $_ })
  if ($apps.Count -gt 1) { throw "Several apps are named '$name' in the external tenant. Put the right appId into $EnvironmentFile under 'signUp'." }
  if ($known -and -not $apps.Count) { throw "The app $known no longer exists in the external tenant. Remove signUp.appId from $EnvironmentFile to create a new one." }
  if ($apps.Count) { $app = $apps[0]; Invoke-Graph patch "$graph/applications/$($app.id)" $appBody | Out-Null }
  else { $app = Invoke-Graph post "$graph/applications" $appBody }

  $fic = (Invoke-Graph get "$graph/applications/$($app.id)/federatedIdentityCredentials").value | Where-Object name -eq 'wandtafel-gateway' | Select-Object -First 1
  $ficBody = @{ name = 'wandtafel-gateway'; issuer = $out.oidcIssuer; subject = $ServiceAccount; audiences = @('api://AzureADTokenExchange'); description = 'AKS service account wandtafel/gateway' }
  if (-not $fic) { Invoke-Graph post "$graph/applications/$($app.id)/federatedIdentityCredentials" $ficBody | Out-Null }
  elseif ($fic.issuer -ne $out.oidcIssuer -or $fic.subject -ne $ServiceAccount) {
    $ficBody.Remove('name')
    Invoke-Graph patch "$graph/applications/$($app.id)/federatedIdentityCredentials/$($fic.id)" $ficBody | Out-Null
  }

  $sp = (Invoke-Graph get "$graph/servicePrincipals" $null @("`$filter=appId eq '$($app.appId)'")).value | Select-Object -First 1
  if (-not $sp) { $sp = Invoke-Graph post "$graph/servicePrincipals" @{ appId = $app.appId; tags = @('WindowsAzureActiveDirectoryIntegratedApp') } }
  $graphSp = (Invoke-Graph get "$graph/servicePrincipals" $null @("`$filter=appId eq '00000003-0000-0000-c000-000000000000'")).value[0]
  $grant = (Invoke-Graph get "$graph/oauth2PermissionGrants" $null @("`$filter=clientId eq '$($sp.id)' and resourceId eq '$($graphSp.id)'")).value | Select-Object -First 1
  if (-not $grant) { Invoke-Graph post "$graph/oauth2PermissionGrants" @{ clientId = $sp.id; consentType = 'AllPrincipals'; resourceId = $graphSp.id; scope = 'openid profile email' } | Out-Null }
} finally { $env:AZURE_CONFIG_DIR = $previous }

$Environment | Add-Member -Force -NotePropertyName signUp -NotePropertyValue ([pscustomobject][ordered]@{ enabled = ($Environment.signUp.enabled -eq $true); tenantId = $TenantId; host = $HostName; appId = $app.appId })
$Environment | ConvertTo-Json -Depth 20 | Set-Content -Encoding utf8 $EnvironmentFile
Write-Host "Saved in $EnvironmentFile (signUp). Next: add the app to a sign-up and sign-in user flow in the external tenant, set signUp.enabled to true and run .\deploy\deploy.ps1."
