import { parseAbi } from "viem";

export const erc20Abi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function decimals() view returns (uint8)",
]);

/** ScopeStake: stake $SCOPE for instant access. */
export const stakeAbi = parseAbi([
  "function stake(uint256 amount)",
  "function requestUnstake(uint256 amount)",
  "function withdraw()",
  "function staked(address) view returns (uint256)",
  "function pending(address) view returns (uint256)",
  "function unlockAt(address) view returns (uint256)",
  "function totalStaked() view returns (uint256)",
  "function cooldown() view returns (uint256)",
]);
