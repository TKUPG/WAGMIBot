const hre = require("hardhat");

  async function main() {
    const ArbitrageBot = await hre.ethers.getContractFactory("WAGMIArbitrageBot");
    const arbitrageBot = await ArbitrageBot.deploy(
      "0x6Ae43c61F2c1E29bD12eB6c1c1E0e0651B3dB9d3", // Aave V3 Lending Pool (Sepolia)
      "0xE592427A0AEce92De3Edee1F18E0157C05861564", // Uniswap V3 Router
      "0xd9e1cE17f2641f24aE83637ab66a0be4c0a4fB9f"  // SushiSwap Router
    );
    await arbitrageBot.deployed();
    console.log("WAGMIArbitrageBot deployed to:", arbitrageBot.address);
  }

  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });