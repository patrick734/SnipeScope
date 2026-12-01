// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ScopeStake} from "../src/ScopeStake.sol";

contract Scope is ERC20 {
    constructor() ERC20("SnipeScope", "SCOPE") {
        _mint(msg.sender, 1e27);
    }
}

contract ScopeStakeTest is Test {
    ScopeStake s;
    Scope scope;
    address owner = makeAddr("owner");
    address alice = makeAddr("alice");

    function setUp() public {
        s = new ScopeStake(owner, 7 days);
        scope = new Scope();
        scope.transfer(alice, 1_000_000 ether);
        vm.prank(alice);
        scope.approve(address(s), type(uint256).max);
    }

    function test_tokenIsSetOnce_byTheOwnerOnly() public {
        vm.expectRevert();
        s.setToken(IERC20(address(scope)));
        vm.prank(owner);
        s.setToken(IERC20(address(scope)));
        vm.prank(owner);
        vm.expectRevert(ScopeStake.TokenAlreadySet.selector);
        s.setToken(IERC20(address(scope)));
    }

    function test_noStakingBeforeTheTokenIsSet() public {
        vm.prank(alice);
        vm.expectRevert(ScopeStake.TokenNotSet.selector);
        s.stake(1 ether);
    }

    function test_stake_unstake_cooldown_withdraw() public {
        vm.prank(owner);
        s.setToken(IERC20(address(scope)));
        vm.startPrank(alice);
        s.stake(500 ether);
        assertEq(s.staked(alice), 500 ether);
        assertEq(s.totalStaked(), 500 ether);
        s.requestUnstake(200 ether);
        assertEq(s.staked(alice), 300 ether, "pending no longer counts");
        vm.expectRevert(abi.encodeWithSelector(ScopeStake.StillCoolingDown.selector, block.timestamp + 7 days));
        s.withdraw();
        vm.warp(block.timestamp + 7 days);
        uint256 before = scope.balanceOf(alice);
        s.withdraw();
        assertEq(scope.balanceOf(alice) - before, 200 ether);
        vm.expectRevert(ScopeStake.ZeroAmount.selector);
        s.withdraw();
        vm.stopPrank();
    }

    function test_cantUnstakeMoreThanStaked_andCooldownIsCapped() public {
        vm.prank(owner);
        s.setToken(IERC20(address(scope)));
        vm.startPrank(alice);
        s.stake(10 ether);
        vm.expectRevert(ScopeStake.NotEnoughStaked.selector);
        s.requestUnstake(11 ether);
        vm.stopPrank();
        vm.expectRevert(ScopeStake.InvalidConfig.selector);
        new ScopeStake(owner, 31 days);
    }

    function testFuzz_balancesAlwaysAddUp(uint96 a, uint96 b) public {
        vm.prank(owner);
        s.setToken(IERC20(address(scope)));
        uint256 x = bound(uint256(a), 1, 1_000_000 ether);
        vm.startPrank(alice);
        s.stake(x);
        uint256 y = bound(uint256(b), 1, x);
        s.requestUnstake(y);
        vm.stopPrank();
        assertEq(scope.balanceOf(address(s)), s.totalStaked() + s.pending(alice));
    }
}
