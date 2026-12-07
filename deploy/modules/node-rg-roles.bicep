// Cost Management Reader for the gateway on the cluster's node resource group (VM, disks, load balancer), so the
// admin view shows the whole platform's cost. The resource group is created by AKS, so this runs after the cluster.
param principalId string

resource costReader 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(resourceGroup().id, principalId, 'cost-reader')
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '72fafb9e-0641-4937-9268-a91bfd8191a3')
    principalId: principalId
    principalType: 'ServicePrincipal'
  }
}
