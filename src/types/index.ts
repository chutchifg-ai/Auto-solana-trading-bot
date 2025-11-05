export interface TradingConfig {
  buyAmountSol: number;
  minLiquiditySol: number;
  maxSlippageBps: number;
  stopLossPercentage: number;
  takeProfitPercentage: number;
  maxPositionSizeSol: number;
  aggressiveMode: boolean;
  quickEntryEnabled: boolean;
  trendWeight: number;
  maxConcurrentTrades: number;
}

export interface TokenPosition {
  tokenAddress: string;
  tokenSymbol: string;
  tokenName: string;
  entryPrice: number;
  currentPrice: number;
  amountTokens: number;
  investedSol: number;
  currentValueSol: number;
  pnlSol: number;
  pnlPercentage: number;
  entryTime: Date;
  stopLossPrice: number;
  takeProfitPrice: number;
}

export interface TrendingToken {
  address: string;
  symbol: string;
  name: string;
  score: number;
  sources: string[];
  mentionCount: number;
  marketCapUsd?: number;
  liquidityUsd?: number;
  priceUsd?: number;
  priceChange24h?: number;
  holderCount?: number;
  timestamp: Date;
}

export interface TokenMetadata {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  supply: number;
  marketCapUsd?: number;
  liquidityUsd?: number;
  priceUsd?: number;
  priceChange24h?: number;
  holderCount?: number;
  topHoldersPercent?: number;
  isScam?: boolean;
}

export interface TradeSignal {
  action: 'BUY' | 'SELL';
  tokenAddress: string;
  confidence: number;
  reason: string;
  timestamp: Date;
}

export interface BotState {
  isRunning: boolean;
  activePositions: Map<string, TokenPosition>;
  totalPnlSol: number;
  totalTrades: number;
  successfulTrades: number;
  failedTrades: number;
  startTime: Date;
  lastUpdateTime: Date;
  solBalance: number;
}

export interface PumpPortalTrade {
  signature: string;
  mint: string;
  traderPublicKey: string;
  txType: 'buy' | 'sell';
  tokenAmount: number;
  solAmount: number;
  timestamp: number;
  newTokenAmount?: number;
  marketCapSol?: number;
  vTokensInBondingCurve?: number;
  vSolInBondingCurve?: number;
}
