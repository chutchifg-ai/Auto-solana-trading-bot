# Usage Guide

## 🚀 Quick Start

### 1. Installation

```bash
# Clone the repository
git clone https://github.com/chutchifg-ai/Auto-solana-trading-bot.git
cd Auto-solana-trading-bot

# Install dependencies
npm install

# Copy environment template
cp .env.example .env
```

### 2. Configuration

Edit `.env` file with your settings:

```env
# Required: Your Solana wallet private key (Base58 encoded)
PRIVATE_KEY=your_private_key_here

# Optional: Solana RPC endpoint (default: public RPC)
RPC_ENDPOINT=https://api.mainnet-beta.solana.com

# Trading Configuration
BUY_AMOUNT_SOL=0.01              # Amount to buy per trade
MAX_CONCURRENT_TRADES=5           # Maximum simultaneous positions
STOP_LOSS_PERCENTAGE=20           # Stop loss at -20%
TAKE_PROFIT_PERCENTAGE=50         # Take profit at +50%

# Optional: AI Features (for natural language commands)
ANTHROPIC_API_KEY=your_anthropic_key

# Optional: Telegram Notifications
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
```

### 3. Running the Bot

#### Option A: Web Interface (Recommended)

```bash
# Start the web server
npm run web

# Open your browser to http://localhost:3000
```

#### Option B: CLI Mode

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm run build
npm start
```

## 🌐 Web Interface

### Features

The web interface provides:

1. **AI Trading Assistant**: Natural language command interface
2. **Real-time Status**: Live updates on bot status and positions
3. **Position Monitoring**: Track all active trades and PnL
4. **Easy Controls**: Start/stop bot with one click

### Using the AI Assistant

The AI assistant understands natural language commands. Here are some examples:

#### Trading Commands

```
"Buy 0.1 SOL of token ABC123..."
"Sell all my XYZ tokens"
"Show me my current positions"
"What's my total profit?"
```

#### Configuration Commands

```
"Set stop loss to 15%"
"Set take profit to 40%"
"Change max trades to 3"
"Update buy amount to 0.05 SOL"
```

#### Status Commands

```
"Show bot status"
"What are my active positions?"
"How much have I made today?"
"Show trading statistics"
```

### Quick Actions

Use the suggestion buttons for common commands:
- 📊 Show positions
- 💰 Check PnL
- 🛡️ Set stop loss
- 🎯 Set take profit

## 🤖 CLI Commands

### Start the Bot

```bash
npm run dev
```

The bot will:
1. Connect to Solana RPC
2. Subscribe to PumpPortal for new tokens
3. Start monitoring for trading opportunities
4. Execute trades based on your configuration

### Stop the Bot

Press `Ctrl+C` to gracefully stop the bot. It will:
1. Close all WebSocket connections
2. Send final PnL summary (if Telegram configured)
3. Exit cleanly

## 📊 Trading Strategy

### Automated Trading Flow

1. **Token Detection**: Bot monitors PumpPortal for new token launches
2. **Analysis**: Checks liquidity and other criteria
3. **Entry**: Buys tokens based on configured amount
4. **Monitoring**: Continuously tracks price and PnL
5. **Exit**: Sells when stop-loss or take-profit is hit

### Risk Management

- **Stop Loss**: Automatically sell if loss exceeds threshold
- **Take Profit**: Automatically sell when profit target is reached
- **Position Limits**: Maximum concurrent positions to limit exposure
- **Slippage Protection**: Configurable slippage tolerance

## 🔔 Telegram Notifications

### Setup

1. Create a bot with [@BotFather](https://t.me/botfather)
2. Get your chat ID from [@userinfobot](https://t.me/userinfobot)
3. Add credentials to `.env`:

```env
TELEGRAM_BOT_TOKEN=123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11
TELEGRAM_CHAT_ID=123456789
```

### Notifications You'll Receive

- 🟢 Buy orders executed
- 🔴 Sell orders executed
- 🚀 Bot started/stopped
- ❌ Errors and warnings
- 📊 PnL summaries

## 🔧 Advanced Configuration

### Custom Trading Parameters

Edit `src/constants/index.ts` or use environment variables:

```typescript
// Trading amounts
BUY_AMOUNT_SOL=0.01

// Risk management
STOP_LOSS_PERCENTAGE=20
TAKE_PROFIT_PERCENTAGE=50

// Position management
MAX_CONCURRENT_TRADES=5

// Slippage tolerance (in basis points)
SLIPPAGE_BPS=500  // 5%
```

### Using Different RPC Endpoints

For better performance, use a premium RPC:

```env
# Helius
RPC_ENDPOINT=https://rpc.helius.xyz/?api-key=YOUR_KEY

# QuickNode
RPC_ENDPOINT=https://your-endpoint.solana-mainnet.quiknode.pro/YOUR_KEY/

# Alchemy
RPC_ENDPOINT=https://solana-mainnet.g.alchemy.com/v2/YOUR_KEY
```

## 🛡️ Security Best Practices

### Wallet Security

1. **Use a Dedicated Wallet**: Create a new wallet specifically for trading
2. **Limited Funds**: Only keep funds you're willing to risk
3. **Never Share Private Key**: Keep your private key secure and never commit it
4. **Use Hardware Wallet**: For large amounts, consider a hardware wallet

### Environment Security

1. **Secure .env File**: Never commit `.env` to version control
2. **Rotate Keys**: Regularly rotate API keys and private keys
3. **Monitor Activity**: Keep an eye on wallet transactions
4. **Use Strong Passwords**: Protect your environment and API keys

## 📈 Monitoring Performance

### Web Dashboard

The web interface shows:
- Total PnL
- Success rate
- Active positions
- Trade history

### Logs

Check logs for detailed information:

```bash
# Watch logs in real-time
npm run dev

# Logs show:
# - Connection status
# - Trade executions
# - Price updates
# - Errors and warnings
```

## 🐛 Troubleshooting

### Common Issues

#### "Insufficient wallet balance"

**Solution**: Add more SOL to your wallet. You need at least the `BUY_AMOUNT_SOL` plus gas fees.

#### "Failed to connect to PumpPortal"

**Solution**: Check your internet connection and firewall settings. The bot needs WebSocket access.

#### "AI service not configured"

**Solution**: Add `ANTHROPIC_API_KEY` to your `.env` file to enable AI features.

#### "Transaction failed"

**Solution**: 
- Check your slippage settings
- Ensure sufficient SOL for gas fees
- Verify RPC endpoint is working

### Getting Help

1. Check the logs for error messages
2. Review configuration in `.env`
3. Test with small amounts first
4. Open an issue on GitHub with details

## 🔄 Updates and Maintenance

### Updating the Bot

```bash
# Pull latest changes
git pull origin main

# Reinstall dependencies
npm install

# Rebuild
npm run build
```

### Database Backup

The bot stores state in memory. For production use, consider:
- Adding persistent storage
- Regular backups of configuration
- Logging trade history to file

## ⚠️ Important Disclaimers

1. **Educational Purpose**: This bot is for educational purposes
2. **No Guarantees**: Past performance doesn't guarantee future results
3. **Risk Warning**: Trading cryptocurrencies involves substantial risk
4. **Test First**: Always test with small amounts on devnet first
5. **Your Responsibility**: You are responsible for your trading decisions

## 📚 Additional Resources

- [Solana Documentation](https://docs.solana.com/)
- [PumpPortal API](https://pumpportal.fun/)
- [Anthropic Claude API](https://docs.anthropic.com/)
- [Telegram Bot API](https://core.telegram.org/bots/api)

## 🤝 Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details