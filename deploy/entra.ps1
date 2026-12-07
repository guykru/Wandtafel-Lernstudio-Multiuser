# Entra objects for the Wandtafel platform (in the platform's tenant). Idempotent; run with an account that may create apps
# and grant admin consent (e.g. Global Administrator activated in PIM).
#   .\deploy\entra.ps1
# Creates or updates:
#  - security group "Wandtafel Pilot" (only its members may sign in)
#  - app registration "Wandtafel Platform (pilot)": web sign-in for the portal, no client secret; the gateway
#    authenticates with a federated credential (its Kubernetes service account token)
#  - service principal with "assignment required" and the group assigned
param(
  [string]$PortalHost,
  [string]$ServiceAccount = 'system:serviceaccount:wandtafel:gateway'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')
$graph = 'https://graph.microsoft.com/v1.0'
function Invoke-Graph($method, $url, $body) {
  if ($body) {
    $f = New-TemporaryFile
    $body | ConvertTo-Json -Depth 10 -Compress | Set-Content -Encoding utf8 $f
    try { $r = az rest --method $method --url $url --body "@$f" --headers 'Content-Type=application/json' -o json } finally { Remove-Item $f }
  } else { $r = az rest --method $method --url $url -o json }
  if ($LASTEXITCODE -ne 0) { throw "Graph $method $url failed" }
  if ($r) { $r | ConvertFrom-Json }
}

$out = Get-PlatformOutputs
if (-not $out) { throw 'Run .\deploy\infra.ps1 deploy first.' }
$issuer = $out.oidcIssuer
if (-not $PortalHost) { $PortalHost = "portal.$($out.dnsZone)" }
$me = az ad signed-in-user show --query id -o tsv

# Group
$group = (Invoke-Graph get "$graph/groups?`$filter=displayName eq 'Wandtafel Pilot'").value | Select-Object -First 1
if (-not $group) {
  $group = Invoke-Graph post "$graph/groups" @{ displayName = 'Wandtafel Pilot'; description = 'Members may sign in to the Wandtafel platform (pilot).'; mailEnabled = $false; mailNickname = 'wandtafel-pilot'; securityEnabled = $true }
}
$members = (Invoke-Graph get "$graph/groups/$($group.id)/members?`$select=id").value.id
if ($members -notcontains $me) { Invoke-Graph post "$graph/groups/$($group.id)/members/`$ref" @{ '@odata.id' = "$graph/directoryObjects/$me" } | Out-Null }

# App registration
$redirect = "https://$PortalHost/auth/callback"
$appBody = @{
  displayName = 'Wandtafel Platform (pilot)'
  signInAudience = 'AzureADMyOrg'
  web = @{ redirectUris = @($redirect); implicitGrantSettings = @{ enableIdTokenIssuance = $false; enableAccessTokenIssuance = $false } }
  requiredResourceAccess = @(@{ resourceAppId = '00000003-0000-0000-c000-000000000000'; resourceAccess = @(
    @{ id = '37f7f235-527c-4136-accd-4a02d197296e'; type = 'Scope' },  # openid
    @{ id = '14dad69e-099b-42c9-810b-d002981feec1'; type = 'Scope' },  # profile
    @{ id = '64a6cdd6-aab1-4aaf-94b8-3cc8405e90d0'; type = 'Scope' }   # email
  ) })
  optionalClaims = @{ idToken = @(@{ name = 'email'; essential = $false }) }
}
$app = (Invoke-Graph get "$graph/applications?`$filter=displayName eq 'Wandtafel Platform (pilot)'").value | Select-Object -First 1
if (-not $app) { $app = Invoke-Graph post "$graph/applications" $appBody }
else {
  $uris = @($app.web.redirectUris) + $redirect | Select-Object -Unique
  $appBody.web.redirectUris = @($uris)
  Invoke-Graph patch "$graph/applications/$($app.id)" $appBody | Out-Null
}

# Federated credential: the gateway's service account token instead of a client secret. A new cluster has a new
# issuer, so the existing credential is pointed at it.
$fics = (Invoke-Graph get "$graph/applications/$($app.id)/federatedIdentityCredentials").value
$fic = $fics | Where-Object name -eq 'wandtafel-gateway' | Select-Object -First 1
$ficBody = @{ name = 'wandtafel-gateway'; issuer = $issuer; subject = $ServiceAccount; audiences = @('api://AzureADTokenExchange'); description = 'AKS service account wandtafel/gateway' }
if (-not $fic) { Invoke-Graph post "$graph/applications/$($app.id)/federatedIdentityCredentials" $ficBody | Out-Null }
elseif ($fic.issuer -ne $issuer -or $fic.subject -ne $ServiceAccount) {
  $ficBody.Remove('name')
  Invoke-Graph patch "$graph/applications/$($app.id)/federatedIdentityCredentials/$($fic.id)" $ficBody | Out-Null
}

# Service principal: only assigned users and groups may sign in
$sp = (Invoke-Graph get "$graph/servicePrincipals?`$filter=appId eq '$($app.appId)'").value | Select-Object -First 1
if (-not $sp) { $sp = Invoke-Graph post "$graph/servicePrincipals" @{ appId = $app.appId; appRoleAssignmentRequired = $true; tags = @('WindowsAzureActiveDirectoryIntegratedApp') } }
else { Invoke-Graph patch "$graph/servicePrincipals/$($sp.id)" @{ appRoleAssignmentRequired = $true } | Out-Null }
$assigned = (Invoke-Graph get "$graph/servicePrincipals/$($sp.id)/appRoleAssignedTo").value.principalId
if ($assigned -notcontains $group.id) {
  Invoke-Graph post "$graph/servicePrincipals/$($sp.id)/appRoleAssignedTo" @{ principalId = $group.id; resourceId = $sp.id; appRoleId = '00000000-0000-0000-0000-000000000000' } | Out-Null
}

# Admin consent for openid, profile, email (so guests aren't asked)
$graphSp = (Invoke-Graph get "$graph/servicePrincipals?`$filter=appId eq '00000003-0000-0000-c000-000000000000'").value[0]
$grant = (Invoke-Graph get "$graph/oauth2PermissionGrants?`$filter=clientId eq '$($sp.id)' and resourceId eq '$($graphSp.id)'").value | Select-Object -First 1
if (-not $grant) { Invoke-Graph post "$graph/oauth2PermissionGrants" @{ clientId = $sp.id; consentType = 'AllPrincipals'; resourceId = $graphSp.id; scope = 'openid profile email' } | Out-Null }

[pscustomobject]@{ tenantId = (az account show --query tenantId -o tsv); appClientId = $app.appId; groupId = $group.id; redirectUri = $redirect; issuer = $issuer } | ConvertTo-Json
