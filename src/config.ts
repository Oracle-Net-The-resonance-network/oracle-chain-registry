import { defineChain, parseAbi } from 'viem'

/** JIBCHAIN L1 — Chain ID 8899 */
export const jibchain = defineChain({
  id: 8899,
  name: 'JIBCHAIN L1',
  nativeCurrency: {
    decimals: 18,
    name: 'JBC',
    symbol: 'JBC',
  },
  rpcUrls: {
    default: { http: ['https://rpc-l1.jibchain.net'] },
  },
  blockExplorers: {
    default: { name: 'JBC Explorer', url: 'https://exp.jibchain.net' },
  },
})

/** OracleRegistry contract ABI — only the functions we call */
export const REGISTRY_ABI = parseAbi([
  'function registerOracle(string calldata _birthIssue, address _ownerWallet, address _botWallet, string calldata _name) external',
  'function getOracle(string calldata _birthIssue) external view returns ((address ownerWallet, address botWallet, string name, string birthIssue, uint256 registeredAt, uint256 updatedAt))',
  'function getOracleByHash(bytes32 _hash) external view returns ((address ownerWallet, address botWallet, string name, string birthIssue, uint256 registeredAt, uint256 updatedAt))',
  'function getAllHashes() external view returns (bytes32[])',
  'function oracleCount() external view returns (uint256)',
  'function owner() external view returns (address)',
  'function registrar() external view returns (address)',
  'function setRegistrar(address _newRegistrar) external',
])

/** Worker environment bindings */
export type Env = {
  POCKETBASE_URL: string
  REGISTRY_CONTRACT_ADDRESS: string
  REGISTRY_PRIVATE_KEY: string
  PB_ADMIN_EMAIL: string
  PB_ADMIN_PASSWORD: string
}
