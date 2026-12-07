// Sends the spoke's range from a client subnet to the hub firewall: one route in an existing route table that is
// already associated with the client subnet (the subnet itself is not managed here).
param routeTableName string
param routeName string
param addressPrefix string
param firewallIp string

resource table 'Microsoft.Network/routeTables@2024-05-01' existing = {
  name: routeTableName
}

resource route 'Microsoft.Network/routeTables/routes@2024-05-01' = {
  parent: table
  name: routeName
  properties: { addressPrefix: addressPrefix, nextHopType: 'VirtualAppliance', nextHopIpAddress: firewallIp }
}
