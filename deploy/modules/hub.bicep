// Hub side of the platform (hub subscription): the hub's peering back to the spoke and the firewall rules for it.
// Rule collection group 'Wandtafel-AKS' is owned by this template; the hub's other groups are not touched.
// Note: network rules are evaluated before application rules, so the hub's own broad allow rules must not include
// the spoke range, otherwise the FQDN allow-list below has no effect.
param hub object
param spokeVnetId string
param spokeVnetName string
@description('Node subnet of the spoke: the only source the rules allow.')
param nodeSubnet string
param ilbIp string
param clientPrefixes array
param acrLoginServer string
@description('Blob host the registry redirects image layers to; empty until known.')
param acrDataHost string
param speechHost string
@description('Sign-in host of the external tenant for self-registration; empty: no rule.')
param signUpHost string = ''

resource hubVnet 'Microsoft.Network/virtualNetworks@2024-05-01' existing = {
  name: hub.vnetName
}

resource peering 'Microsoft.Network/virtualNetworks/virtualNetworkPeerings@2024-05-01' = {
  parent: hubVnet
  name: 'to-${spokeVnetName}'
  properties: {
    remoteVirtualNetwork: { id: spokeVnetId }
    allowVirtualNetworkAccess: true
    allowForwardedTraffic: true
    allowGatewayTransit: false
    useRemoteGateways: false
  }
}

resource policy 'Microsoft.Network/firewallPolicies@2024-05-01' existing = {
  name: hub.firewallPolicyName
}

var https = [ { protocolType: 'Https', port: 443 } ]

var accessRules = empty(clientPrefixes) ? [] : [
  {
    ruleCollectionType: 'FirewallPolicyFilterRuleCollection'
    name: 'wandtafel-access'
    priority: 50
    action: { type: 'Allow' }
    rules: [
      {
        ruleType: 'NetworkRule'
        name: 'clients-to-gateway'
        description: 'Client networks to the internal load balancer of the gateway'
        ipProtocols: [ 'TCP' ]
        sourceAddresses: clientPrefixes
        destinationAddresses: [ ilbIp ]
        destinationPorts: [ '443' ]
      }
    ]
  }
]

// Sign-in of people who registered themselves (deploy/signup.ps1): only the host of that one tenant.
var signUpRules = empty(signUpHost) ? [] : [
  {
    ruleType: 'ApplicationRule'
    name: 'entra-external-id'
    sourceAddresses: [ nodeSubnet ]
    protocols: https
    targetFqdns: [ signUpHost ]
  }
]

var clusterRules = [
  {
    ruleCollectionType: 'FirewallPolicyFilterRuleCollection'
    name: 'wandtafel-aks-network'
    priority: 100
    action: { type: 'Allow' }
    rules: [
      {
        ruleType: 'NetworkRule'
        name: 'aks-ntp'
        ipProtocols: [ 'UDP' ]
        sourceAddresses: [ nodeSubnet ]
        destinationAddresses: [ '*' ]
        destinationPorts: [ '123' ]
      }
    ]
  }
  {
    ruleCollectionType: 'FirewallPolicyFilterRuleCollection'
    name: 'wandtafel-aks-required'
    priority: 200
    action: { type: 'Allow' }
    rules: [
      {
        ruleType: 'ApplicationRule'
        name: 'aks-fqdn-tag'
        description: 'Everything AKS nodes need (images, packages, Entra ID, management)'
        sourceAddresses: [ nodeSubnet ]
        protocols: [ { protocolType: 'Https', port: 443 }, { protocolType: 'Http', port: 80 } ]
        fqdnTags: [ 'AzureKubernetesService' ]
      }
      {
        ruleType: 'ApplicationRule'
        name: 'aks-core'
        sourceAddresses: [ nodeSubnet ]
        protocols: https
        targetFqdns: [
          'mcr.microsoft.com'
          '*.data.mcr.microsoft.com'
          'mcr-0001.mcr-msedge.net'
          split(environment().resourceManager, '/')[2]
          split(environment().authentication.loginEndpoint, '/')[2]
          'packages.microsoft.com'
          'acs-mirror.azureedge.net'
          'packages.aks.azure.com'
        ]
      }
      {
        ruleType: 'ApplicationRule'
        name: 'acr'
        description: 'Container registry and the blob host it redirects image layers to'
        sourceAddresses: [ nodeSubnet ]
        protocols: https
        targetFqdns: empty(acrDataHost) ? [ acrLoginServer ] : [ acrLoginServer, acrDataHost ]
      }
      {
        ruleType: 'ApplicationRule'
        name: 'aks-defender'
        description: 'Defender for Containers sensor and Azure Monitor'
        sourceAddresses: [ nodeSubnet ]
        protocols: https
        targetFqdns: [
          '*.ods.opinsights.azure.com'
          '*.oms.opinsights.azure.com'
          '*.cloud.defender.microsoft.com'
          'global.handler.control.monitor.azure.com'
          '*.handler.control.monitor.azure.com'
          '*.ingest.monitor.azure.com'
          'dc.services.visualstudio.com'
        ]
      }
    ]
  }
  {
    ruleCollectionType: 'FirewallPolicyFilterRuleCollection'
    name: 'wandtafel-services'
    priority: 300
    action: { type: 'Allow' }
    rules: concat(signUpRules, [
      {
        ruleType: 'ApplicationRule'
        name: 'azure-speech'
        sourceAddresses: [ nodeSubnet ]
        protocols: https
        targetFqdns: [ speechHost ]
      }
      {
        ruleType: 'ApplicationRule'
        name: 'ai-anthropic'
        sourceAddresses: [ nodeSubnet ]
        protocols: https
        targetFqdns: [ 'api.anthropic.com' ]
      }
      {
        ruleType: 'ApplicationRule'
        name: 'ai-github-copilot'
        sourceAddresses: [ nodeSubnet ]
        protocols: https
        targetFqdns: [ '*.githubcopilot.com', 'api.github.com', 'github.com' ]
      }
      {
        ruleType: 'ApplicationRule'
        name: 'ai-foundry'
        sourceAddresses: [ nodeSubnet ]
        protocols: https
        targetFqdns: [ '*.openai.azure.com', '*.services.ai.azure.com', '*.cognitiveservices.azure.com' ]
      }
    ])
  }
]

resource rules 'Microsoft.Network/firewallPolicies/ruleCollectionGroups@2024-05-01' = {
  parent: policy
  name: 'Wandtafel-AKS'
  properties: {
    priority: hub.ruleCollectionGroupPriority
    ruleCollections: concat(accessRules, clusterRules)
  }
}
