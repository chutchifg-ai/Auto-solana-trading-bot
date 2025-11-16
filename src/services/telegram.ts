import axios from 'axios';
import { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } from '../constants';
import { logger } from '../utils/logger';

export class TelegramService {
  private botToken: string;
  private chatId: string;
  private enabled: boolean;

  constructor() {
    this.botToken = TELEGRAM_BOT_TOKEN;
    this.chatId = TELEGRAM_CHAT_ID;
    this.enabled = !!(this.botToken && this.chatId);

    if (!this.enabled) {
      logger.warn('Telegram notifications disabled - missing bot token or chat ID');
    }
  }

  /**
   * Send a message to Telegram
   */
  async sendMessage(message: string): Promise<void> {
    if (!this.enabled) return;

    try {
      const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;
      await axios.post(url, {
        chat_id: this.chatId,
        text: message,
        parse_mode: 'HTML',
      });
    } catch (error) {
      logger.error('Failed to send Telegram message:', error);
    }
  }

  /**
   * Send trade notification
   */
  async notifyTrade(
    action: 'BUY' | 'SELL',
    token: string,
    amount: number,
    price: number,
    pnl?: number
  ): Promise<void> {
    const emoji = action === 'BUY' ? '🟢' : '🔴';
    const pnlText = pnl !== undefined ? `\nPnL: ${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}%` : '';
    
    const message = `${emoji} <b>${action}</b>\n` +
      `Token: <code>${token}</code>\n` +
      `Amount: ${amount.toFixed(4)} SOL\n` +
      `Price: ${price.toFixed(8)}${pnlText}`;

    await this.sendMessage(message);
  }

  /**
   * Send error notification
   */
  async notifyError(error: string): Promise<void> {
    const message = `❌ <b>Error</b>\n${error}`;
    await this.sendMessage(message);
  }

  /**
   * Send status update
   */
  async notifyStatus(status: string): Promise<void> {
    const message = `ℹ️ <b>Status</b>\n${status}`;
    await this.sendMessage(message);
  }

  /**
   * Send profit/loss summary
   */
  async notifyPnLSummary(
    totalPnl: number,
    totalTrades: number,
    successfulTrades: number
  ): Promise<void> {
    const successRate = totalTrades > 0 ? (successfulTrades / totalTrades) * 100 : 0;
    
    const message = `📊 <b>Trading Summary</b>\n` +
      `Total PnL: ${totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)} SOL\n` +
      `Total Trades: ${totalTrades}\n` +
      `Success Rate: ${successRate.toFixed(1)}%`;

    await this.sendMessage(message);
  }
}