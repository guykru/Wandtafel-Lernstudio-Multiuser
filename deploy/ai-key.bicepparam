using './ai-key.bicep'

param keyVaultName = readEnvironmentVariable('WT_KEYVAULT_NAME')
param apiKey = readEnvironmentVariable('WT_AI_KEY')
