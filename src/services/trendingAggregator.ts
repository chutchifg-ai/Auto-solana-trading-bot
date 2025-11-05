import { EventEmitter } from 'events';
import { TrendingToken } from '../types';
import { DexScreenerService } from './dexScreenerService';
import { PumpPortalService } from './pumpPortalService';
import { Logger } from '../utils/logger';
import { config, tradingConfig } from '../config';

export class TrendingAggregator extends EventEmitter {
  private dexScreener: DexScreenerService;
  private pumpPortal: PumpPortalService;
  private trendingTokens: Map<string, TrendingToken> = new Map();
  private updateInterval: NodeJS.Timeout | null = null;
  private newTokenTracking: Map<string, { mentions: number; firstSeen: Date }> = new Map();

  constructor() {
    super();
    this.dexScreener = new DexScreenerService();
    this.pumpPortal = new PumpPortalService();

    this.setupPumpPortalListeners();
  }

  private setupPumpPortalListeners(): void {
    this.pumpPortal.on('newToken', (token: any) => {
      Logger.trend(`New token from PumpPortal: ${token.symbol} (${token.mint})`);

      // Track new tokens
      if (!this.newTokenTracking.has(token.mint)) {
        this.newTokenTracking.set(token.mint, {
          mentions: 1,
          firstSeen: new Date(),
        });
      }

      // Emit event for quick entry if enabled
      if (tradingConfig.quickEntryEnabled && tradingConfig.aggressiveMode) {
        this.emit('quickEntry', {
          address: token.mint,
          symbol: token.symbol,
          name: token.name,
        });
      }
    });

    this.pumpPortal.on('trade', (trade: any) => {
      // Track trading activity for momentum
      if (trade.txType === 'buy' && this.newTokenTracking.has(trade.mint)) {
        const tracking = this.newTokenTracking.get(trade.mint)!;
        tracking.mentions++;
      }
    });
  }

  async start(): Promise<void> {
    Logger.info('Starting trending aggregator...');

    // Connect to PumpPortal
    await this.pumpPortal.connect();

    // Start periodic updates
    this.updateInterval = setInterval(async () => {
      await this.updateTrendingTokens();
    }, 60000); // Update every minute

    // Initial update
    await this.updateTrendingTokens();

    Logger.success('Trending aggregator started');
  }

  async stop(): Promise<void> {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }

    this.pumpPortal.disconnect();
    Logger.info('Trending aggregator stopped');
  }

  private async updateTrendingTokens(): Promise<void> {
    try {
      const sources: TrendingToken[] = [];

      // Get trending from DexScreener
      if (config.enableDexScreener) {
        const dexTokens = await this.dexScreener.getTrendingTokens();
        sources.push(...dexTokens);
      }

      // Merge and score tokens
      this.mergeTrendingTokens(sources);

      // Get top tokens
      const topTokens = this.getTopTrending(10);

      if (topTokens.length > 0) {
        Logger.trend(`Top trending token: ${topTokens[0].symbol} (score: ${topTokens[0].score.toFixed(2)})`);

        // Emit high-confidence tokens
        topTokens.forEach(token => {
          if (token.score > 50) {
            this.emit('highConfidenceTrend', token);
          }
        });
      }
    } catch (error) {
      Logger.error('Failed to update trending tokens', error);
    }
  }

  private mergeTrendingTokens(sources: TrendingToken[]): void {
    const tokenMap = new Map<string, TrendingToken>();

    // Merge tokens from different sources
    for (const token of sources) {
      const existing = tokenMap.get(token.address);

      if (existing) {
        // Token exists, merge data
        existing.score += token.score * 0.5; // Add bonus for multiple sources
        existing.sources = [...new Set([...existing.sources, ...token.sources])];
        existing.mentionCount += token.mentionCount;

        // Update market data with most recent
        if (token.marketCapUsd) existing.marketCapUsd = token.marketCapUsd;
        if (token.liquidityUsd) existing.liquidityUsd = token.liquidityUsd;
        if (token.priceUsd) existing.priceUsd = token.priceUsd;
        if (token.priceChange24h) existing.priceChange24h = token.priceChange24h;
        if (token.holderCount) existing.holderCount = token.holderCount;
      } else {
        tokenMap.set(token.address, { ...token });
      }
    }

    // Add boost for new tokens from PumpPortal
    for (const [mint, tracking] of this.newTokenTracking.entries()) {
      const timeSinceCreation = Date.now() - tracking.firstSeen.getTime();
      const isRecent = timeSinceCreation < 3600000; // 1 hour

      if (isRecent && tracking.mentions > 5) {
        const existing = tokenMap.get(mint);
        if (existing) {
          existing.score += tracking.mentions * 2; // Boost new tokens with activity
          if (!existing.sources.includes('PumpPortal')) {
            existing.sources.push('PumpPortal');
          }
        }
      }

      // Clean up old entries
      if (timeSinceCreation > 86400000) { // 24 hours
        this.newTokenTracking.delete(mint);
      }
    }

    this.trendingTokens = tokenMap;
  }

  getTopTrending(limit: number = 10): TrendingToken[] {
    return Array.from(this.trendingTokens.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  getTrendingToken(address: string): TrendingToken | undefined {
    return this.trendingTokens.get(address);
  }

  async shouldTrade(tokenAddress: string): Promise<{
    should: boolean;
    confidence: number;
    reason: string;
  }> {
    const trending = this.trendingTokens.get(tokenAddress);

    if (!trending) {
      return {
        should: false,
        confidence: 0,
        reason: 'Token not in trending list',
      };
    }

    // Check basic requirements
    if (trending.liquidityUsd && trending.liquidityUsd < tradingConfig.minLiquiditySol * 100) {
      return {
        should: false,
        confidence: 0,
        reason: 'Insufficient liquidity',
      };
    }

    if (trending.marketCapUsd && trending.marketCapUsd < config.minMarketCapUsd) {
      return {
        should: false,
        confidence: 0,
        reason: 'Market cap too low',
      };
    }

    // Calculate confidence based on score and sources
    const baseConfidence = Math.min(trending.score / 100, 1);
    const sourceMultiplier = 1 + (trending.sources.length - 1) * 0.2;
    const confidence = Math.min(baseConfidence * sourceMultiplier, 1);

    // In aggressive mode, lower threshold
    const threshold = tradingConfig.aggressiveMode ? 0.4 : 0.6;

    return {
      should: confidence >= threshold,
      confidence,
      reason: `Score: ${trending.score.toFixed(2)}, Sources: ${trending.sources.join(', ')}`,
    };
  }

  getAllTrending(): TrendingToken[] {
    return Array.from(this.trendingTokens.values());
  }
}
