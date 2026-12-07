// Spoke network of the Wandtafel platform. All egress of the node subnet goes to the hub firewall; the API server
// is projected into its own delegated subnet (API Server VNet Integration), so nodes reach it inside the VNet.
// NSGs are declared here so the subscription's NSG policy has nothing to add (no drift on redeploy).
param location string
param prefix string
param network object
param hubVnetId string
param firewallIp string
@description('Client networks that may open the platform (HTTPS to the node subnet, where the internal load balancer lives).')
param clientPrefixes array

resource routeToHub 'Microsoft.Network/routeTables@2024-05-01' = {
  name: '${prefix}-aks-to-hub'
  location: location
  properties: {
    disableBgpRoutePropagation: true
    routes: [
      {
        name: 'default-to-firewall'
        properties: { addressPrefix: '0.0.0.0/0', nextHopType: 'VirtualAppliance', nextHopIpAddress: firewallIp }
      }
    ]
  }
}

// Node subnet: clients only to the internal load balancer (443); the cluster's own traffic (nodes, pods of the overlay,
// the API server's subnet) and Azure's load balancer probes; everything else is denied. Without the deny rule the
// default AllowVnetInBound would let every host of the hub and its peerings reach every port of the nodes.
resource nsgNodes 'Microsoft.Network/networkSecurityGroups@2024-05-01' = {
  name: '${prefix}-vnet-aks-nsg'
  location: location
  properties: {
    securityRules: concat(empty(clientPrefixes) ? [] : [
      {
        name: 'allow-clients-https'
        properties: {
          priority: 100
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefixes: clientPrefixes
          sourcePortRange: '*'
          destinationAddressPrefix: network.nodeSubnet
          destinationPortRange: '443'
        }
      }
    ], [
      {
        name: 'allow-cluster-internal'
        properties: {
          priority: 200
          direction: 'Inbound'
          access: 'Allow'
          protocol: '*'
          sourceAddressPrefixes: [ network.nodeSubnet, network.podCidr, network.apiServerSubnet ]
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '*'
        }
      }
      {
        name: 'allow-azure-load-balancer'
        properties: {
          priority: 300
          direction: 'Inbound'
          access: 'Allow'
          protocol: '*'
          sourceAddressPrefix: 'AzureLoadBalancer'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '*'
        }
      }
      {
        name: 'deny-all-inbound'
        properties: {
          priority: 4096
          direction: 'Inbound'
          access: 'Deny'
          protocol: '*'
          sourceAddressPrefix: '*'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '*'
        }
      }
    ])
  }
}

resource nsgApiServer 'Microsoft.Network/networkSecurityGroups@2024-05-01' = {
  name: '${prefix}-vnet-apiserver-nsg'
  location: location
  properties: { securityRules: [] }
}

// Private endpoints (Key Vault, Blob): only HTTPS from the cluster (pods leave the overlay with the node's address).
// The subnet enforces NSGs on private endpoints (privateEndpointNetworkPolicies), otherwise these rules would not apply.
resource nsgPrivateEndpoints 'Microsoft.Network/networkSecurityGroups@2024-05-01' = {
  name: '${prefix}-vnet-pe-nsg'
  location: location
  properties: {
    securityRules: [
      {
        name: 'allow-cluster-https'
        properties: {
          priority: 100
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefixes: [ network.nodeSubnet, network.podCidr ]
          sourcePortRange: '*'
          destinationAddressPrefix: network.privateEndpointSubnet
          destinationPortRange: '443'
        }
      }
      {
        name: 'deny-all-inbound'
        properties: {
          priority: 4096
          direction: 'Inbound'
          access: 'Deny'
          protocol: '*'
          sourceAddressPrefix: '*'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '*'
        }
      }
    ]
  }
}

resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: '${prefix}-vnet'
  location: location
  properties: {
    addressSpace: { addressPrefixes: [ network.vnetPrefix ] }
    subnets: [
      {
        name: 'aks'
        properties: {
          addressPrefix: network.nodeSubnet
          networkSecurityGroup: { id: nsgNodes.id }
          routeTable: { id: routeToHub.id }
        }
      }
      {
        name: 'apiserver'
        properties: {
          addressPrefix: network.apiServerSubnet
          networkSecurityGroup: { id: nsgApiServer.id }
          delegations: [ { name: 'aks', properties: { serviceName: 'Microsoft.ContainerService/managedClusters' } } ]
        }
      }
      {
        name: 'private-endpoints'
        properties: {
          addressPrefix: network.privateEndpointSubnet
          networkSecurityGroup: { id: nsgPrivateEndpoints.id }
          privateEndpointNetworkPolicies: 'Enabled'
        }
      }
    ]
  }
}

// A child resource: the VNet ignores peerings declared inline in its own properties.
resource peering 'Microsoft.Network/virtualNetworks/virtualNetworkPeerings@2024-05-01' = {
  parent: vnet
  name: 'to-hub'
  properties: {
    remoteVirtualNetwork: { id: hubVnetId }
    allowVirtualNetworkAccess: true
    allowForwardedTraffic: true
    allowGatewayTransit: false
    useRemoteGateways: false
  }
}

output vnetId string = vnet.id
output vnetName string = vnet.name
output routeTableName string = routeToHub.name
