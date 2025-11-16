import axios from 'axios';
import { SOLANA_VIBE_STATION_API_KEY } from '../constants';
import { TokenMetadata } from '../types';
import { logger } from '../utils/logger';

export class TokenService {
  private apiKey: string;
  private baseUrl = 'https://api.solanavibestation.com';

  constructor() {
    this.apiKey = SOLANA_VIBE_STATION_API_KEY;
  }

  /**
   * Get token metadata
   */
  async getTokenMetadata(mint: string): Promise<TokenMetadata | null> {
    try {
      if (!this.apiKey) {
        logger.debug('Token metadata service not configured');
        return { mint };
      }

      const response = await axios.get(`${this.baseUrl}/token/${mint}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });

      return {
        mint,
        name: response.data.name,
        symbol: response.data.symbol,
        uri: response.data.uri,
      };
    } catch (error) {
      logger.error(`Failed to fetch token metadata for ${mint}:`, error);
      return { mint };
    }
  }

  /**
   * Get token price
   */
  async getTokenPrice(mint: string): Promise<number | null> {
    try {
      if (!this.apiKey) {
        return null;
      }

      const response = await axios.get(`${this.baseUrl}/token/${mint}/price`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });

      return response.data.price;
    } catch (error) {
      logger.error(`Failed to fetch token price for ${mint}:`, error);
      return null;
    }
  }
}