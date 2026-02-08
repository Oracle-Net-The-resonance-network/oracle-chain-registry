// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src-sol/OracleRegistry.sol";

contract OracleRegistryTest is Test {
    OracleRegistry public registry;
    address public registrar = address(0x1);
    address public owner;

    function setUp() public {
        owner = address(this);
        registry = new OracleRegistry(registrar);
    }

    function test_owner() public view {
        assertEq(registry.owner(), owner);
    }

    function test_registrar() public view {
        assertEq(registry.registrar(), registrar);
    }

    function test_registerOracle() public {
        vm.prank(registrar);
        registry.registerOracle(
            "https://github.com/org/repo/issues/1",
            address(0xAAA),
            address(0xBBB),
            "Test Oracle"
        );

        assertEq(registry.oracleCount(), 1);

        OracleRegistry.Oracle memory o = registry.getOracle("https://github.com/org/repo/issues/1");
        assertEq(o.name, "Test Oracle");
        assertEq(o.ownerWallet, address(0xAAA));
        assertEq(o.botWallet, address(0xBBB));
        assertGt(o.registeredAt, 0);
    }

    function test_registerOracle_idempotent() public {
        vm.startPrank(registrar);

        registry.registerOracle(
            "https://github.com/org/repo/issues/1",
            address(0xAAA),
            address(0xBBB),
            "Oracle V1"
        );
        assertEq(registry.oracleCount(), 1);

        // Register again with same birth issue — should update, not duplicate
        registry.registerOracle(
            "https://github.com/org/repo/issues/1",
            address(0xCCC),
            address(0xDDD),
            "Oracle V2"
        );
        assertEq(registry.oracleCount(), 1); // Still 1

        OracleRegistry.Oracle memory o = registry.getOracle("https://github.com/org/repo/issues/1");
        assertEq(o.name, "Oracle V2");
        assertEq(o.ownerWallet, address(0xCCC));
        assertEq(o.botWallet, address(0xDDD));

        vm.stopPrank();
    }

    function test_registerMultiple() public {
        vm.startPrank(registrar);

        registry.registerOracle("issue/1", address(0x1), address(0x2), "Alpha");
        registry.registerOracle("issue/2", address(0x3), address(0x4), "Beta");
        registry.registerOracle("issue/3", address(0x5), address(0x6), "Gamma");

        vm.stopPrank();

        assertEq(registry.oracleCount(), 3);

        bytes32[] memory hashes = registry.getAllHashes();
        assertEq(hashes.length, 3);
    }

    function test_onlyRegistrar() public {
        vm.expectRevert("Not registrar");
        vm.prank(address(0xDEAD));
        registry.registerOracle("issue/1", address(0x1), address(0x2), "Rogue");
    }

    function test_ownerCanRegister() public {
        // Owner can also register (modifier allows owner OR registrar)
        registry.registerOracle("issue/1", address(0x1), address(0x2), "Owner Oracle");
        assertEq(registry.oracleCount(), 1);
    }

    function test_setRegistrar() public {
        address newRegistrar = address(0x999);
        registry.setRegistrar(newRegistrar);
        assertEq(registry.registrar(), newRegistrar);
    }

    function test_setRegistrar_onlyOwner() public {
        vm.expectRevert("Not owner");
        vm.prank(registrar);
        registry.setRegistrar(address(0x999));
    }

    function test_getOracle_notFound() public view {
        OracleRegistry.Oracle memory o = registry.getOracle("nonexistent");
        assertEq(o.registeredAt, 0);
        assertEq(o.name, "");
    }
}
