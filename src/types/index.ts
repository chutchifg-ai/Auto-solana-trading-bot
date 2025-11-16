import { PublicKey } from '@solana/web3.js';

export interface TokenPosition {
  mint: string;
  amount: number;
  buyPrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercentage: number;
  timestamp: number;
}

export interface TradeEvent {
  mint: string;
  traderPublicKey: string;
  txType: 'buy' | 'sell';
  tokenAmount: number;
  solAmount: number;
  timestamp: number;
  signature: string;
  newTokenPrice?: number;
}

export interface BotConfig {
  buyAmountSol: number;
  maxConcurrentTrades: number;
  stopLossPercentage: number;
  takeProfitPercentage: number;
  slippageBps: number;
  minLiquiditySol?: number;
}

export interface BotState {
  isRunning: boolean;
  activeTrades: Map<string, TokenPosition>;
  totalPnl: number;
  totalTrades: number;
  successfulTrades: number;
  failedTrades: number;
  startTime?: number;
}

export interface TokenMetadata {
  name?: string;
  symbol?: string;
  uri?: string;
  mint: string;
}

export interface PumpPortalMessage {
  txType: 'buy' | 'sell';
  mint: string;
  solAmount: number;
  tokenAmount: number;
  traderPublicKey: string;
  timestamp: number;
  signature: string;
}

export interface AITradeCommand {
  action: 'buy' | 'sell' | 'status' | 'stop' | 'start' | 'config';
  token?: string;
  amount?: number;
  parameters?: Partial<BotConfig>;
}

export interface AIResponse {
  success: boolean;
  message: string;
  data?: any;
}

export interface WebSocketMessage {
  type: 'trade' | 'position' | 'status' | 'error';
  data: any;
}