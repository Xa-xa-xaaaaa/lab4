import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";

describe("Poster with token check", async function () {
  const { viem } = await network.connect();
  const publicClient = await viem.getPublicClient();
  const walletClients = await viem.getWalletClients();
  const [owner, richUser, poorUser] = walletClients;

  it("Rich user can post, poor user cannot", async function () {
    const totalSupply = 1000n * 10n ** 18n;
    const token = await viem.deployContract("Token", ["TestToken", "TST", totalSupply]);

    await token.write.mint([richUser.account.address, 500n * 10n ** 18n], {
      account: owner.account,
    });

    const threshold = 100n * 10n ** 18n;
    const poster = await viem.deployContract("Poster", [token.address, threshold]);

    const tx = await poster.write.post(["Hello from rich", "rich"], {
      account: richUser.account,
    });
    await publicClient.waitForTransactionReceipt({ hash: tx });

    const events = await publicClient.getContractEvents({
      address: poster.address,
      abi: poster.abi,
      eventName: "NewPost",
      fromBlock: await publicClient.getBlockNumber() - 1n,
      strict: true,
    });
    assert.equal(events.length, 1);
    const posted: any = events[0];
    assert.equal(posted.args.content, "Hello from rich");

    await assert.rejects(
      poster.write.post(["Hello from poor", "poor"], {
        account: poorUser.account,
      }),
      /Not enough tokens/
    );
  });
});