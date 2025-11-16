import dotenv from 'dotenv';

dotenv.config();

// Solana Configuration
export const PRIVATE_KEY = process.env.PRIVATE_KEY || '';
export const RPC_ENDPOINT = process.env.RPC_ENDPOINT || 'https://api.mainnet-beta.solana.com';
export const COMMITMENT_LEVEL = process.env.COMMITMENT_LEVEL || 'confirmed';

// Trading Configuration
export const BUY_AMOUNT_SOL = parseFloat(process.env.BUY_AMOUNT_SOL || '0.01');
export const MAX_CONCURRENT_TRADES = parseInt(process.env.MAX_CONCURRENT_TRADES || '5');
export const STOP_LOSS_PERCENTAGE = parseFloat(process.env.STOP_LOSS_PERCENTAGE || '20');
export const TAKE_PROFIT_PERCENTAGE = parseFloat(process.env.TAKE_PROFIT_PERCENTAGE || '50');
export const SLIPPAGE_BPS = parseInt(process.env.SLIPPAGE_BPS || '500');
export const MIN_LIQUIDITY_SOL = parseFloat(process.env.MIN_LIQUIDITY_SOL || '10');

// Telegram Configuration
export const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
export const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || '';

// Token Metadata Service
export const SOLANA_VIBE_STATION_API_KEY = process.env.SOLANA_VIBE_STATION_API_KEY || '';

// AI Configuration
export const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';

// Web Server Configuration
export const WEB_PORT = parseInt(process.env.WEB_PORT || '3000');
export const WEB_HOST = process.env.WEB_HOST || 'localhost';

// PumpPortal WebSocket
export const PUMPPORTAL_WS_URL = 'wss://pumpportal.fun/api/data';

// Trading Constants
export const LAMPORTS_PER_SOL = 1_000_000_000;
export const TOKEN_DECIMALS = 6;

// Reconnection Settings
export const WS_RECONNECT_DELAY = 5000;
export const MAX_RECONNECT_ATTEMPTS = 10;

// Rate Limiting
export const RATE_LIMIT_WINDOW_MS = 60000;
export const RATE_LIMIT_MAX_REQUESTS = 100;