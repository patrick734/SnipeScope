// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {ScopeStake} from "../src/ScopeStake.sol";

/**
 * Deploys ScopeStake on Elysium mainnet, before $SCOPE exists (the owner sets the token once after launch).
 *
 *   OWNER=0x… forge script script/Deploy.s.sol --rpc-url elysium --broadcast --account deployer
 */
contract Deploy is Script {
    function run() external returns (ScopeStake s) {
        if (block.chainid != 99901 && !vm.envOr("ALLOW_OTHER_CHAIN", false)) revert("Not Elysium mainnet (chain 99901)");
        vm.startBroadcast();
        s = new ScopeStake(vm.envAddress("OWNER"), vm.envOr("COOLDOWN", uint256(7 days)));
        vm.stopBroadcast();
        console2.log("ScopeStake:", address(s));
        console2.log("After $SCOPE launches: cast send <ScopeStake> 'setToken(address)' <token> --account <your keystore> --rpc-url elysium");
    }
}
