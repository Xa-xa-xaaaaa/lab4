import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.39",
      },
      production: {
        version: "0.8.39",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },
  networks: {
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    hardhatOp: {
      type: "edr-simulated",
      chainType: "op",
    },
    sepolia: {
      type: "http",
      url: "https://sepolia.gateway.tenderly.co",
      accounts: ["272e377da2fc658eaab03286eebc7fc7fe92da222aede0f9f7c39f9b978ba400"], 
      chainId: 11155111,
      timeout: 200000,
    },
    },
     verify: {
    etherscan: {
      apiKey: "X74XT4Q448ZM2YNB1D3CNVDH5ZWNBR8UCW",
    },
  },
});
