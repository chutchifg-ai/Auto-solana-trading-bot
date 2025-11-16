import { TradingBot } from './trading/tradingBot';
import { logger, LogLevel } from './utils/logger';

// Set log level
logger.setLevel(LogLevel.INFO);

async function main() {
  logger.info('Starting Solana Trading Bot...');
  
  const bot = new TradingBot();
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('Received SIGINT, shutting down...');
    await bot.stop();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    logger.info('Received SIGTERM, shutting down...');
    await bot.stop();
    process.exit(0);
  });
  
  // Start the bot
  try {
    await bot.start();
    
    // Keep the process running
    logger.info('Bot is running. Press Ctrl+C to stop.');
  } catch (error) {
    logger.error('Failed to start bot:', error);
    process.exit(1);
  }
}

// Run the bot
main().catch((error) => {
  logger.error('Fatal error:', error);
  process.exit(1);
});

export { TradingBot };