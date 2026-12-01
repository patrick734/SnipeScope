// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title ScopeStake
 * @notice Stake $SCOPE to unlock SnipeScope's live feed. Staked tokens stay yours: unstaking starts a cooldown, after
 *         which you withdraw them. There are no rewards and no penalties; nobody else can move staked tokens.
 *
 *         It can be deployed before $SCOPE exists: the owner sets the token once, and it can never change after that.
 */
contract ScopeStake is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_COOLDOWN = 30 days;

    IERC20 public token;
    uint256 public immutable cooldown;
    uint256 public totalStaked;

    mapping(address account => uint256) public staked;
    mapping(address account => uint256) public pending;
    mapping(address account => uint256) public unlockAt;

    event TokenSet(address token);
    event Staked(address indexed account, uint256 amount);
    event UnstakeRequested(address indexed account, uint256 amount, uint256 unlockAt);
    event Withdrawn(address indexed account, uint256 amount);

    error InvalidConfig();
    error TokenNotSet();
    error TokenAlreadySet();
    error ZeroAmount();
    error NotEnoughStaked();
    error StillCoolingDown(uint256 unlockAt);
    error ShortTransfer();

    constructor(address owner_, uint256 cooldown_) Ownable(owner_) {
        if (cooldown_ > MAX_COOLDOWN) revert InvalidConfig();
        cooldown = cooldown_;
    }

    /// @notice Sets $SCOPE, once. After this the owner has no power over the contract.
    function setToken(IERC20 token_) external onlyOwner {
        if (address(token) != address(0)) revert TokenAlreadySet();
        if (address(token_) == address(0)) revert InvalidConfig();
        token = token_;
        emit TokenSet(address(token_));
    }

    function stake(uint256 amount) external nonReentrant {
        if (address(token) == address(0)) revert TokenNotSet();
        if (amount == 0) revert ZeroAmount();
        uint256 before = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        if (token.balanceOf(address(this)) - before != amount) revert ShortTransfer();
        staked[msg.sender] += amount;
        totalStaked += amount;
        emit Staked(msg.sender, amount);
    }

    /// @notice Stops `amount` counting as staked and starts the cooldown. Asking again adds to the amount and restarts
    ///         the cooldown for all of it.
    function requestUnstake(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        if (staked[msg.sender] < amount) revert NotEnoughStaked();
        staked[msg.sender] -= amount;
        totalStaked -= amount;
        pending[msg.sender] += amount;
        unlockAt[msg.sender] = block.timestamp + cooldown;
        emit UnstakeRequested(msg.sender, amount, unlockAt[msg.sender]);
    }

    /// @notice Withdraws everything whose cooldown has ended.
    function withdraw() external nonReentrant {
        uint256 amount = pending[msg.sender];
        if (amount == 0) revert ZeroAmount();
        if (block.timestamp < unlockAt[msg.sender]) revert StillCoolingDown(unlockAt[msg.sender]);
        pending[msg.sender] = 0;
        token.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }
}
