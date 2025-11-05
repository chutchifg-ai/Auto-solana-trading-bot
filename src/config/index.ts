import dotenv from 'dotenv';
import { TradingConfig } from '../types';

dotenv.config();

export const config = {
  // Solana
  privateKey: process.env.PRIVATE_KEY || '',
  rpcEndpoint: process.env.RPC_ENDPOINT || 'https://api.mainnet-beta.solana.com',
  commitmentLevel: process.env.COMMITMENT_LEVEL || 'confirmed',

  // Telegram
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',

  // Twitter
  twitterApiKey: process.env.TWITTER_API_KEY || '',
  twitterApiSecret: process.env.TWITTER_API_SECRET || '',
  twitterAccessToken: process.env.TWITTER_ACCESS_TOKEN || '',
  twitterAccessSecret: process.env.TWITTER_ACCESS_SECRET || '',

  // PumpPortal
  pumpPortalWsUrl: process.env.PUMPPORTAL_WS_URL || 'wss://pumpportal.fun/api/data',

  // Trending Sources
  enableTelegramTrending: process.env.ENABLE_TELEGRAM_TRENDING === 'true',
  enableTwitterTrending: process.env.ENABLE_TWITTER_TRENDING === 'true',
  enableDexScreener: process.env.ENABLE_DEXSCREENER === 'true',
  enableBirdEye: process.env.ENABLE_BIRDEYE === 'true',

  // Risk Management
  minHolderCount: parseInt(process.env.MIN_HOLDER_COUNT || '50'),
  maxTop10HoldingsPercent: parseInt(process.env.MAX_TOP_10_HOLDINGS_PERCENT || '30'),
  minMarketCapUsd: parseInt(process.env.MIN_MARKET_CAP_USD || '10000'),
};

export const tradingConfig: TradingConfig = {
  buyAmountSol: parseFloat(process.env.BUY_AMOUNT_SOL || '0.01'),
  minLiquiditySol: parseFloat(process.env.MIN_LIQUIDITY_SOL || '5'),
  maxSlippageBps: parseInt(process.env.MAX_SLIPPAGE_BPS || '1000'),
  stopLossPercentage: parseFloat(process.env.STOP_LOSS_PERCENTAGE || '30'),
  takeProfitPercentage: parseFloat(process.env.TAKE_PROFIT_PERCENTAGE || '100'),
  maxPositionSizeSol: parseFloat(process.env.MAX_POSITION_SIZE_SOL || '0.5'),
  aggressiveMode: process.env.AGGRESSIVE_MODE === 'true',
  quickEntryEnabled: process.env.QUICK_ENTRY_ENABLED === 'true',
  trendWeight: parseFloat(process.env.TREND_WEIGHT || '0.7'),
  maxConcurrentTrades: parseInt(process.env.MAX_CONCURRENT_TRADES || '10'),
};

export const validateConfig = (): boolean => {
  const errors: string[] = [];

  if (!config.privateKey) {
    errors.push('PRIVATE_KEY is required');
  }

  if (!config.telegramBotToken) {
    errors.push('TELEGRAM_BOT_TOKEN is required');
  }

  if (!config.telegramChatId) {
    errors.push('TELEGRAM_CHAT_ID is required');
  }

  if (errors.length > 0) {
    console.error('Configuration errors:');
    errors.forEach(error => console.error(`  - ${error}`));
    return false;
  }

  return true;
};
