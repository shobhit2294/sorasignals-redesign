export const SAMPLE_ROUTE_SIZE = 5_000;
export const FEE_MODEL = Object.freeze({
  buyTakerRate: 0.002,
  sellTakerRate: 0.002,
  withdrawalUsd: 1.2,
  networkUsd: 0.35,
  slippageRate: 0.0015
});

function estimateNetSpread(buy, sell, tradeSize = SAMPLE_ROUTE_SIZE) {
  const quantity = tradeSize / buy;
  const sellValue = quantity * sell;
  const fees = tradeSize * FEE_MODEL.buyTakerRate
    + sellValue * FEE_MODEL.sellTakerRate
    + FEE_MODEL.withdrawalUsd
    + FEE_MODEL.networkUsd
    + tradeSize * FEE_MODEL.slippageRate;
  return Number((((sellValue - tradeSize - fees) / tradeSize) * 100).toFixed(2));
}

function makeSampleRoute({ id, coin, name, buyVenue, sellVenue, buy, targetNetPct, depth, route, network, color, bg, updated, regionLimitedSample = false }) {
  const fixedCostRate = (FEE_MODEL.withdrawalUsd + FEE_MODEL.networkUsd) / SAMPLE_ROUTE_SIZE;
  const targetNetRate = targetNetPct / 100;
  const grossSpreadRate = (targetNetRate + FEE_MODEL.buyTakerRate + FEE_MODEL.sellTakerRate + FEE_MODEL.slippageRate + fixedCostRate) / (1 - FEE_MODEL.sellTakerRate);
  const sell = buy * (1 + grossSpreadRate);
  return { id, coin, name, buyVenue, sellVenue, buy, sell, spread: estimateNetSpread(buy, sell), depth, route, network, color, bg, updated, regionLimitedSample };
}

// Synthetic values let the UI show how filtering and fee math work. They are not market quotes.
export const SAMPLE_OPPORTUNITIES = [
  makeSampleRoute({ id: "sol", coin: "SOL", name: "Solana", buyVenue: "KuCoin", sellVenue: "Raydium", buy: 107.82, targetNetPct: 0.62, depth: 48200, route: "cex-dex", network: "Solana", color: "#6373d2", bg: "#eef0ff", updated: "12 sec" }),
  makeSampleRoute({ id: "sol-alt", coin: "SOL", name: "Solana", buyVenue: "Binance", sellVenue: "Orca", buy: 108.05, targetNetPct: 0.44, depth: 31500, route: "cex-dex", network: "Solana", color: "#6373d2", bg: "#eef0ff", updated: "sample" }),
  makeSampleRoute({ id: "eth", coin: "ETH", name: "Ethereum", buyVenue: "OKX", sellVenue: "Uniswap", buy: 2517.71, targetNetPct: 0.39, depth: 125600, route: "cex-dex", network: "Ethereum", color: "#6c76ab", bg: "#edf0fa", updated: "18 sec", regionLimitedSample: true }),
  makeSampleRoute({ id: "xrp", coin: "XRP", name: "XRP", buyVenue: "PancakeSwap", sellVenue: "Gate.io", buy: 1.4507, targetNetPct: 0.47, depth: 36700, route: "dex-cex", network: "BNB Chain", color: "#49616a", bg: "#eaf0f1", updated: "22 sec" }),
  makeSampleRoute({ id: "bnb", coin: "BNB", name: "BNB", buyVenue: "KuCoin", sellVenue: "PancakeSwap", buy: 710.65, targetNetPct: 0.71, depth: 68300, route: "cex-dex", network: "BNB Chain", color: "#b4872b", bg: "#faf3df", updated: "31 sec" }),
  makeSampleRoute({ id: "arb", coin: "ARB", name: "Arbitrum", buyVenue: "MEXC", sellVenue: "OKX", buy: 0.584, targetNetPct: 0.34, depth: 29600, route: "cex-cex", network: "Arbitrum", color: "#4778a0", bg: "#e9f1f8", updated: "36 sec", regionLimitedSample: true })
];

export const DATA_NOTICE = "Illustrative sample data. Not live prices, executable quotes, or a promise of profit.";


