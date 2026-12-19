import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("PosterModule", (m) => {
  const tokenAddress = "0x69d442BEC5806256bD21d2acf7FEa7b343081fe2";
  const threshold = 1000n * 10n ** 18n;

  const poster = m.contract("Poster", [tokenAddress, threshold]);
  return { poster };
});