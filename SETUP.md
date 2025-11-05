# Setup Guide - Telegram Solana Trading Bot

This guide will walk you through setting up your aggressive Solana meme coin trading bot.

## Prerequisites

1. **Node.js 18+** installed on your system
2. **A Solana wallet** (Phantom or any other) with some SOL
3. **A Telegram account** for bot notifications and control

## Step 1: Get Your Solana Private Key

### From Phantom Wallet:

1. Open Phantom wallet
2. Click the settings gear icon
3. Go to "Security & Privacy"
4. Click "Export Private Key"
5. Enter your password
6. Copy the private key (it's in base58 format, which is what we need)

**IMPORTANT**: Never share your private key with anyone!

## Step 2: Create a Telegram Bot

1. Open Telegram and search for `@BotFather`
2. Send `/newbot` command
3. Follow the prompts to name your bot
4. BotFather will give you a **bot token** - save this!
5. Example: `1234567890:ABCdefGHIjklMNOpqrsTUVwxyz`

## Step 3: Get Your Telegram Chat ID

1. Send a message to your new bot
2. Visit this URL in your browser (replace TOKEN with your bot token):
   ```
   https://api.telegram.org/botTOKEN/getUpdates
   ```
3. Look for `"chat":{"id":` in the response - that's your chat ID
4. Example: `123456789`

## Step 4: Install Dependencies

```bash
cd Auto-solana-trading-bot
npm install
```

## Step 5: Configure Environment

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` with your settings:
   ```env
   # Required - Your Solana wallet private key (base58 format from Phantom)
   PRIVATE_KEY=your_base58_private_key_here

   # Required - Your Telegram bot credentials
   TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
   TELEGRAM_CHAT_ID=123456789

   # Solana RPC (you can use the default or get a faster one from Helius/QuickNode)
   RPC_ENDPOINT=https://api.mainnet-beta.solana.com

   # Trading Settings - ADJUST BASED ON YOUR RISK TOLERANCE
   BUY_AMOUNT_SOL=0.01          # Amount to invest per trade (start small!)
   MAX_CONCURRENT_TRADES=5       # Max number of positions at once
   STOP_LOSS_PERCENTAGE=30       # Exit if down 30%
   TAKE_PROFIT_PERCENTAGE=100    # Exit if up 100%
   MAX_POSITION_SIZE_SOL=0.5     # Maximum SOL in a single position

   # Aggressive Mode (enables automatic trading on high-confidence signals)
   AGGRESSIVE_MODE=true
   QUICK_ENTRY_ENABLED=false     # Trade new tokens immediately (VERY risky!)
   ```

## Step 6: Build and Run

### Development Mode (with live reload):
```bash
npm run dev
```

### Production Mode:
```bash
npm run build
npm start
```

## Step 7: Test the Bot

Once running, send these commands to your Telegram bot:

- `/status` - Check bot status and balance
- `/trending` - View trending tokens
- `/positions` - View active positions
- `/balance` - Check SOL balance
- `/stop` - Stop the bot
- `/start` - Start the bot

## Understanding the Bot's Behavior

### Aggressive Mode (AGGRESSIVE_MODE=true)
- Automatically buys trending tokens with high confidence scores
- Uses trailing stop losses to protect profits
- Quick to enter and exit positions
- Aims to maximize SOL accumulation

### Manual Mode (AGGRESSIVE_MODE=false)
- Only sends alerts about trending tokens
- You manually approve buys using `/buy <address> <symbol>`
- Safer for learning and testing

## Risk Management Features

1. **Stop Loss**: Automatically sells if price drops X%
2. **Take Profit**: Automatically sells if price increases X%
3. **Trailing Stop**: In aggressive mode, moves stop loss up as price increases
4. **Position Limits**: Won't exceed max concurrent trades
5. **Slippage Protection**: Won't execute if price slippage too high

## Important Safety Tips

### Start Small
- Begin with `BUY_AMOUNT_SOL=0.01` (0.01 SOL per trade)
- Test with a small wallet balance first
- Gradually increase as you understand the bot

### Monitor Actively
- Keep Telegram notifications enabled
- Check `/status` regularly
- Review trades to understand performance

### Risk Warnings
- Meme coins are EXTREMELY volatile
- You can lose your entire investment
- This bot is aggressive by design
- Never invest more than you can afford to lose

### RPC Endpoints
The default Solana RPC is rate-limited. For better performance:
- **Helius**: https://www.helius.dev/ (free tier available)
- **QuickNode**: https://www.quicknode.com/
- **Alchemy**: https://www.alchemy.com/

## Troubleshooting

### "Configuration validation failed"
- Check that all required variables in `.env` are set
- Verify TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are correct

### "Invalid private key"
- Ensure your private key is in base58 format (from Phantom export)
- Check for extra spaces or newlines

### "Transaction failed"
- Ensure you have enough SOL in your wallet
- Check that you have SOL for transaction fees (keep at least 0.1 SOL as buffer)
- Try increasing slippage: `MAX_SLIPPAGE_BPS=2000`

### "No trending tokens found"
- The bot needs time to collect data
- Market might be slow
- Try adjusting trending source settings

### High price impact warnings
- Increase `MIN_LIQUIDITY_SOL` to avoid low-liquidity tokens
- Reduce `BUY_AMOUNT_SOL` for smaller positions

## Advanced Configuration

### Trending Sources
Enable/disable different trending sources:
```env
ENABLE_TELEGRAM_TRENDING=true    # Monitor Telegram groups (requires setup)
ENABLE_TWITTER_TRENDING=true     # Monitor Twitter (requires API keys)
ENABLE_DEXSCREENER=true          # DEX Screener trending (recommended)
ENABLE_BIRDEYE=true              # Birdeye trending
```

### Twitter API (Optional)
To monitor Twitter trending:
1. Get API keys from https://developer.twitter.com/
2. Add to `.env`:
   ```env
   TWITTER_API_KEY=your_key
   TWITTER_API_SECRET=your_secret
   TWITTER_ACCESS_TOKEN=your_token
   TWITTER_ACCESS_SECRET=your_secret
   ```

## Performance Optimization

### Use a Fast RPC
- Free option: https://api.mainnet-beta.solana.com
- Better: Helius, QuickNode, or Alchemy RPC endpoints
- Faster RPC = faster trades = better prices

### Run on a VPS
For 24/7 operation:
- Use DigitalOcean, AWS, or similar
- Keeps bot running even when your computer is off
- Lower latency to Solana network

## Monitoring Your Bot

### Key Metrics to Watch
- **Success Rate**: % of profitable trades
- **Total PnL**: Overall profit/loss in SOL
- **Active Positions**: Number of open trades
- **SOL Balance**: Remaining trading capital

### Daily Checklist
1. Check `/status` morning and evening
2. Review `/positions` for any positions in trouble
3. Monitor Telegram notifications
4. Adjust config based on market conditions

## Getting Help

If you encounter issues:
1. Check the logs in your terminal
2. Review this setup guide
3. Ensure all configuration is correct
4. Start with conservative settings

## Disclaimer

**This bot is for educational purposes. Cryptocurrency trading carries substantial risk. The aggressive trading strategy can lead to significant losses. Only use funds you can afford to lose entirely. Past performance does not guarantee future results.**

---

Good luck, and trade responsibly!
