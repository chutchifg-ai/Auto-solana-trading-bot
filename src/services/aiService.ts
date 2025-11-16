import Anthropic from '@anthropic-ai/sdk';
import { ANTHROPIC_API_KEY } from '../constants';
import { AITradeCommand, AIResponse } from '../types';
import { logger } from '../utils/logger';

export class AIService {
  private client: Anthropic | null = null;
  private enabled: boolean;

  constructor() {
    this.enabled = !!ANTHROPIC_API_KEY;
    
    if (this.enabled) {
      this.client = new Anthropic({
        apiKey: ANTHROPIC_API_KEY,
      });
      logger.info('AI service initialized');
    } else {
      logger.warn('AI service disabled - missing API key');
    }
  }

  /**
   * Process natural language trading command
   */
  async processCommand(userMessage: string): Promise<AIResponse> {
    if (!this.enabled || !this.client) {
      return {
        success: false,
        message: 'AI service is not configured. Please set ANTHROPIC_API_KEY in your environment.',
      };
    }

    try {
      const systemPrompt = `You are a Solana trading bot assistant. Your job is to interpret user commands and convert them into structured trading actions.

Available actions:
- buy: Purchase a token (requires token address and optional amount in SOL)
- sell: Sell a token (requires token address)
- status: Get current bot status and active positions
- stop: Stop the trading bot
- start: Start the trading bot
- config: Update bot configuration (stop loss, take profit, etc.)

Respond ONLY with valid JSON in this format:
{
  "action": "buy|sell|status|stop|start|config",
  "token": "token_address_if_applicable",
  "amount": number_in_sol_if_applicable,
  "parameters": {
    "stopLossPercentage": number,
    "takeProfitPercentage": number,
    "maxConcurrentTrades": number
  }
}

Examples:
- "Buy 0.1 SOL of token ABC123..." → {"action": "buy", "token": "ABC123...", "amount": 0.1}
- "Sell all my XYZ tokens" → {"action": "sell", "token": "XYZ..."}
- "Show me my positions" → {"action": "status"}
- "Set stop loss to 15%" → {"action": "config", "parameters": {"stopLossPercentage": 15}}`;

      const message = await this.client.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: userMessage,
          },
        ],
        system: systemPrompt,
      });

      const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
      
      // Extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return {
          success: false,
          message: 'Could not understand the command. Please try rephrasing.',
        };
      }

      const command: AITradeCommand = JSON.parse(jsonMatch[0]);
      
      return {
        success: true,
        message: 'Command understood',
        data: command,
      };
    } catch (error) {
      logger.error('Failed to process AI command:', error);
      return {
        success: false,
        message: 'Failed to process command. Please try again.',
      };
    }
  }

  /**
   * Generate trading insights
   */
  async generateInsights(positions: any[], marketData: any): Promise<string> {
    if (!this.enabled || !this.client) {
      return 'AI insights not available';
    }

    try {
      const prompt = `Analyze these trading positions and provide brief insights:

Positions: ${JSON.stringify(positions, null, 2)}
Market Data: ${JSON.stringify(marketData, null, 2)}

Provide a brief analysis (2-3 sentences) about the current trading performance and any recommendations.`;

      const message = await this.client.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 500,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      return message.content[0].type === 'text' ? message.content[0].text : 'No insights available';
    } catch (error) {
      logger.error('Failed to generate insights:', error);
      return 'Failed to generate insights';
    }
  }
}