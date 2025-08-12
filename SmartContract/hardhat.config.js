require("@nomicfoundation/hardhat-toolbox");
require('dotenv').config();

const INFURA_URL = process.env.INFURA_URL;
const PRIVATE_KEY = process.env.PRIVATE_KEY;

if (!INFURA_URL) {
  throw new Error('INFURA_URL is not set in .env file. Expected format: https://sepolia.infura.io/v3/YOUR_INFURA_PROJECT_ID');
}
if (!PRIVATE_KEY) {
  throw new Error('PRIVATE_KEY is not set in .env file. Expected format: 0xYOUR_64_CHARACTER_HEX_KEY');
}

module.exports = {
  solidity: {
  compilers: [
    {
      version: "0.8.10", // For WAGMIArbitrageBot.sol and Aave
      settings: {
        optimizer: {
          enabled: true,
          runs: 200
        }
      }
    },
    {
      version: "0.8.28", // For Lock.sol
      settings: {
        optimizer: {
          enabled: true,
          runs: 200
        }
      }
    }
  ]
}
};