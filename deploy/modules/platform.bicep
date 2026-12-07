// Platform resources in the spoke resource group:
//  - AKS: one Kata (VM-isolated) node pool, Entra-only access, workload identity, API Server VNet Integration,
//    egress through the hub firewall (outbound type userDefinedRouting). Audit log to a small Log Analytics workspace.
//  - Container registry (Basic), Storage (user profiles) and Key Vault (users' AI keys) behind private endpoints,
//    Azure AI Speech (keyless, Entra tokens; public endpoint, reached through the firewall).
//  - Gateway identity with a federated credential for the service account wandtafel/gateway.
//  - Private DNS: privatelink zones for the endpoints, and the platform's own zone (portal/app -> internal load balancer).
param location string
param prefix string
param names object
param network object
param adminObjectId string
param kubernetesVersion string
param nodeVmSize string
param dnsZone string
@description('Client VNets that resolve the platform names.')
param clientVnetIds array
param defenderWorkspaceId string

var roles = {
  networkContributor: '4d97b98b-1d4f-4787-a291-c67834d212e7'
  aksRbacClusterAdmin: 'b1ff04bb-8a4e-4dc4-8eb5-8693973ce19b'
  acrPull: '7f951dda-4ed3-4680-a7ca-43fe172d538d'
  blobContributor: 'ba92f5b4-2d11-453d-a403-e96b0029c9fe'
  kvSecretsOfficer: 'b86a8fe4-44ce-4948-aee5-eccb2c155cd7'
  speechUser: 'f2dc8367-1007-4938-bd23-fe263f013447'
  costReader: '72fafb9e-0641-4937-9268-a91bfd8191a3'
}
func roleId(r string) string => subscriptionResourceId('Microsoft.Authorization/roleDefinitions', r)

resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' existing = {
  name: names.vnet
}
resource nodeSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = {
  parent: vnet
  name: 'aks'
}
resource apiServerSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = {
  parent: vnet
  name: 'apiserver'
}
resource peSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = {
  parent: vnet
  name: 'private-endpoints'
}
resource routeToHub 'Microsoft.Network/routeTables@2024-05-01' existing = {
  name: names.routeTable
}

// ---------- Monitoring ----------
resource law 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${prefix}-law'
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
    workspaceCapping: { dailyQuotaGb: json('0.1') }
  }
}

// ---------- Registry, storage, vault, speech ----------
resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: names.acr
  location: location
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: false }
}

resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: names.storage
  location: location
  kind: 'StorageV2'
  sku: { name: 'Standard_LRS' }
  properties: {
    accessTier: 'Hot'
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    allowCrossTenantReplication: false
    defaultToOAuthAuthentication: true
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    publicNetworkAccess: 'Disabled'
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}
resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: st
  name: 'default'
}
resource profiles 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'wandtafel'
  properties: { publicAccess: 'None' }
}

resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: names.keyVault
  location: location
  properties: {
    tenantId: tenant().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
    publicNetworkAccess: 'Disabled'
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}

resource speech 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: names.speech
  location: location
  kind: 'SpeechServices'
  sku: { name: 'S0' }
  properties: {
    customSubDomainName: names.speech
    disableLocalAuth: true
    publicNetworkAccess: 'Enabled'
  }
}

// ---------- Private endpoints ----------
resource blobZone 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: 'privatelink.blob.${environment().suffixes.storage}'
  location: 'global'
}
resource vaultZone 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: 'privatelink.vaultcore.azure.net'
  location: 'global'
}
resource blobZoneLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = {
  parent: blobZone
  name: names.vnet
  location: 'global'
  properties: { registrationEnabled: false, virtualNetwork: { id: vnet.id } }
}
resource vaultZoneLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = {
  parent: vaultZone
  name: names.vnet
  location: 'global'
  properties: { registrationEnabled: false, virtualNetwork: { id: vnet.id } }
}

resource blobPe 'Microsoft.Network/privateEndpoints@2024-05-01' = {
  name: '${prefix}-st-blob-pe'
  location: location
  properties: {
    subnet: { id: peSubnet.id }
    privateLinkServiceConnections: [ { name: 'blob', properties: { privateLinkServiceId: st.id, groupIds: [ 'blob' ] } } ]
  }
}
resource blobPeDns 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2024-05-01' = {
  parent: blobPe
  name: 'default'
  properties: { privateDnsZoneConfigs: [ { name: 'blob', properties: { privateDnsZoneId: blobZone.id } } ] }
}
resource kvPe 'Microsoft.Network/privateEndpoints@2024-05-01' = {
  name: '${prefix}-kv-pe'
  location: location
  properties: {
    subnet: { id: peSubnet.id }
    privateLinkServiceConnections: [ { name: 'vault', properties: { privateLinkServiceId: kv.id, groupIds: [ 'vault' ] } } ]
  }
}
resource kvPeDns 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2024-05-01' = {
  parent: kvPe
  name: 'default'
  properties: { privateDnsZoneConfigs: [ { name: 'vault', properties: { privateDnsZoneId: vaultZone.id } } ] }
}

// ---------- Cluster ----------
resource aksIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${prefix}-aks-id'
  location: location
}

// The cluster identity joins the node and API server subnets and reads the route table (outbound via the firewall).
resource raNodeSubnet 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(nodeSubnet.id, aksIdentity.id, roles.networkContributor)
  scope: nodeSubnet
  properties: { roleDefinitionId: roleId(roles.networkContributor), principalId: aksIdentity.properties.principalId, principalType: 'ServicePrincipal' }
}
resource raApiServerSubnet 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(apiServerSubnet.id, aksIdentity.id, roles.networkContributor)
  scope: apiServerSubnet
  properties: { roleDefinitionId: roleId(roles.networkContributor), principalId: aksIdentity.properties.principalId, principalType: 'ServicePrincipal' }
}
resource raRouteTable 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(routeToHub.id, aksIdentity.id, roles.networkContributor)
  scope: routeToHub
  properties: { roleDefinitionId: roleId(roles.networkContributor), principalId: aksIdentity.properties.principalId, principalType: 'ServicePrincipal' }
}

resource aks 'Microsoft.ContainerService/managedClusters@2026-07-01' = {
  name: names.aks
  location: location
  sku: { name: 'Base', tier: 'Free' }
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${aksIdentity.id}': {} }
  }
  properties: {
    kubernetesVersion: kubernetesVersion
    dnsPrefix: names.aks
    nodeResourceGroup: names.nodeResourceGroup
    enableRBAC: true
    disableLocalAccounts: true
    aadProfile: { managed: true, enableAzureRBAC: true, tenantID: tenant().tenantId }
    apiServerAccessProfile: { enableVnetIntegration: true, subnetId: apiServerSubnet.id }
    oidcIssuerProfile: { enabled: true }
    securityProfile: union(
      { workloadIdentity: { enabled: true } },
      empty(defenderWorkspaceId) ? {} : { defender: { logAnalyticsWorkspaceResourceId: defenderWorkspaceId, securityMonitoring: { enabled: true } } }
    )
    autoUpgradeProfile: { upgradeChannel: 'patch', nodeOSUpgradeChannel: 'NodeImage' }
    networkProfile: {
      networkPlugin: 'azure'
      networkPluginMode: 'overlay'
      networkDataplane: 'cilium'
      networkPolicy: 'cilium'
      podCidr: network.podCidr
      serviceCidr: network.serviceCidr
      dnsServiceIP: network.dnsServiceIp
      loadBalancerSku: 'standard'
      outboundType: 'userDefinedRouting'
    }
    agentPoolProfiles: [
      {
        name: 'kata'
        mode: 'System'
        count: 1
        vmSize: nodeVmSize
        osType: 'Linux'
        osSKU: 'AzureLinux'
        workloadRuntime: 'KataVmIsolation'
        osDiskSizeGB: 64
        osDiskType: 'Managed'
        type: 'VirtualMachineScaleSets'
        vnetSubnetID: nodeSubnet.id
        maxPods: 60
        enableAutoScaling: false
        upgradeSettings: { maxSurge: '1' }
      }
    ]
  }
  dependsOn: [ raNodeSubnet, raApiServerSubnet, raRouteTable ]
}

resource aksAudit 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'audit-to-law'
  scope: aks
  properties: {
    workspaceId: law.id
    logAnalyticsDestinationType: 'Dedicated'
    logs: [ { category: 'kube-audit-admin', enabled: true } ]
  }
}

resource raAdminCluster 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(aks.id, adminObjectId, roles.aksRbacClusterAdmin)
  scope: aks
  properties: { roleDefinitionId: roleId(roles.aksRbacClusterAdmin), principalId: adminObjectId, principalType: 'User' }
}
// Lets the local prototype on the operator's PC use the same voices.
resource raAdminSpeech 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(speech.id, adminObjectId, roles.speechUser)
  scope: speech
  properties: { roleDefinitionId: roleId(roles.speechUser), principalId: adminObjectId, principalType: 'User' }
}
resource raKubeletPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, aks.id, roles.acrPull)
  scope: acr
  properties: { roleDefinitionId: roleId(roles.acrPull), principalId: aks.properties.identityProfile.kubeletidentity.objectId, principalType: 'ServicePrincipal' }
}

// ---------- Gateway identity (workload identity) ----------
resource gatewayIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${prefix}-gateway-id'
  location: location
}
resource gatewayFederation 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: gatewayIdentity
  name: 'wandtafel-gateway'
  properties: {
    issuer: aks.properties.oidcIssuerProfile.issuerURL
    subject: 'system:serviceaccount:wandtafel:gateway'
    audiences: [ 'api://AzureADTokenExchange' ]
  }
}
resource raGatewayBlob 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(profiles.id, gatewayIdentity.id, roles.blobContributor)
  scope: profiles
  properties: { roleDefinitionId: roleId(roles.blobContributor), principalId: gatewayIdentity.properties.principalId, principalType: 'ServicePrincipal' }
}
resource raGatewayVault 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, gatewayIdentity.id, roles.kvSecretsOfficer)
  scope: kv
  properties: { roleDefinitionId: roleId(roles.kvSecretsOfficer), principalId: gatewayIdentity.properties.principalId, principalType: 'ServicePrincipal' }
}
resource raGatewaySpeech 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(speech.id, gatewayIdentity.id, roles.speechUser)
  scope: speech
  properties: { roleDefinitionId: roleId(roles.speechUser), principalId: gatewayIdentity.properties.principalId, principalType: 'ServicePrincipal' }
}
// Admin view: this month's cost of the platform (this resource group; the node resource group gets the same role in main.bicep).
resource raGatewayCosts 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(resourceGroup().id, gatewayIdentity.id, roles.costReader)
  properties: { roleDefinitionId: roleId(roles.costReader), principalId: gatewayIdentity.properties.principalId, principalType: 'ServicePrincipal' }
}

// ---------- Platform names (private) ----------
resource zone 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: dnsZone
  location: 'global'
}
resource portalRecord 'Microsoft.Network/privateDnsZones/A@2024-06-01' = {
  parent: zone
  name: 'portal'
  properties: { ttl: 300, aRecords: [ { ipv4Address: network.ilbIp } ] }
}
resource appRecord 'Microsoft.Network/privateDnsZones/A@2024-06-01' = {
  parent: zone
  name: 'app'
  properties: { ttl: 300, aRecords: [ { ipv4Address: network.ilbIp } ] }
}
resource zoneLinks 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = [for id in concat([ vnet.id ], clientVnetIds): {
  parent: zone
  name: last(split(id, '/'))
  location: 'global'
  properties: { registrationEnabled: false, virtualNetwork: { id: id } }
}]

output aksName string = aks.name
output oidcIssuer string = aks.properties.oidcIssuerProfile.issuerURL
output acrName string = acr.name
output acrLoginServer string = acr.properties.loginServer
output storageAccountName string = st.name
output keyVaultUri string = kv.properties.vaultUri
output speechEndpoint string = speech.properties.endpoint
output gatewayClientId string = gatewayIdentity.properties.clientId
output gatewayPrincipalId string = gatewayIdentity.properties.principalId
