const { ethers } = require('ethers');
const ccxt = require('ccxt');
require('dotenv').config();

// Configuration
const CONFIG = {
  INFURA_URL: process.env.INFURA_URL || 'https://mainnet.infura.io/v3/5eb4a0459a1343d291e74abf8e7e26ac',
  PRIVATE_KEY: process.env.PRIVATE_KEY || '0xb6c659a39b1f7e83578ee5247869db06d23d80e5a4bcb4a3fdfda01f94991334',
  UNISWAP_V3_ROUTER: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
  SUSHISWAP_ROUTER: '0xd9e1cE17f2641f24aE83637ab66a0be4c0a4fB9f',
  TOKENS: {
    WBTC: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599',
    WETH: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    USDC: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    XRP: '0x39fBBABf117728857711C3fB5f6C3F6b1B0fF0B1', // Example
    SOL: '0x570A5D26f7765Ecb712C0924E4De4f7aE7A1f7f3', // Example
    BNB: '0xB8c77482e45F1F44dE1745F52C74426C631bDD52',
    SONIC: '0xYOUR_SONIC_ADDRESS', // Replace with actual address
  },
  MIN_PROFIT_USD: 10,
  GAS_LIMIT: 300000,
};

// Initialize provider and wallet
const provider = new ethers.providers.JsonRpcProvider(CONFIG.INFURA_URL);
const wallet = new ethers.Wallet(CONFIG.PRIVATE_KEY, provider);

// Initialize CCXT exchanges
const binance = new ccxt.binance();
const okx = new ccxt.okx();

// Uniswap V3 Router ABI (minimal)
const UNISWAP_V3_ROUTER_ABI = [
  {
    "inputs": [
      { "name": "tokenIn", "type": "address" },
      { "name": "tokenOut", "type": "address" },
      { "name": "fee", "type": "uint24" },
      { "name": "recipient", "type": "address" },
      { "name": "deadline", "type": "uint256" },
      { "name": "amountIn", "type": "uint256" },
      { "name": "amountOutMinimum", "type": "uint256" },
      { "name": "sqrtPriceLimitX96", "type": "uint256" }
    ],
    "name": "exactInputSingle",
    "outputs": [{ "name": "amountOut", "type": "uint256" }],
    "stateMutability": "payable",
    "type": "function"
  }
];

// SushiSwap Router ABI (minimal)
const SUSHISWAP_ROUTER_ABI = [
  {
    "inputs": [
      { "name": "amountIn", "type": "uint256" },
      { "name": "amountOutMin", "type": "uint256" },
      { "name": "path", "type": "address[]" },
      { "name": "to", "type": "address" },
      { "name": "deadline", "type": "uint256" }
    ],
    "name": "swapExactTokensForTokens",
    "outputs": [{ "name": "amounts", "type": "uint256[]" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "name": "amountIn", "type": "uint256" },
      { "name": "path", "type": "address[]" }
    ],
    "name": "getAmountsOut",
    "outputs": [{ "name": "amounts", "type": "uint256[]" }],
    "stateMutability": "view",
    "type": "function"
  }
];

// Initialize contracts
const uniswapRouter = new ethers.Contract(CONFIG.UNISWAP_V3_ROUTER, UNISWAP_V3_ROUTER_ABI, wallet);
const sushiSwapRouter = new ethers.Contract(CONFIG.SUSHISWAP_ROUTER, SUSHISWAP_ROUTER_ABI, wallet);

// Fetch DEX prices
async function getDexPrice(tokenIn, tokenOut, exchange, amountIn = ethers.utils.parseUnits('1', 18)) {
  try {
    if (exchange === 'UniswapV3') {
      const params = {
        tokenIn,
        tokenOut,
        fee: 3000, // 0.3% fee tier
        recipient: wallet.address,
        deadline: Math.floor(Date.now() / 1000) + 60 * 20,
        amountIn,
        amountOutMinimum: 0,
        sqrtPriceLimitX96: 0
      };
      const amountOut = await uniswapRouter.callStatic.exactInputSingle(params);
      return ethers.utils.formatUnits(amountOut, 18);
    } else if (exchange === 'SushiSwap') {
      const amountsOut = await sushiSwapRouter.getAmountsOut(amountIn, [tokenIn, tokenOut]);
      return ethers.utils.formatUnits(amountsOut[1], 18);
    }
  } catch (error) {
    console.error(`Error fetching ${exchange} price for ${tokenIn}/${tokenOut}:`, error.message);
    return null;
  }
}

// Fetch centralized exchange prices
async function getCexPrice(symbol, exchange) {
  try {
    const ticker = await exchange.fetchTicker(symbol);
    return ticker.last;
  } catch (error) {
    console.error(`Error fetching ${exchange.name} price for ${symbol}:`, error.message);
    return null;
  }
}

// Estimate gas cost
async function estimateGasCost() {
  try {
    const gasPrice = await provider.getGasPrice();
    const gasCost = gasPrice.mul(CONFIG.GAS_LIMIT);
    return ethers.utils.formatUnits(gasCost, 'ether');
  } catch (error) {
    console.error('Error estimating gas cost:', error.message);
    return 0;
  }
}

// Check arbitrage opportunities
async function checkArbitrage() {
  const tokens = ['WBTC', 'XRP', 'WETH', 'SOL', 'BNB', 'SONIC'];
  const prices = [];
  const amountIn = ethers.utils.parseUnits('1', 18);

  for (const token of tokens) {
    const tokenIn = CONFIG.TOKENS[token];
    const tokenOut = CONFIG.TOKENS.WETH;
    const symbol = `${token}/WETH`;

    const uniswapPrice = await getDexPrice(tokenIn, tokenOut, 'UniswapV3', amountIn);
    const sushiSwapPrice = await getDexPrice(tokenIn, tokenOut, 'SushiSwap', amountIn);
    const binancePrice = await getCexPrice(symbol, binance);
    const okxPrice = await getCexPrice(symbol, okx);

    prices.push({ token, uniswapPrice, sushiSwapPrice, binancePrice, okxPrice });
  }

  const opportunities = [];
  for (const price of prices) {
    const { token, uniswapPrice, sushiSwapPrice, binancePrice, okxPrice } = price;
    const pricesList = [
      { exchange: 'UniswapV3', price: parseFloat(uniswapPrice) },
      { exchange: 'SushiSwap', price: parseFloat(sushiSwapPrice) },
      { exchange: 'Binance', price: parseFloat(binancePrice) },
      { exchange: 'OKX', price: parseFloat(okxPrice) }
    ].filter(p => p.price);

    if (pricesList.length < 2) continue;

    const minPrice = Math.min(...pricesList.map(p => p.price));
    const maxPrice = Math.max(...pricesList.map(p => p.price));
    const buyExchange = pricesList.find(p => p.price === minPrice).exchange;
    const sellExchange = pricesList.find(p => p.price === maxPrice).exchange;

    const profit = (maxPrice - minPrice) * ethers.utils.formatUnits(amountIn, 18);
    const gasCost = await estimateGasCost();
    const netProfit = profit - gasCost - (amountIn * 0.0009); // Aave flash loan fee (0.09%)

    if (netProfit > CONFIG.MIN_PROFIT_USD) {
      opportunities.push({ token, buyExchange, sellExchange, profit: netProfit });
    }
  }

  return opportunities;
}

// Execute trade (DEX only for simplicity)
async function executeTrade(opportunity, amountIn) {
  try {
    const { buyExchange, sellExchange, token } = opportunity;
    const tokenIn = CONFIG.TOKENS[token];
    const tokenOut = CONFIG.TOKENS.WETH;

    if (buyExchange === 'UniswapV3' && sellExchange === 'SushiSwap') {
      const params = {
        tokenIn,
        tokenOut,
        fee: 3000,
        recipient: wallet.address,
        deadline: Math.floor(Date.now() / 1000) + 60 * 20,
        amountIn,
        amountOutMinimum: 0,
        sqrtPriceLimitX96: 0
      };
      const tx = await uniswapRouter.exactInputSingle(params, { gasLimit: CONFIG.GAS_LIMIT });
      console.log(`Trade executed on Uniswap: ${tx.hash}`);
      await tx.wait();
      return { txHash: tx.hash, profit: opportunity.profit };
    }
    // Add CEX trade logic here if needed
  } catch (error) {
    console.error('Error executing trade:', error.message);
    return null;
  }
}

// Main bot loop
async function main() {
  console.log('Starting arbitrage bot...');
  while (true) {
    const opportunities = await checkArbitrage();
    for (const opp of opportunities) {
      console.log(`Opportunity: Buy ${opp.token} on ${opp.buyExchange}, Sell on ${opp.sellExchange}, Profit: $${opp.profit}`);
      if (opp.buyExchange !== 'Binance' && opp.buyExchange !== 'OKX') {
        const result = await executeTrade(opp, ethers.utils.parseUnits('1', 18));
        if (result) console.log(`Trade executed: ${result.txHash}, Profit: $${result.profit}`);
      }
    }
    await new Promise(resolve => setTimeout(resolve, 10000)); // Check every 10 seconds
  }
}

main().catch(error => console.error('Bot crashed:', error));