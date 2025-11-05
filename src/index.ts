import { TradingBot } from './trading/tradingBot';
import { config, tradingConfig, validateConfig } from './config';
import { Logger } from './utils/logger';

async function main() {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   🚀 AGGRESSIVE SOLANA MEME COIN TRADING BOT 🚀              ║
║                                                               ║
║   Focus: Maximum SOL Acquisition                             ║
║   Strategy: Trending Meme Coins from Multiple Sources        ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
  `);

  // Validate configuration
  Logger.info('Validating configuration...');
  if (!validateConfig()) {
    Logger.error('Configuration validation failed. Please check your .env file.');
    process.exit(1);
  }

  Logger.success('Configuration validated successfully');

  // Display configuration
  Logger.info('Bot Configuration:');
  Logger.info(`  Aggressive Mode: ${tradingConfig.aggressiveMode ? 'ENABLED' : 'DISABLED'}`);
  Logger.info(`  Buy Amount: ${tradingConfig.buyAmountSol} SOL`);
  Logger.info(`  Max Concurrent Trades: ${tradingConfig.maxConcurrentTrades}`);
  Logger.info(`  Stop Loss: ${tradingConfig.stopLossPercentage}%`);
  Logger.info(`  Take Profit: ${tradingConfig.takeProfitPercentage}%`);
  Logger.info('');

  // Initialize bot
  Logger.info('Initializing trading bot...');
  const bot = new TradingBot();

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    Logger.info('Received SIGINT, shutting down gracefully...');
    await bot.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    Logger.info('Received SIGTERM, shutting down gracefully...');
    await bot.stop();
    process.exit(0);
  });

  process.on('unhandledRejection', (reason, promise) => {
    Logger.error('Unhandled Rejection at:', promise);
    Logger.error('Reason:', reason);
  });

  process.on('uncaughtException', (error) => {
    Logger.error('Uncaught Exception:', error);
  });

  // Start the bot
  try {
    await bot.start();
    Logger.success('Bot is now running! Use Telegram commands to control it.');
  } catch (error) {
    Logger.error('Failed to start bot', error);
    process.exit(1);
  }
}

main().catch((error) => {
  Logger.error('Fatal error in main:', error);
  process.exit(1);
});

export { TradingBot };
