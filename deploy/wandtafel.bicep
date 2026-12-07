// Azure resources for the Wandtafel platform (gateway + per-user containers on vdpoc-aks), resource group 'learning'.
//  - Managed identity for the gateway (workload identity, service account wandtafel/gateway):
//    secrets in Key Vault (users' AI keys), blobs in container 'wandtafel' (user profiles), Azure Speech (voices).
//  - Key Vault private endpoint (the vault has public access disabled).
//  - Private DNS zone wandtafel.internal: portal/app -> internal load balancer, linked to the cluster's and the VMs' VNets.
param location string = 'switzerlandnorth'
param prefix string = 'vdpoc'
param dnsZone string = 'wandtafel.internal'
param ilbIp string = '10.10.3.250'
param clientVnetIds array = []
param speechName string = 'vdpoc-speech-jnaokjw4'

var suffix = uniqueString(resourceGroup().id)
var roles = {
  blobContributor: 'ba92f5b4-2d11-453d-a403-e96b0029c9fe'
  kvSecretsOfficer: 'b86a8fe4-44ce-4948-aee5-eccb2c155cd7'
  speechUser: 'f2dc8367-1007-4938-bd23-fe263f013447'
}

resource aks 'Microsoft.ContainerService/managedClusters@2026-07-01' existing = { name: '${prefix}-aks' }
resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' existing = { name: '${prefix}-vnet' }
resource aksSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = { parent: vnet, name: 'aks' }
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = { name: '${prefix}-kv-${take(suffix, 8)}' }
resource st 'Microsoft.Storage/storageAccounts@2023-05-01' existing = { name: '${prefix}st${suffix}' }
resource blobSvc 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' existing = { parent: st, name: 'default' }
resource speech 'Microsoft.CognitiveServices/accounts@2024-10-01' existing = { name: speechName }

resource content 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobSvc
  name: 'wandtafel'
  properties: { publicAccess: 'None' }
}

resource gwId 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${prefix}-wandtafel-gw-id'
  location: location
}

resource gwFederation 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: gwId
  name: 'wandtafel-gateway'
  properties: {
    issuer: aks.properties.oidcIssuerProfile.issuerURL
    subject: 'system:serviceaccount:wandtafel:gateway'
    audiences: [ 'api://AzureADTokenExchange' ]
  }
}

resource raBlob 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(content.id, gwId.id, roles.blobContributor)
  scope: content
  properties: { roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.blobContributor), principalId: gwId.properties.principalId, principalType: 'ServicePrincipal' }
}

resource raKv 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, gwId.id, roles.kvSecretsOfficer)
  scope: kv
  properties: { roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.kvSecretsOfficer), principalId: gwId.properties.principalId, principalType: 'ServicePrincipal' }
}

resource raSpeech 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(speech.id, gwId.id, roles.speechUser)
  scope: speech
  properties: { roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.speechUser), principalId: gwId.properties.principalId, principalType: 'ServicePrincipal' }
}

// Key Vault over a private endpoint
resource kvDns 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: 'privatelink.vaultcore.azure.net'
  location: 'global'
}
resource kvDnsLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = {
  parent: kvDns
  name: '${prefix}-vnet'
  location: 'global'
  properties: { registrationEnabled: false, virtualNetwork: { id: vnet.id } }
}
resource kvPe 'Microsoft.Network/privateEndpoints@2024-05-01' = {
  name: '${prefix}-kv-pe'
  location: location
  properties: {
    subnet: { id: aksSubnet.id }
    privateLinkServiceConnections: [ { name: 'vault', properties: { privateLinkServiceId: kv.id, groupIds: [ 'vault' ] } } ]
  }
}
resource kvPeDns 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2024-05-01' = {
  parent: kvPe
  name: 'default'
  properties: { privateDnsZoneConfigs: [ { name: 'vault', properties: { privateDnsZoneId: kvDns.id } } ] }
}

// Private names for the platform
resource zone 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: dnsZone
  location: 'global'
}
resource portalRecord 'Microsoft.Network/privateDnsZones/A@2024-06-01' = {
  parent: zone
  name: 'portal'
  properties: { ttl: 300, aRecords: [ { ipv4Address: ilbIp } ] }
}
resource appRecord 'Microsoft.Network/privateDnsZones/A@2024-06-01' = {
  parent: zone
  name: 'app'
  properties: { ttl: 300, aRecords: [ { ipv4Address: ilbIp } ] }
}
resource zoneLinks 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = [for (id, i) in concat([ vnet.id ], clientVnetIds): {
  parent: zone
  name: 'link-${i}-${last(split(id, '/'))}'
  location: 'global'
  properties: { registrationEnabled: false, virtualNetwork: { id: id } }
}]

output gatewayClientId string = gwId.properties.clientId
output tenantId string = subscription().tenantId
output storageAccountName string = st.name
output keyVaultUri string = kv.properties.vaultUri
output speechEndpoint string = speech.properties.endpoint
output acrLoginServer string = '${prefix}${suffix}.azurecr.io'
