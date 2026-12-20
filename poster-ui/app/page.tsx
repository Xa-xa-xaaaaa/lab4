"use client";
import { useState, useEffect } from "react";
import Web3 from "web3";

declare global {
  interface Window {
    ethereum?: any;
  }
}

const POSTER_ADDRESS = "0xC4563A9212B8525C338F4808dc04b6CC166fBC6e";
const TOKEN_ADDRESS = "0x69d442BEC5806256bD21d2acf7FEa7b343081fe2";
const READ_RPC = "https://sepolia.gateway.tenderly.co";

const POSTER_ABI = [
  {"inputs":[{"internalType":"address","name":"_tokenAddress","type":"address"},{"internalType":"uint256","name":"_threshold","type":"uint256"}],"stateMutability":"nonpayable","type":"constructor"},
  {"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"user","type":"address"},{"indexed":false,"internalType":"string","name":"content","type":"string"},{"indexed":true,"internalType":"string","name":"tag","type":"string"}],"name":"NewPost","type":"event"},
  {"inputs":[],"name":"threshold","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"tokenAddress","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"string","name":"content","type":"string"},{"internalType":"string","name":"tag","type":"string"}],"name":"post","outputs":[],"stateMutability":"nonpayable","type":"function"}
];

const ERC20_ABI = [
  {"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"balanceOf","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"}
];

export default function Home() {
  const [web3, setWeb3] = useState<Web3 | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [posterContract, setPosterContract] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [balance, setBalance] = useState("0");
  const [threshold, setThreshold] = useState("0");
  const [canPost, setCanPost] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [content, setContent] = useState("");
  const [tag, setTag] = useState("");
  const [filterTag, setFilterTag] = useState("");

  const [checkAddr, setCheckAddr] = useState("");
  const [checkResult, setCheckResult] = useState<any>(null);

  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        setErrorMsg(null);
        const chainId = await window.ethereum.request({ method: "eth_chainId" });
        if (chainId !== "0xaa36a7") {
          await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: "0xaa36a7" }],
          });
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

        const web3Instance = new Web3(window.ethereum);
        const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
        setWeb3(web3Instance);
        setAccount(accounts[0]);

        const posterInst = new web3Instance.eth.Contract(POSTER_ABI, POSTER_ADDRESS);
        setPosterContract(posterInst);

        await loadData(accounts[0]);
      } catch (error: any) {
        console.error("Ошибка подключения:", error);
        setErrorMsg(error.message || "Ошибка подключения");
      }
    } else {
      alert("Установите MetaMask");
    }
  };

  const switchAccount = async () => {
    if (!window.ethereum) return;
    try {
      setErrorMsg(null);
      try {
        await window.ethereum.request({
          method: "wallet_revokePermissions",
          params: [{ eth_accounts: {} }],
        });
      } catch {
      }
      await connectWallet();
    } catch (error: any) {
      console.error("Ошибка смены аккаунта:", error);
      setErrorMsg(error.message || "Ошибка смены аккаунта");
    }
  };

  const loadData = async (userAccount: string) => {
    try {
      setErrorMsg(null);
      const readWeb3 = new Web3(READ_RPC);
      const readPoster: any = new readWeb3.eth.Contract(POSTER_ABI, POSTER_ADDRESS);
      const readToken: any = new readWeb3.eth.Contract(ERC20_ABI, TOKEN_ADDRESS);

      const bal = await readToken.methods.balanceOf(userAccount).call();
      const thresh = await readPoster.methods.threshold().call();

      const balFormatted = readWeb3.utils.fromWei(String(bal), "ether");
      const threshFormatted = readWeb3.utils.fromWei(String(thresh), "ether");

      setBalance(balFormatted);
      setThreshold(threshFormatted);
      setCanPost(Number(balFormatted) >= Number(threshFormatted));

      const latestBlock = Number(await readWeb3.eth.getBlockNumber());
      const startBlock = Math.max(0, latestBlock - 2000);
      const CHUNK_SIZE = 200;
      let allEvents: any[] = [];

      for (let from = startBlock; from <= latestBlock; from += CHUNK_SIZE) {
        const to = Math.min(from + CHUNK_SIZE - 1, latestBlock);
        try {
          const chunkEvents = await readPoster.getPastEvents("NewPost", {
            fromBlock: from,
            toBlock: to,
          });
          allEvents = [...allEvents, ...chunkEvents];
        } catch (chunkErr) {
          console.warn(`Чанк ${from}-${to} не прочитан:`, chunkErr);
        }
      }

      const formattedPosts = allEvents.map((e: any) => ({
        user: e.returnValues.user,
        content: e.returnValues.content,
        tagHash: e.returnValues.tag,
      }));
      setPosts(formattedPosts.reverse());
    } catch (error: any) {
      console.error("Ошибка загрузки данных:", error);
      setErrorMsg("Ошибка чтения: " + (error.message || ""));
    }
  };

  const checkBalanceOfAddress = async () => {
    if (!checkAddr) return;
    try {
      const readWeb3 = new Web3(READ_RPC);
      const readToken: any = new readWeb3.eth.Contract(ERC20_ABI, TOKEN_ADDRESS);
      const bal = await readToken.methods.balanceOf(checkAddr).call();
      const balFormatted = readWeb3.utils.fromWei(String(bal), "ether");
      setCheckResult({
        address: checkAddr,
        balance: balFormatted,
        canPost: Number(balFormatted) >= Number(threshold || 0),
      });
    } catch (e: any) {
      setCheckResult({ address: checkAddr, error: e.message || "Ошибка" });
    }
  };

  const handlePost = async () => {
    if (!posterContract || !account || !content || !tag || !canPost) return;
    try {
      await posterContract.methods.post(content, tag).send({ from: account });
      setContent("");
      setTag("");
      await loadData(account);
    } catch (error: any) {
      console.error("Ошибка постинга:", error);
      setErrorMsg("Ошибка постинга: " + (error.message || "Недостаточно токенов"));
    }
  };

  const filteredPosts = filterTag && web3
    ? posts.filter((post) => post.tagHash === web3.utils.keccak256(filterTag))
    : posts;

  return (
    <main className="p-8 max-w-3xl mx-auto font-sans">
      <h1 className="text-3xl font-bold mb-6 text-center">Poster with Token Check</h1>

      {!account ? (
        <div className="text-center">
          <button onClick={connectWallet} className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700">
            Подключить MetaMask
          </button>
        </div>
      ) : (
        <div className="bg-gray-100 p-6 rounded-lg text-black shadow-md">
          <p className="mb-2"><strong>Аккаунт:</strong> <span className="break-all text-sm">{account}</span></p>
          <p className="mb-2"><strong>Баланс токена XAcoin:</strong> <span className="text-green-600 font-bold">{balance}</span></p>
          <p className="mb-4"><strong>Порог для постинга:</strong> {threshold}</p>

          <button onClick={switchAccount} className="mb-4 bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700">
            🔄 Сменить аккаунт
          </button>

          {errorMsg && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded mb-4">
              {errorMsg}
            </div>
          )}

          {!canPost && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded mb-4">
              У вас недостаточно токенов для создания поста (нужно минимум {threshold}).
            </div>
          )}

          {canPost && (
            <div className="mb-6 p-4 border rounded bg-white shadow-sm">
              <h2 className="text-xl font-semibold mb-4">Создать пост</h2>
              <input
                type="text"
                placeholder="Текст поста"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full p-2 border rounded mb-2"
              />
              <input
                type="text"
                placeholder="Тег"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="w-full p-2 border rounded mb-4"
              />
              <button onClick={handlePost} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 w-full">
                Отправить
              </button>
            </div>
          )}

          <div className="mb-8 p-4 border rounded bg-white shadow-sm">
            <h2 className="text-xl font-semibold mb-2">Проверка любого адреса</h2>
            <input
              type="text"
              placeholder="Вставьте адрес (0x...)"
              value={checkAddr}
              onChange={(e) => setCheckAddr(e.target.value)}
              className="w-full p-2 border rounded mb-2"
            />
            <button onClick={checkBalanceOfAddress} className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700">
              Проверить баланс
            </button>
            {checkResult && (
              <div className="mt-2 text-sm">
                <div>Адрес: <span className="break-all">{checkResult.address}</span></div>
                {checkResult.error ? (
                  <div className="text-red-600">Ошибка: {checkResult.error}</div>
                ) : (
                  <>
                    <div>Баланс: <strong>{checkResult.balance}</strong></div>
                    <div className={checkResult.canPost ? "text-green-700" : "text-red-700"}>
                      {checkResult.canPost ? "✅ Может постить" : "❌ Недостаточно токенов для постинга"}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-xl font-semibold mb-2">Лента постов</h2>
            <input
              type="text"
              placeholder="Фильтр по тегу"
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              className="w-full p-2 border rounded mb-4"
            />
            <ul className="space-y-4">
              {filteredPosts.length === 0 ? (
                <p className="text-gray-500">Постов пока нет.</p>
              ) : (
                filteredPosts.map((post, index) => (
                  <li key={index} className="p-4 border rounded bg-white shadow-sm">
                    <p className="font-medium text-lg">{post.content}</p>
                    <p className="text-xs text-gray-500 mt-2">Автор: {post.user}</p>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}
    </main>
  );
}