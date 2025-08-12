// SPDX-License-Identifier: MIT
pragma solidity 0.8.10;

import "@aave/core-v3/contracts/flashloan/base/FlashLoanSimpleReceiverBase.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@uniswap/v3-periphery/contracts/interfaces/ISwapRouter.sol";

contract WAGMIArbitrageBot is FlashLoanSimpleReceiverBase {
    address public owner;
    ISwapRouter public uniswapRouter;
    address public sushiSwapRouter;

    constructor(address _aaveLendingPool, address _uniswapRouter, address _sushiSwapRouter) 
        FlashLoanSimpleReceiverBase(IPoolAddressesProvider(_aaveLendingPool)) {
        owner = msg.sender;
        uniswapRouter = ISwapRouter(_uniswapRouter);
        sushiSwapRouter = _sushiSwapRouter;
    }

    function requestFlashLoan(address token, uint256 amount, address tokenOut) external {
        require(msg.sender == owner, "Only owner");
        POOL.flashLoanSimple(address(this), token, amount, abi.encode(tokenOut), 0);
    }

    function executeOperation(
        address token,
        uint256 amount,
        uint256 fee,
        address,
        bytes calldata params
    ) external override returns (bool) {
        require(msg.sender == address(POOL), "Unauthorized");
        (address tokenOut) = abi.decode(params, (address));

        IERC20(token).approve(address(uniswapRouter), amount);
        ISwapRouter.ExactInputSingleParams memory swapParams = ISwapRouter.ExactInputSingleParams({
            tokenIn: token,
            tokenOut: tokenOut,
            fee: 3000,
            recipient: address(this),
            deadline: block.timestamp + 1200,
            amountIn: amount,
            amountOutMinimum: 0,
            sqrtPriceLimitX96: 0
        });
        uint256 amountOut = uniswapRouter.exactInputSingle(swapParams);

        IERC20(token).approve(address(POOL), amount + fee);
        return true;
    }

    function withdraw(address token) external {
        require(msg.sender == owner, "Only owner");
        IERC20(token).transfer(owner, IERC20(token).balanceOf(address(this)));
    }
}