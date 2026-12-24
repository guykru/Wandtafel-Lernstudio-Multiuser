// Stores the operator's Anthropic key as wt-platform-anthropic in Key Vault. Used by ai-key.ps1.
param keyVaultName string
@secure()
param apiKey string

resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = { name: keyVaultName }

resource key 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'wt-platform-anthropic'
  properties: { value: apiKey }
}
