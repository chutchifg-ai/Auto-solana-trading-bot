import { EventEmitter } from 'events';
import { BotState, TokenPosition, TrendingToken } from '../types';
import { WalletService } from '../services/walletService';
import { JupiterService } from '../services/jupiterService';
import { TelegramService } from '../services/telegramService';
import { TrendingAggregator } from '../services/trendingAggregator';
import { tradingConfig } from '../config';
import { Logger } from '../utils/logger';
import { formatSol, formatPercentage } from '../utils/helpers';

export class TradingBot extends EventEmitter {
  private state: BotState;
  private walletService: WalletService;
  private jupiterService: JupiterService;
  private telegramService: TelegramService;
  private trendingAggregator: TrendingAggregator;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private pendingTrades: Set<string> = new Set();

  constructor() {
    super();

    // Initialize services
    this.walletService = new WalletService();
    this.jupiterService = new JupiterService(this.walletService);
    this.telegramService = new TelegramService();
    this.trendingAggregator = new TrendingAggregator();

    // Initialize state
    this.state = {
      isRunning: false,
      activePositions: new Map(),
      totalPnlSol: 0,
      totalTrades: 0,
      successfulTrades: 0,
      failedTrades: 0,
      startTime: new Date(),
      lastUpdateTime: new Date(),
      solBalance: 0,
    };

    this.setupEventHandlers();
    this.setupTelegramCommands();
  }

  private setupEventHandlers(): void {
    // High confidence trending tokens
    this.trendingAggregator.on('highConfidenceTrend', async (token: TrendingToken) => {
      Logger.trend(`High confidence trend detected: ${token.symbol}`);
      await this.telegramService.sendTrendAlert(
        token.symbol,
        token.address,
        token.score,
        token.sources
      );

      // Auto-buy if aggressive mode and not at max positions
      if (
        tradingConfig.aggressiveMode &&
        this.state.activePositions.size < tradingConfig.maxConcurrentTrades &&
        !this.state.activePositions.has(token.address) &&
        !this.pendingTrades.has(token.address)
      ) {
        await this.executeBuy(token.address, token.symbol);
      }
    });

    // Quick entry for new tokens
    this.trendingAggregator.on('quickEntry', async (token: any) => {
      if (
        tradingConfig.quickEntryEnabled &&
        tradingConfig.aggressiveMode &&
        this.state.activePositions.size < tradingConfig.maxConcurrentTrades
      ) {
        Logger.trend(`Quick entry opportunity: ${token.symbol}`);
        // Optional: Add additional filters here before buying
        // For now, we'll wait for it to show up in trending with confirmation
      }
    });
  }

  private setupTelegramCommands(): void {
    this.telegramService.registerCommand('start', async () => {
      await this.start();
      await this.telegramService.sendMessage('Bot started successfully!');
    });

    this.telegramService.registerCommand('stop', async () => {
      await this.stop();
      await this.telegramService.sendMessage('Bot stopped successfully!');
    });

    this.telegramService.registerCommand('status', async () => {
      await this.updateSolBalance();
      await this.telegramService.sendStatusReport(this.state);
    });

    this.telegramService.registerCommand('positions', async () => {
      if (this.state.activePositions.size === 0) {
        await this.telegramService.sendMessage('No active positions');
        return;
      }

      for (const position of this.state.activePositions.values()) {
        await this.telegramService.sendPositionUpdate(position);
      }
    });

    this.telegramService.registerCommand('balance', async () => {
      const balance = await this.walletService.getSolBalance();
      await this.telegramService.sendMessage(`SOL Balance: ${formatSol(balance)}`);
    });

    this.telegramService.registerCommand('trending', async () => {
      const trending = this.trendingAggregator.getTopTrending(5);
      if (trending.length === 0) {
        await this.telegramService.sendMessage('No trending tokens found');
        return;
      }

      let message = '<b>Top Trending Tokens:</b>\n\n';
      trending.forEach((token, idx) => {
        message += `${idx + 1}. <b>${token.symbol}</b>\n`;
        message += `   Score: ${token.score.toFixed(2)}\n`;
        message += `   Sources: ${token.sources.join(', ')}\n\n`;
      });

      await this.telegramService.sendMessage(message);
    });

    this.telegramService.registerCommand('sell', async (msg) => {
      const args = msg.text?.split(' ');
      if (!args || args.length < 2) {
        await this.telegramService.sendMessage('Usage: /sell <token_address>');
        return;
      }

      const tokenAddress = args[1];
      await this.executeSell(tokenAddress, 'Manual sell command');
    });

    this.telegramService.registerCommand('buy', async (msg) => {
      const args = msg.text?.split(' ');
      if (!args || args.length < 3) {
        await this.telegramService.sendMessage('Usage: /buy <token_address> <symbol>');
        return;
      }

      const tokenAddress = args[1];
      const symbol = args[2];
      await this.executeBuy(tokenAddress, symbol);
    });
  }

  async start(): Promise<void> {
    if (this.state.isRunning) {
      Logger.warning('Bot is already running');
      return;
    }

    Logger.info('Starting trading bot...');

    // Update balance
    await this.updateSolBalance();

    // Start trending aggregator
    await this.trendingAggregator.start();

    // Start monitoring positions
    this.startPositionMonitoring();

    this.state.isRunning = true;
    this.state.startTime = new Date();

    await this.telegramService.sendStartupMessage();
    Logger.success('Trading bot started successfully!');
  }

  async stop(): Promise<void> {
    if (!this.state.isRunning) {
      Logger.warning('Bot is not running');
      return;
    }

    Logger.info('Stopping trading bot...');

    this.state.isRunning = false;

    // Stop monitoring
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    // Stop trending aggregator
    await this.trendingAggregator.stop();

    Logger.success('Trading bot stopped');
  }

  private startPositionMonitoring(): void {
    // Monitor positions every 10 seconds
    this.monitoringInterval = setInterval(async () => {
      await this.monitorPositions();
    }, 10000);
  }

  private async monitorPositions(): Promise<void> {
    if (this.state.activePositions.size === 0) {
      return;
    }

    for (const [tokenAddress, position] of this.state.activePositions.entries()) {
      try {
        // Get current price
        const currentPrice = await this.jupiterService.getTokenPrice(tokenAddress);

        if (!currentPrice) {
          continue;
        }

        // Update position
        position.currentPrice = currentPrice;
        position.currentValueSol = position.amountTokens * currentPrice;
        position.pnlSol = position.currentValueSol - position.investedSol;
        position.pnlPercentage = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;

        // Check stop loss
        if (currentPrice <= position.stopLossPrice) {
          Logger.warning(`Stop loss triggered for ${position.tokenSymbol}`);
          await this.executeSell(tokenAddress, `Stop loss at ${formatPercentage(position.pnlPercentage)}`);
          continue;
        }

        // Check take profit
        if (currentPrice >= position.takeProfitPrice) {
          Logger.success(`Take profit triggered for ${position.tokenSymbol}`);
          await this.executeSell(tokenAddress, `Take profit at ${formatPercentage(position.pnlPercentage)}`);
          continue;
        }

        // Update trailing stop in aggressive mode
        if (tradingConfig.aggressiveMode && position.pnlPercentage > 20) {
          const newStopLoss = currentPrice * 0.85; // Trail at 15% below current
          if (newStopLoss > position.stopLossPrice) {
            position.stopLossPrice = newStopLoss;
            Logger.info(`Updated trailing stop for ${position.tokenSymbol} to ${formatSol(newStopLoss)}`);
          }
        }

        this.state.lastUpdateTime = new Date();
      } catch (error) {
        Logger.error(`Error monitoring position ${position.tokenSymbol}`, error);
      }
    }
  }

  private async executeBuy(tokenAddress: string, tokenSymbol: string): Promise<void> {
    if (this.pendingTrades.has(tokenAddress)) {
      Logger.warning(`Trade already pending for ${tokenAddress}`);
      return;
    }

    if (this.state.activePositions.has(tokenAddress)) {
      Logger.warning(`Already have position in ${tokenSymbol}`);
      return;
    }

    if (this.state.activePositions.size >= tradingConfig.maxConcurrentTrades) {
      Logger.warning('Maximum concurrent trades reached');
      return;
    }

    this.pendingTrades.add(tokenAddress);

    try {
      Logger.trade(`Executing buy for ${tokenSymbol}`);

      const buyAmount = tradingConfig.buyAmountSol;

      // Execute buy
      const result = await this.jupiterService.buyToken(
        tokenAddress,
        buyAmount,
        tradingConfig.maxSlippageBps
      );

      if (!result) {
        throw new Error('Buy failed');
      }

      const entryPrice = buyAmount / result.tokensReceived;

      // Create position
      const position: TokenPosition = {
        tokenAddress,
        tokenSymbol,
        tokenName: tokenSymbol,
        entryPrice,
        currentPrice: entryPrice,
        amountTokens: result.tokensReceived,
        investedSol: buyAmount,
        currentValueSol: buyAmount,
        pnlSol: 0,
        pnlPercentage: 0,
        entryTime: new Date(),
        stopLossPrice: entryPrice * (1 - tradingConfig.stopLossPercentage / 100),
        takeProfitPrice: entryPrice * (1 + tradingConfig.takeProfitPercentage / 100),
      };

      this.state.activePositions.set(tokenAddress, position);
      this.state.totalTrades++;
      this.state.successfulTrades++;

      await this.telegramService.sendTradeNotification(
        'BUY',
        tokenSymbol,
        tokenAddress,
        buyAmount,
        entryPrice,
        result.signature
      );

      Logger.success(`Buy successful: ${tokenSymbol} at ${formatSol(entryPrice)}`);
    } catch (error) {
      Logger.error(`Buy failed for ${tokenSymbol}`, error);
      this.state.failedTrades++;
      await this.telegramService.sendError(`Failed to buy ${tokenSymbol}: ${error}`);
    } finally {
      this.pendingTrades.delete(tokenAddress);
    }
  }

  private async executeSell(tokenAddress: string, reason: string): Promise<void> {
    const position = this.state.activePositions.get(tokenAddress);

    if (!position) {
      Logger.warning(`No position found for ${tokenAddress}`);
      return;
    }

    if (this.pendingTrades.has(tokenAddress)) {
      Logger.warning(`Trade already pending for ${tokenAddress}`);
      return;
    }

    this.pendingTrades.add(tokenAddress);

    try {
      Logger.trade(`Executing sell for ${position.tokenSymbol}: ${reason}`);

      // Get current token balance
      const tokenBalance = await this.walletService.getTokenBalance(tokenAddress);

      if (tokenBalance === 0) {
        Logger.warning(`No tokens to sell for ${position.tokenSymbol}`);
        this.state.activePositions.delete(tokenAddress);
        return;
      }

      // Execute sell
      const result = await this.jupiterService.sellToken(
        tokenAddress,
        tokenBalance,
        tradingConfig.maxSlippageBps
      );

      if (!result) {
        throw new Error('Sell failed');
      }

      // Update stats
      this.state.totalPnlSol += position.pnlSol;
      this.state.activePositions.delete(tokenAddress);

      await this.telegramService.sendTradeNotification(
        'SELL',
        position.tokenSymbol,
        tokenAddress,
        result.solReceived,
        position.currentPrice,
        result.signature
      );

      Logger.success(
        `Sell successful: ${position.tokenSymbol} - PnL: ${formatSol(position.pnlSol)} (${formatPercentage(position.pnlPercentage)})`
      );
    } catch (error) {
      Logger.error(`Sell failed for ${position.tokenSymbol}`, error);
      await this.telegramService.sendError(`Failed to sell ${position.tokenSymbol}: ${error}`);
    } finally {
      this.pendingTrades.delete(tokenAddress);
    }
  }

  private async updateSolBalance(): Promise<void> {
    try {
      this.state.solBalance = await this.walletService.getSolBalance();
      Logger.info(`SOL Balance: ${formatSol(this.state.solBalance)}`);
    } catch (error) {
      Logger.error('Failed to update SOL balance', error);
    }
  }

  getState(): BotState {
    return { ...this.state };
  }
}
