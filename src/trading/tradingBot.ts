import { Connection, Keypair, PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL } from '@solana/web3.js';
import bs58 from 'bs58';
import { EventEmitter } from 'events';
import {
  PRIVATE_KEY,
  RPC_ENDPOINT,
  BUY_AMOUNT_SOL,
  MAX_CONCURRENT_TRADES,
  STOP_LOSS_PERCENTAGE,
  TAKE_PROFIT_PERCENTAGE,
  SLIPPAGE_BPS,
} from '../constants';
import { BotConfig, BotState, TokenPosition, TradeEvent } from '../types';
import { PumpPortalService } from '../services/pumpportal';
import { TelegramService } from '../services/telegram';
import { TokenService } from '../services/tokenService';
import { logger } from '../utils/logger';
import { calculatePercentageChange, formatSol, formatPercentage, solToLamports } from '../utils/helpers';

export class TradingBot extends EventEmitter {
  private connection: Connection;
  private wallet: Keypair;
  private pumpPortal: PumpPortalService;
  private telegram: TelegramService;
  private tokenService: TokenService;
  
  private config: BotConfig;
  private state: BotState;
  
  private priceCheckInterval: NodeJS.Timeout | null = null;

  constructor(config?: Partial<BotConfig>) {
    super();
    
    // Initialize wallet
    if (!PRIVATE_KEY) {
      throw new Error('PRIVATE_KEY environment variable is required');
    }
    
    this.wallet = Keypair.fromSecretKey(bs58.decode(PRIVATE_KEY));
    this.connection = new Connection(RPC_ENDPOINT, 'confirmed');
    
    // Initialize services
    this.pumpPortal = new PumpPortalService();
    this.telegram = new TelegramService();
    this.tokenService = new TokenService();
    
    // Initialize configuration
    this.config = {
      buyAmountSol: config?.buyAmountSol ?? BUY_AMOUNT_SOL,
      maxConcurrentTrades: config?.maxConcurrentTrades ?? MAX_CONCURRENT_TRADES,
      stopLossPercentage: config?.stopLossPercentage ?? STOP_LOSS_PERCENTAGE,
      takeProfitPercentage: config?.takeProfitPercentage ?? TAKE_PROFIT_PERCENTAGE,
      slippageBps: config?.slippageBps ?? SLIPPAGE_BPS,
    };
    
    // Initialize state
    this.state = {
      isRunning: false,
      activeTrades: new Map(),
      totalPnl: 0,
      totalTrades: 0,
      successfulTrades: 0,
      failedTrades: 0,
    };
    
    logger.info(`Trading bot initialized with wallet: ${this.wallet.publicKey.toBase58()}`);
  }

  /**
   * Start the trading bot
   */
  async start(): Promise<void> {
    if (this.state.isRunning) {
      logger.warn('Trading bot is already running');
      return;
    }

    try {
      logger.info('Starting trading bot...');
      
      // Check wallet balance
      const balance = await this.connection.getBalance(this.wallet.publicKey);
      logger.info(`Wallet balance: ${formatSol(balance / LAMPORTS_PER_SOL)} SOL`);
      
      if (balance < solToLamports(this.config.buyAmountSol)) {
        throw new Error('Insufficient wallet balance');
      }
      
      // Connect to PumpPortal
      await this.pumpPortal.connect();
      
      // Set up event listeners
      this.pumpPortal.on('trade', (trade: TradeEvent) => this.handleTradeEvent(trade));
      this.pumpPortal.on('error', (error: Error) => this.handleError(error));
      
      // Start price monitoring
      this.startPriceMonitoring();
      
      this.state.isRunning = true;
      this.state.startTime = Date.now();
      
      await this.telegram.notifyStatus('🚀 Trading bot started');
      logger.info('Trading bot started successfully');
      
      this.emit('started');
    } catch (error) {
      logger.error('Failed to start trading bot:', error);
      await this.telegram.notifyError(`Failed to start: ${error}`);
      throw error;
    }
  }

  /**
   * Stop the trading bot
   */
  async stop(): Promise<void> {
    if (!this.state.isRunning) {
      logger.warn('Trading bot is not running');
      return;
    }

    logger.info('Stopping trading bot...');
    
    this.state.isRunning = false;
    
    // Stop price monitoring
    if (this.priceCheckInterval) {
      clearInterval(this.priceCheckInterval);
      this.priceCheckInterval = null;
    }
    
    // Disconnect from PumpPortal
    this.pumpPortal.disconnect();
    
    await this.telegram.notifyStatus('🛑 Trading bot stopped');
    await this.telegram.notifyPnLSummary(
      this.state.totalPnl,
      this.state.totalTrades,
      this.state.successfulTrades
    );
    
    logger.info('Trading bot stopped');
    this.emit('stopped');
  }

  /**
   * Get current bot state
   */
  getState(): BotState {
    return {
      ...this.state,
      activeTrades: new Map(this.state.activeTrades),
    };
  }

  /**
   * Get current configuration
   */
  getConfig(): BotConfig {
    return { ...this.config };
  }

  /**
   * Update bot configuration
   */
  updateConfig(config: Partial<BotConfig>): void {
    this.config = { ...this.config, ...config };
    logger.info('Configuration updated:', this.config);
    this.emit('configUpdated', this.config);
  }

  /**
   * Handle trade events from PumpPortal
   */
  private async handleTradeEvent(trade: TradeEvent): Promise<void> {
    try {
      // Only process buy events for new tokens
      if (trade.txType !== 'buy') return;
      
      // Check if we can take on more trades
      if (this.state.activeTrades.size >= this.config.maxConcurrentTrades) {
        logger.debug('Max concurrent trades reached, skipping');
        return;
      }
      
      // Check if we already have a position in this token
      if (this.state.activeTrades.has(trade.mint)) {
        logger.debug(`Already have position in ${trade.mint}`);
        return;
      }
      
      logger.info(`New token detected: ${trade.mint}`);
      
      // Execute buy order
      await this.executeBuy(trade.mint);
    } catch (error) {
      logger.error('Error handling trade event:', error);
    }
  }

  /**
   * Execute buy order
   */
  private async executeBuy(mint: string): Promise<void> {
    try {
      logger.info(`Executing buy order for ${mint}`);
      
      // Get token metadata
      const metadata = await this.tokenService.getTokenMetadata(mint);
      
      // In a real implementation, you would:
      // 1. Create a swap transaction using Jupiter or Raydium
      // 2. Sign and send the transaction
      // 3. Wait for confirmation
      
      // For now, we'll simulate the trade
      const buyPrice = Math.random() * 0.0001; // Simulated price
      const tokenAmount = this.config.buyAmountSol / buyPrice;
      
      const position: TokenPosition = {
        mint,
        amount: tokenAmount,
        buyPrice,
        currentPrice: buyPrice,
        pnl: 0,
        pnlPercentage: 0,
        timestamp: Date.now(),
      };
      
      this.state.activeTrades.set(mint, position);
      this.state.totalTrades++;
      
      await this.telegram.notifyTrade('BUY', mint, this.config.buyAmountSol, buyPrice);
      logger.info(`Buy order executed for ${mint} at ${buyPrice}`);
      
      this.emit('trade', { type: 'buy', position });
    } catch (error) {
      logger.error(`Failed to execute buy for ${mint}:`, error);
      this.state.failedTrades++;
      await this.telegram.notifyError(`Buy failed for ${mint}: ${error}`);
    }
  }

  /**
   * Execute sell order
   */
  async executeSell(mint: string): Promise<void> {
    try {
      const position = this.state.activeTrades.get(mint);
      if (!position) {
        throw new Error(`No position found for ${mint}`);
      }
      
      logger.info(`Executing sell order for ${mint}`);
      
      // In a real implementation, you would:
      // 1. Create a swap transaction to sell tokens
      // 2. Sign and send the transaction
      // 3. Wait for confirmation
      
      // Calculate final PnL
      const pnl = (position.currentPrice - position.buyPrice) * position.amount;
      const pnlPercentage = calculatePercentageChange(position.buyPrice, position.currentPrice);
      
      this.state.activeTrades.delete(mint);
      this.state.totalPnl += pnl;
      
      if (pnl > 0) {
        this.state.successfulTrades++;
      }
      
      await this.telegram.notifyTrade('SELL', mint, pnl, position.currentPrice, pnlPercentage);
      logger.info(`Sell order executed for ${mint} - PnL: ${formatPercentage(pnlPercentage)}`);
      
      this.emit('trade', { type: 'sell', position, pnl, pnlPercentage });
    } catch (error) {
      logger.error(`Failed to execute sell for ${mint}:`, error);
      this.state.failedTrades++;
      await this.telegram.notifyError(`Sell failed for ${mint}: ${error}`);
    }
  }

  /**
   * Start monitoring prices for active positions
   */
  private startPriceMonitoring(): void {
    this.priceCheckInterval = setInterval(async () => {
      for (const [mint, position] of this.state.activeTrades) {
        await this.checkPosition(mint, position);
      }
    }, 10000); // Check every 10 seconds
  }

  /**
   * Check position for stop loss or take profit
   */
  private async checkPosition(mint: string, position: TokenPosition): Promise<void> {
    try {
      // In a real implementation, fetch current price from DEX
      // For now, simulate price movement
      const priceChange = (Math.random() - 0.5) * 0.1; // Random ±5% change
      position.currentPrice = position.buyPrice * (1 + priceChange);
      
      position.pnlPercentage = calculatePercentageChange(position.buyPrice, position.currentPrice);
      position.pnl = (position.currentPrice - position.buyPrice) * position.amount;
      
      // Check stop loss
      if (position.pnlPercentage <= -this.config.stopLossPercentage) {
        logger.warn(`Stop loss triggered for ${mint} at ${formatPercentage(position.pnlPercentage)}`);
        await this.executeSell(mint);
        return;
      }
      
      // Check take profit
      if (position.pnlPercentage >= this.config.takeProfitPercentage) {
        logger.info(`Take profit triggered for ${mint} at ${formatPercentage(position.pnlPercentage)}`);
        await this.executeSell(mint);
        return;
      }
      
      this.emit('positionUpdate', position);
    } catch (error) {
      logger.error(`Error checking position for ${mint}:`, error);
    }
  }

  /**
   * Handle errors
   */
  private handleError(error: Error): void {
    logger.error('Trading bot error:', error);
    this.emit('error', error);
  }
}