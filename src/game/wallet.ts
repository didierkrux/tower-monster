// Wear the Meebits you hold: connect an Ethereum wallet and read which Meebits it owns, plus the ones
// delegated to it from a vault (delegate.xyz). Read only: the game asks for the address, never for a
// signature or a transaction. Wallets connect through Reown AppKit (WalletConnect). All of it is only
// downloaded when a wallet is used.

const MEEBITS = "0x7Bd29408f11D2bFC23c34f18275bBf23bB716Bc7";
const DELEGATE_V2 = "0x00000000000000447e69651d841bD8D104Bed493";
const DELEGATE_V1 = "0x00000000000076A84feF008CDAbe6409d2FE638B";
/** Public Ethereum nodes, tried in this order. */
const RPCS = ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com", "https://cloudflare-eth.com"];
const MAX_PER_WALLET = 2000;

type Address = `0x${string}`;

/** What the account remembers of its wallet (kept in the save, so it follows to other devices). */
export interface WalletMeebits {
  address: string;
  own: number[];
  delegated: number[];
}

/** Reown (WalletConnect) project. It identifies the app and is public: every page visitor can see it. */
const PROJECT_ID: string = import.meta.env.VITE_WALLET_CONNECT_PROJECT_ID ?? "5b0007da5d8255ba4cbe0f41d2e943e4";

type AppKit = ReturnType<(typeof import("@reown/appkit"))["createAppKit"]>;
let kit: Promise<AppKit> | null = null;

/** Reown's wallet window, downloaded the first time it is needed. */
function appKit(): Promise<AppKit> {
  kit ??= (async () => {
    const [{ createAppKit }, { EthersAdapter }, { mainnet }] = await Promise.all([
      import("@reown/appkit"), import("@reown/appkit-adapter-ethers"), import("@reown/appkit/networks"),
    ]);
    const k = createAppKit({
      projectId: PROJECT_ID,
      adapters: [new EthersAdapter()],
      networks: [mainnet],
      metadata: {
        name: "Tower Monster", description: "Play as your own Meebits. Reads your address only.",
        url: location.origin, icons: [`${location.origin}/icon-192.png`],
      },
      // Only wallets: no email or social logins, no buying or swapping, no tracking.
      features: { email: false, socials: [], swaps: false, onramp: false, analytics: false },
      enableReconnect: false,
      enableNetworkSwitch: false,
      allowUnsupportedChain: true, // the address is all we need, whatever network the wallet is on
      themeMode: "dark",
      themeVariables: { "--w3m-accent": "#8a5cff", "--w3m-z-index": 60 },
    });
    await k.ready();
    return k;
  })();
  kit.catch(() => (kit = null)); // offline: try again next time
  return kit;
}

/**
 * Let the player pick a wallet (browser extension, wallet app, or QR code) and return its address, or
 * null if they closed the window. The connection ends right after: the address is all the game uses.
 */
export async function askAddress(onShown: () => void): Promise<string | null> {
  const k = await Promise.race([
    appKit(),
    new Promise<never>((_, no) => setTimeout(() => no(new Error("wallet window took too long")), 30_000)),
  ]);
  if (k.getAddress("eip155")) await k.disconnect("eip155").catch(() => {});
  const address = await new Promise<string | null>((done) => {
    let opened = false;
    const stop: (() => void)[] = [];
    const finish = (a: string | null) => {
      stop.forEach((f) => f());
      done(a);
    };
    stop.push(k.subscribeAccount((a) => {
      if (a.isConnected && a.address) finish(a.address);
    }, "eip155"));
    stop.push(k.subscribeState((st) => {
      if (st.open) opened = true;
      // Closed: leave a moment for a connection made as it closes.
      else if (opened) setTimeout(() => finish(k.getAddress("eip155") ?? null), 400);
    }));
    void k.open({ view: "Connect", namespace: "eip155" }).then(onShown);
  });
  await k.close().catch(() => {});
  if (address) await k.disconnect("eip155").catch(() => {});
  return address;
}

/** The Meebits this address holds, and the ones delegated to it. Throws if Ethereum can't be reached. */
export async function readMeebits(address: string): Promise<WalletMeebits> {
  const { createPublicClient, fallback, http, parseAbi, zeroHash } = await import("viem");
  const { mainnet } = await import("viem/chains");
  const client = createPublicClient({
    chain: mainnet,
    transport: fallback(RPCS.map((url) => http(url, { timeout: 12_000, retryCount: 1 }))),
  });
  const nft = parseAbi([
    "function balanceOf(address) view returns (uint256)",
    "function ownerOf(uint256) view returns (address)",
    "function tokenOfOwnerByIndex(address,uint256) view returns (uint256)",
  ]);
  const registry2 = parseAbi([
    "struct Delegation { uint8 type_; address to; address from; bytes32 rights; address contract_; uint256 tokenId; uint256 amount; }",
    "function getIncomingDelegations(address to) view returns (Delegation[])",
  ]);
  const registry1 = parseAbi([
    "struct DelegationInfo { uint8 type_; address vault; address delegate; address contract_; uint256 tokenId; }",
    "function getDelegationsByDelegate(address delegate) view returns (DelegationInfo[])",
  ]);
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

  const heldBy = async (owner: Address): Promise<number[]> => {
    const n = Math.min(Number(await client.readContract({ address: MEEBITS, abi: nft, functionName: "balanceOf", args: [owner] })), MAX_PER_WALLET);
    if (!n) return [];
    const ids = await client.multicall({
      allowFailure: false,
      contracts: Array.from({ length: n }, (_, i) => ({ address: MEEBITS, abi: nft, functionName: "tokenOfOwnerByIndex", args: [owner, BigInt(i)] }) as const),
    });
    return ids.map(Number).sort((a, b) => a - b);
  };

  const me = address as Address;
  const [own, v2, v1] = await Promise.all([
    heldBy(me),
    client.readContract({ address: DELEGATE_V2, abi: registry2, functionName: "getIncomingDelegations", args: [me] }),
    client.readContract({ address: DELEGATE_V1, abi: registry1, functionName: "getDelegationsByDelegate", args: [me] }),
  ]);

  // Both registries count alike here: 1 = the whole vault, 2 = one contract, 3 = one token.
  // A v2 delegation limited to some other named right doesn't count.
  const grants = [
    ...v2.filter((d) => d.rights === zeroHash).map((d) => ({ type: d.type_, vault: d.from, contract: d.contract_, token: d.tokenId })),
    ...v1.map((d) => ({ type: d.type_, vault: d.vault, contract: d.contract_, token: d.tokenId })),
  ];
  const vaults = new Set<Address>();
  const single: { vault: Address; token: bigint }[] = [];
  for (const g of grants) {
    if (g.type === 1 || (g.type === 2 && same(g.contract, MEEBITS))) vaults.add(g.vault);
    else if (g.type === 3 && same(g.contract, MEEBITS)) single.push(g);
  }
  const delegated = new Set((await Promise.all([...vaults].map(heldBy))).flat());
  if (single.length) {
    // One token: only while the vault that delegated it still holds it.
    const owners = await client.multicall({
      contracts: single.map((g) => ({ address: MEEBITS, abi: nft, functionName: "ownerOf", args: [g.token] }) as const),
    });
    single.forEach((g, i) => {
      const o = owners[i];
      if (o.status === "success" && same(o.result, g.vault)) delegated.add(Number(g.token));
    });
  }
  for (const id of own) delegated.delete(id);
  return { address, own, delegated: [...delegated].sort((a, b) => a - b) };
}
