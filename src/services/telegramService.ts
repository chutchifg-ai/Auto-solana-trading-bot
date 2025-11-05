import TelegramBot from 'node-telegram-bot-api';
import { config } from '../config';
import { Logger } from '../utils/logger';
import { BotState, TokenPosition } from '../types';
import { formatSol, formatPercentage, truncateAddress } from '../utils/helpers';

export class TelegramService {
  private bot: TelegramBot;
  private chatId: string;
  private commandHandlers: Map<string, (msg: TelegramBot.Message) => Promise<void>>;

  constructor() {
    this.bot = new TelegramBot(config.telegramBotToken, { polling: true });
    this.chatId = config.telegramChatId;
    this.commandHandlers = new Map();

    this.setupDefaultCommands();
    Logger.success('Telegram bot initialized');
  }

  private setupDefaultCommands(): void {
    this.bot.on('message', async (msg) => {
      if (msg.chat.id.toString() !== this.chatId) {
        await this.bot.sendMessage(msg.chat.id, 'Unauthorized access');
        return;
      }

      if (msg.text?.startsWith('/')) {
        const command = msg.text.split(' ')[0].substring(1);
        const handler = this.commandHandlers.get(command);

        if (handler) {
          try {
            await handler(msg);
          } catch (error) {
            Logger.error(`Error handling command ${command}`, error);
            await this.sendMessage(`Error executing command: ${error}`);
          }
        }
      }
    });
  }

  registerCommand(command: string, handler: (msg: TelegramBot.Message) => Promise<void>): void {
    this.commandHandlers.set(command, handler);
  }

  async sendMessage(message: string): Promise<void> {
    try {
      await this.bot.sendMessage(this.chatId, message, { parse_mode: 'HTML' });
    } catch (error) {
      Logger.error('Failed to send Telegram message', error);
    }
  }

  async sendTradeNotification(
    type: 'BUY' | 'SELL',
    tokenSymbol: string,
    tokenAddress: string,
    amount: number,
    price: number,
    txSignature: string
  ): Promise<void> {
    const emoji = type === 'BUY' ? '🟢' : '🔴';
    const message = `
${emoji} <b>${type} EXECUTED</b>

<b>Token:</b> ${tokenSymbol}
<b>Address:</b> <code>${truncateAddress(tokenAddress, 6)}</code>
<b>Amount:</b> ${formatSol(amount)}
<b>Price:</b> ${formatSol(price)}

<b>TX:</b> <code>${truncateAddress(txSignature, 8)}</code>

<a href="https://solscan.io/tx/${txSignature}">View on Solscan</a>
    `.trim();

    await this.sendMessage(message);
  }

  async sendTrendAlert(
    tokenSymbol: string,
    tokenAddress: string,
    score: number,
    sources: string[]
  ): Promise<void> {
    const message = `
📈 <b>TRENDING TOKEN DETECTED</b>

<b>Token:</b> ${tokenSymbol}
<b>Address:</b> <code>${truncateAddress(tokenAddress, 6)}</code>
<b>Trend Score:</b> ${score.toFixed(2)}
<b>Sources:</b> ${sources.join(', ')}

<a href="https://dexscreener.com/solana/${tokenAddress}">View on DEX Screener</a>
    `.trim();

    await this.sendMessage(message);
  }

  async sendPositionUpdate(position: TokenPosition): Promise<void> {
    const pnlEmoji = position.pnlPercentage >= 0 ? '📈' : '📉';
    const message = `
${pnlEmoji} <b>POSITION UPDATE</b>

<b>Token:</b> ${position.tokenSymbol}
<b>Entry:</b> ${formatSol(position.entryPrice)}
<b>Current:</b> ${formatSol(position.currentPrice)}

<b>PnL:</b> ${formatSol(position.pnlSol)} (${formatPercentage(position.pnlPercentage)})

<b>Stop Loss:</b> ${formatSol(position.stopLossPrice)}
<b>Take Profit:</b> ${formatSol(position.takeProfitPrice)}
    `.trim();

    await this.sendMessage(message);
  }

  async sendStatusReport(state: BotState): Promise<void> {
    const uptime = Date.now() - state.startTime.getTime();
    const hours = Math.floor(uptime / (1000 * 60 * 60));
    const minutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60));

    const successRate = state.totalTrades > 0
      ? ((state.successfulTrades / state.totalTrades) * 100).toFixed(2)
      : '0.00';

    let positionsText = '';
    if (state.activePositions.size > 0) {
      positionsText = '\n\n<b>Active Positions:</b>\n';
      state.activePositions.forEach((pos, addr) => {
        positionsText += `• ${pos.tokenSymbol}: ${formatPercentage(pos.pnlPercentage)}\n`;
      });
    }

    const message = `
🤖 <b>BOT STATUS</b>

<b>Status:</b> ${state.isRunning ? '🟢 Running' : '🔴 Stopped'}
<b>Uptime:</b> ${hours}h ${minutes}m

<b>SOL Balance:</b> ${formatSol(state.solBalance)}
<b>Total PnL:</b> ${formatSol(state.totalPnlSol)} (${formatPercentage((state.totalPnlSol / state.solBalance) * 100)})

<b>Trades:</b> ${state.totalTrades}
<b>Success Rate:</b> ${successRate}%
<b>Active Positions:</b> ${state.activePositions.size}
${positionsText}
    `.trim();

    await this.sendMessage(message);
  }

  async sendWarning(message: string): Promise<void> {
    await this.sendMessage(`⚠️ <b>WARNING</b>\n\n${message}`);
  }

  async sendError(message: string): Promise<void> {
    await this.sendMessage(`❌ <b>ERROR</b>\n\n${message}`);
  }

  async sendStartupMessage(): Promise<void> {
    const message = `
🚀 <b>TRADING BOT STARTED</b>

The aggressive Solana meme coin trading bot is now active!

Available commands:
/status - View bot status
/positions - View active positions
/balance - Check wallet balance
/stop - Stop the bot
/start - Start the bot
/config - View configuration

Good luck trading!
    `.trim();

    await this.sendMessage(message);
  }
}
