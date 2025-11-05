import axios from 'axios';
import { TrendingToken, TokenMetadata } from '../types';
import { Logger } from '../utils/logger';

const DEXSCREENER_API = 'https://api.dexscreener.com/latest/dex';

interface DexScreenerPair {
  chainId: string;
  dexId: string;
  url: string;
  pairAddress: string;
  baseToken: {
    address: string;
    name: string;
    symbol: string;
  };
  quoteToken: {
    address: string;
    name: string;
    symbol: string;
  };
  priceNative: string;
  priceUsd: string;
  txns: {
    m5: { buys: number; sells: number };
    h1: { buys: number; sells: number };
    h6: { buys: number; sells: number };
    h24: { buys: number; sells: number };
  };
  volume: {
    h24: number;
    h6: number;
    h1: number;
    m5: number;
  };
  priceChange: {
    m5: number;
    h1: number;
    h6: number;
    h24: number;
  };
  liquidity: {
    usd: number;
    base: number;
    quote: number;
  };
  fdv: number;
  marketCap: number;
}

export class DexScreenerService {
  async getTrendingTokens(): Promise<TrendingToken[]> {
    try {
      const response = await axios.get(`${DEXSCREENER_API}/tokens/solana`, {
        timeout: 10000,
      });

      // Get tokens with high volume and price changes
      const pairs: DexScreenerPair[] = response.data.pairs || [];

      const trendingTokens: TrendingToken[] = pairs
        .filter(pair => {
          return (
            pair.chainId === 'solana' &&
            pair.volume.h1 > 1000 && // Minimum volume
            pair.liquidity?.usd > 5000 && // Minimum liquidity
            Math.abs(pair.priceChange?.h1 || 0) > 5 // Minimum price change
          );
        })
        .map(pair => {
          // Calculate trend score based on multiple factors
          const volumeScore = Math.min((pair.volume.h1 / 10000) * 20, 40);
          const priceChangeScore = Math.min(Math.abs(pair.priceChange?.h1 || 0), 30);
          const txScore = Math.min(((pair.txns.h1?.buys || 0) / 10) * 20, 30);

          const score = volumeScore + priceChangeScore + txScore;

          return {
            address: pair.baseToken.address,
            symbol: pair.baseToken.symbol,
            name: pair.baseToken.name,
            score,
            sources: ['DexScreener'],
            mentionCount: pair.txns.h1?.buys || 0,
            marketCapUsd: pair.marketCap,
            liquidityUsd: pair.liquidity?.usd,
            priceUsd: parseFloat(pair.priceUsd),
            priceChange24h: pair.priceChange?.h24,
            timestamp: new Date(),
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 20); // Top 20

      Logger.trend(`Found ${trendingTokens.length} trending tokens on DexScreener`);
      return trendingTokens;
    } catch (error) {
      Logger.error('Failed to fetch trending tokens from DexScreener', error);
      return [];
    }
  }

  async getTokenInfo(tokenAddress: string): Promise<TokenMetadata | null> {
    try {
      const response = await axios.get(`${DEXSCREENER_API}/tokens/${tokenAddress}`, {
        timeout: 10000,
      });

      const pairs: DexScreenerPair[] = response.data.pairs || [];
      if (pairs.length === 0) {
        return null;
      }

      // Get the pair with most liquidity
      const mainPair = pairs.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];

      return {
        address: tokenAddress,
        symbol: mainPair.baseToken.symbol,
        name: mainPair.baseToken.name,
        decimals: 9, // Most Solana tokens use 9 decimals
        supply: 0, // Not available from DexScreener
        marketCapUsd: mainPair.marketCap,
        liquidityUsd: mainPair.liquidity?.usd,
        priceUsd: parseFloat(mainPair.priceUsd),
        priceChange24h: mainPair.priceChange?.h24,
        holderCount: 0, // Not available
      };
    } catch (error) {
      Logger.error(`Failed to get token info for ${tokenAddress}`, error);
      return null;
    }
  }
}
