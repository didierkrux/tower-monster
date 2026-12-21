// Wear the Meebits you hold: connect an Ethereum wallet and read which Meebits it owns, plus the ones
// delegated to it from a vault (delegate.xyz). Read only: the game asks for the address, never for a
// signature or a transaction. `viem` is only downloaded when a wallet is used.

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

interface Eip1193 {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

export interface FoundWallet {
  name: string;
  provider: Eip1193;
}

/** The wallets in this browser (extensions, or the wallet app whose browser this is). */
export async function findWallets(): Promise<FoundWallet[]> {
  const found = new Map<string, FoundWallet>();
  const onAnnounce = (e: Event) => {
    const d = (e as CustomEvent<{ info: { uuid: string; name: string }; provider: Eip1193 }>).detail;
    if (d?.provider) found.set(d.info.uuid, { name: d.info.name, provider: d.provider });
  };
  window.addEventListener("eip6963:announceProvider", onAnnounce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((r) => setTimeout(r, 250));
  window.removeEventListener("eip6963:announceProvider", onAnnounce);
  const injected = (window as unknown as { ethereum?: Eip1193 }).ethereum;
  if (!found.size && injected) found.set("injected", { name: "Wallet", provider: injected });
  return [...found.values()];
}

/** Ask the wallet for its address. Throws if the player says no. */
export async function askAddress(w: FoundWallet): Promise<string> {
  const accounts = (await w.provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!/^0x[0-9a-fA-F]{40}$/.test(accounts?.[0] ?? "")) throw new Error("no account");
  return accounts[0];
}

/** Links that open the game inside a wallet app's own browser (phones have no extensions). */
export function walletAppLinks(): { name: string; url: string }[] {
  const page = `${location.origin}${location.pathname}`;
  return [
    { name: "MetaMask", url: `https://metamask.app.link/dapp/${page.replace(/^https?:\/\//, "")}` },
    { name: "Coinbase Wallet", url: `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(page)}` },
    { name: "Trust Wallet", url: `https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(page)}` },
  ];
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
