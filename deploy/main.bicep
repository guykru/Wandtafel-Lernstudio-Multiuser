// Wandtafel platform, everything from zero (subscription-scope deployment 'wandtafel', run by deploy\infra.ps1):
//   network       spoke VNet: node, API server and private-endpoint subnets, NSGs, default route to the hub firewall, peering
//   hub           hub subscription: peering back, firewall rule collection group 'Wandtafel-AKS'
//   platform      AKS (Kata), registry, storage, Key Vault, Speech, private endpoints, identities, private DNS
//   node roles    cost reading for the gateway on the cluster's node resource group (admin view)
//   client routes client subnets send the spoke range to the hub firewall
//   budget        both resource groups (the cluster's VM and disks live in the node resource group)
// The platform is reachable only from the client networks (internal load balancer). To publish it later, see README.
targetScope = 'subscription'

@description('Resource group for the platform (created if missing).')
param resourceGroupName string = 'wandtafel'

param location string = 'switzerlandnorth'

@description('Short prefix for resource names.')
param prefix string = 'wt'

@description('Object ID of the operator: cluster admin, and Speech user for the local prototype.')
param adminObjectId string

param kubernetesVersion string = '1.35'

@description('Gen2 size with nested virtualisation (required for Kata). A D4s_v5 node takes at most 8 data disks, so at most 8 running user containers.')
param nodeVmSize string = 'Standard_D4s_v5'

@description('Spoke address plan. The VNet must not overlap the hub, other spokes or client networks; pod and service ranges stay inside the cluster.')
param network object = {
  vnetPrefix: '10.11.0.0/16'
  nodeSubnet: '10.11.0.0/22'
  apiServerSubnet: '10.11.4.0/28'
  privateEndpointSubnet: '10.11.5.0/24'
  ilbIp: '10.11.3.250'
  podCidr: '10.244.0.0/16'
  serviceCidr: '10.245.0.0/16'
  dnsServiceIp: '10.245.0.10'
}

@description('Hub of the hub-and-spoke network: { subscriptionId, resourceGroup, vnetName, firewallPolicyName, firewallIp, ruleCollectionGroupPriority }. All spoke egress goes through its firewall.')
param hub object

@description('Client networks that may open the platform: address prefixes (firewall and NSG), VNets that resolve the platform names, and route tables (already on the client subnets) that get a route to the spoke.')
param clients object = {
  prefixes: []
  vnetIds: []
  routeTableIds: []
}

@description('Private DNS zone for the platform names (portal.<zone>, app.<zone>).')
param dnsZone string = 'wandtafel.internal'

@description('Blob host the container registry redirects image layers to. infra.ps1 finds it once the registry exists; until then image pulls from the registry are blocked by the firewall.')
param acrDataHost string = ''

@description('Sign-in host of the external tenant for people who register themselves (<name>.ciamlogin.com, from signup.ps1). Empty: not allowed through the firewall.')
param signUpHost string = ''

@description('Log Analytics workspace of Defender for Containers, so a redeploy keeps its sensor on. Empty: left to the Defender policy.')
param defenderWorkspaceId string = ''

@description('Monthly budget in the billing currency of the subscription.')
param budgetAmount int = 100

@description('Budget start date (first day of a month).')
param budgetStartDate string = '2026-12-01'

var suffix = take(uniqueString(subscription().id, resourceGroupName), 8)
var names = {
  vnet: '${prefix}-vnet'
  routeTable: '${prefix}-aks-to-hub'
  aks: '${prefix}-aks'
  nodeResourceGroup: '${resourceGroupName}-aks-nodes'
  acr: '${prefix}${suffix}'
  storage: '${prefix}st${suffix}'
  keyVault: '${prefix}-kv-${suffix}'
  speech: '${prefix}-speech-${suffix}'
}

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: resourceGroupName
  location: location
}

module spoke 'modules/network.bicep' = {
  name: '${prefix}-network'
  scope: rg
  params: {
    location: location
    prefix: prefix
    network: network
    hubVnetId: resourceId(hub.subscriptionId, hub.resourceGroup, 'Microsoft.Network/virtualNetworks', hub.vnetName)
    firewallIp: hub.firewallIp
    clientPrefixes: clients.prefixes
  }
}

var hubParameters = {
  hub: hub
  spokeVnetId: spoke.outputs.vnetId
  spokeVnetName: spoke.outputs.vnetName
  nodeSubnet: network.nodeSubnet
  ilbIp: network.ilbIp
  clientPrefixes: clients.prefixes
  acrLoginServer: '${names.acr}${environment().suffixes.acrLoginServer}'
  acrDataHost: acrDataHost
  signUpHost: signUpHost
  speechHost: '${names.speech}.cognitiveservices.azure.com'
}

module hubSide 'modules/hub.bicep' = {
  name: '${prefix}-hub'
  scope: resourceGroup(hub.subscriptionId, hub.resourceGroup)
  params: {
    hub: hubParameters.hub
    spokeVnetId: hubParameters.spokeVnetId
    spokeVnetName: hubParameters.spokeVnetName
    nodeSubnet: hubParameters.nodeSubnet
    ilbIp: hubParameters.ilbIp
    clientPrefixes: hubParameters.clientPrefixes
    acrLoginServer: hubParameters.acrLoginServer
    acrDataHost: hubParameters.acrDataHost
    signUpHost: hubParameters.signUpHost
    speechHost: hubParameters.speechHost
  }
}

// The nodes need the firewall rules while they boot, so the cluster waits for the hub module.
module platform 'modules/platform.bicep' = {
  name: '${prefix}-platform'
  scope: rg
  params: {
    location: location
    prefix: prefix
    names: names
    network: network
    adminObjectId: adminObjectId
    kubernetesVersion: kubernetesVersion
    nodeVmSize: nodeVmSize
    dnsZone: dnsZone
    clientVnetIds: clients.vnetIds
    defenderWorkspaceId: defenderWorkspaceId
  }
  dependsOn: [ spoke, hubSide ]
}

// The node resource group exists once the cluster does.
module nodeRoles 'modules/node-rg-roles.bicep' = {
  name: '${prefix}-node-rg-roles'
  scope: resourceGroup(names.nodeResourceGroup)
  params: { principalId: platform.outputs.gatewayPrincipalId }
}

module clientRoutes 'modules/client-route.bicep' = [for (id, i) in clients.routeTableIds: {
  name: '${prefix}-client-route-${i}'
  scope: resourceGroup(split(id, '/')[2], split(id, '/')[4])
  params: {
    routeTableName: last(split(id, '/'))
    routeName: 'to-${names.vnet}'
    addressPrefix: network.vnetPrefix
    firewallIp: hub.firewallIp
  }
}]

resource budget 'Microsoft.Consumption/budgets@2023-11-01' = {
  name: '${prefix}-monthly-budget'
  properties: {
    category: 'Cost'
    amount: budgetAmount
    timeGrain: 'Monthly'
    timePeriod: { startDate: budgetStartDate }
    filter: {
      dimensions: { name: 'ResourceGroupName', operator: 'In', values: [ resourceGroupName, names.nodeResourceGroup ] }
    }
    notifications: {
      actual80: { enabled: true, operator: 'GreaterThan', threshold: 80, thresholdType: 'Actual', contactEmails: [], contactRoles: [ 'Owner' ] }
      forecast100: { enabled: true, operator: 'GreaterThan', threshold: 100, thresholdType: 'Forecasted', contactEmails: [], contactRoles: [ 'Owner' ] }
    }
  }
  dependsOn: [ rg ]
}

output resourceGroup string = rg.name
output nodeResourceGroup string = names.nodeResourceGroup
output budgetAmount int = budgetAmount
output aksName string = platform.outputs.aksName
output oidcIssuer string = platform.outputs.oidcIssuer
output acrName string = platform.outputs.acrName
output acrLoginServer string = platform.outputs.acrLoginServer
output storageAccountName string = platform.outputs.storageAccountName
output keyVaultUri string = platform.outputs.keyVaultUri
output speechEndpoint string = platform.outputs.speechEndpoint
output gatewayClientId string = platform.outputs.gatewayClientId
output tenantId string = tenant().tenantId
output network object = network
output dnsZone string = dnsZone
@description('Parameters of the hub module, so infra.ps1 can update only the firewall rules.')
output hubParameters object = hubParameters
