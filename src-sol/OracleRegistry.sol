// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title OracleRegistry — Immutable on-chain registry of Oracle identities
/// @notice Stores oracle registrations keyed by keccak256(birthIssue).
///         Designed for low-volume use (~5-10 registrations/month).
///         Deployed on JIBCHAIN L1 (Chain ID 8899).
contract OracleRegistry {
    struct Oracle {
        address ownerWallet;
        address botWallet;
        string name;
        string birthIssue;
        uint256 registeredAt;
        uint256 updatedAt;
    }

    mapping(bytes32 => Oracle) public oracles;
    bytes32[] public oracleHashes;
    uint256 public oracleCount;

    address public owner;
    address public registrar;

    event OracleRegistered(bytes32 indexed hash, string name, string birthIssue, address ownerWallet, address botWallet);
    event OracleUpdated(bytes32 indexed hash, string name, address ownerWallet, address botWallet);
    event RegistrarChanged(address indexed oldRegistrar, address indexed newRegistrar);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyRegistrar() {
        require(msg.sender == registrar || msg.sender == owner, "Not registrar");
        _;
    }

    constructor(address _registrar) {
        owner = msg.sender;
        registrar = _registrar;
    }

    /// @notice Register a new oracle. Idempotent — skips if already registered.
    function registerOracle(
        string calldata _birthIssue,
        address _ownerWallet,
        address _botWallet,
        string calldata _name
    ) external onlyRegistrar {
        bytes32 hash = keccak256(bytes(_birthIssue));

        if (oracles[hash].registeredAt != 0) {
            // Already registered — update instead
            oracles[hash].ownerWallet = _ownerWallet;
            oracles[hash].botWallet = _botWallet;
            oracles[hash].name = _name;
            oracles[hash].updatedAt = block.timestamp;
            emit OracleUpdated(hash, _name, _ownerWallet, _botWallet);
            return;
        }

        oracles[hash] = Oracle({
            ownerWallet: _ownerWallet,
            botWallet: _botWallet,
            name: _name,
            birthIssue: _birthIssue,
            registeredAt: block.timestamp,
            updatedAt: block.timestamp
        });

        oracleHashes.push(hash);
        oracleCount++;

        emit OracleRegistered(hash, _name, _birthIssue, _ownerWallet, _botWallet);
    }

    /// @notice Get oracle by birth issue string
    function getOracle(string calldata _birthIssue) external view returns (Oracle memory) {
        bytes32 hash = keccak256(bytes(_birthIssue));
        return oracles[hash];
    }

    /// @notice Get oracle by hash
    function getOracleByHash(bytes32 _hash) external view returns (Oracle memory) {
        return oracles[_hash];
    }

    /// @notice Get all oracle hashes (for iteration)
    function getAllHashes() external view returns (bytes32[] memory) {
        return oracleHashes;
    }

    /// @notice Change the registrar address
    function setRegistrar(address _newRegistrar) external onlyOwner {
        emit RegistrarChanged(registrar, _newRegistrar);
        registrar = _newRegistrar;
    }
}
