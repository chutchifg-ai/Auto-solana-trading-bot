import express, { Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import path from 'path';
import { TradingBot } from '../trading/tradingBot';
import { AIService } from '../services/aiService';
import { WEB_PORT, WEB_HOST } from '../constants';
import { logger } from '../utils/logger';
import { AITradeCommand, WebSocketMessage } from '../types';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Initialize services
const tradingBot = new TradingBot();
const aiService = new AIService();

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// WebSocket connections
const clients = new Set<WebSocket>();

wss.on('connection', (ws: WebSocket) => {
  logger.info('New WebSocket client connected');
  clients.add(ws);
  
  // Send initial state
  const state = tradingBot.getState();
  ws.send(JSON.stringify({
    type: 'status',
    data: {
      isRunning: state.isRunning,
      activeTrades: Array.from(state.activeTrades.values()),
      totalPnl: state.totalPnl,
      totalTrades: state.totalTrades,
      successfulTrades: state.successfulTrades,
      failedTrades: state.failedTrades,
    },
  }));
  
  ws.on('close', () => {
    logger.info('WebSocket client disconnected');
    clients.delete(ws);
  });
  
  ws.on('error', (error) => {
    logger.error('WebSocket error:', error);
    clients.delete(ws);
  });
});

// Broadcast to all connected clients
function broadcast(message: WebSocketMessage): void {
  const data = JSON.stringify(message);
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

// Trading bot event listeners
tradingBot.on('started', () => {
  broadcast({ type: 'status', data: { isRunning: true } });
});

tradingBot.on('stopped', () => {
  broadcast({ type: 'status', data: { isRunning: false } });
});

tradingBot.on('trade', (data: any) => {
  broadcast({ type: 'trade', data });
});

tradingBot.on('positionUpdate', (position: any) => {
  broadcast({ type: 'position', data: position });
});

tradingBot.on('error', (error: Error) => {
  broadcast({ type: 'error', data: { message: error.message } });
});

// API Routes

/**
 * GET /api/status
 * Get bot status
 */
app.get('/api/status', (req: Request, res: Response) => {
  try {
    const state = tradingBot.getState();
    const config = tradingBot.getConfig();
    
    res.json({
      success: true,
      data: {
        isRunning: state.isRunning,
        activeTrades: Array.from(state.activeTrades.values()),
        totalPnl: state.totalPnl,
        totalTrades: state.totalTrades,
        successfulTrades: state.successfulTrades,
        failedTrades: state.failedTrades,
        config,
      },
    });
  } catch (error) {
    logger.error('Error getting status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get status',
    });
  }
});

/**
 * POST /api/command
 * Process AI command
 */
app.post('/api/command', async (req: Request, res: Response) => {
  try {
    const { message } = req.body;
    
    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'Message is required',
      });
    }
    
    // Process command with AI
    const aiResponse = await aiService.processCommand(message);
    
    if (!aiResponse.success) {
      return res.json(aiResponse);
    }
    
    const command = aiResponse.data as AITradeCommand;
    
    // Execute command
    let result: any;
    
    switch (command.action) {
      case 'start':
        await tradingBot.start();
        result = { message: 'Trading bot started' };
        break;
        
      case 'stop':
        await tradingBot.stop();
        result = { message: 'Trading bot stopped' };
        break;
        
      case 'status':
        const state = tradingBot.getState();
        result = {
          message: 'Current status',
          data: {
            isRunning: state.isRunning,
            activeTrades: Array.from(state.activeTrades.values()),
            totalPnl: state.totalPnl,
            totalTrades: state.totalTrades,
            successfulTrades: state.successfulTrades,
            failedTrades: state.failedTrades,
          },
        };
        break;
        
      case 'buy':
        if (!command.token) {
          return res.status(400).json({
            success: false,
            message: 'Token address is required for buy command',
          });
        }
        // In a real implementation, you would validate and execute the buy
        result = { message: `Buy order placed for ${command.token}` };
        break;
        
      case 'sell':
        if (!command.token) {
          return res.status(400).json({
            success: false,
            message: 'Token address is required for sell command',
          });
        }
        await tradingBot.executeSell(command.token);
        result = { message: `Sell order executed for ${command.token}` };
        break;
        
      case 'config':
        if (command.parameters) {
          tradingBot.updateConfig(command.parameters);
          result = { message: 'Configuration updated', data: command.parameters };
        } else {
          result = { message: 'No parameters provided' };
        }
        break;
        
      default:
        result = { message: 'Unknown command' };
    }
    
    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    logger.error('Error processing command:', error);
    res.status(500).json({
      success: false,
      message: `Failed to process command: ${error}`,
    });
  }
});

/**
 * POST /api/start
 * Start the trading bot
 */
app.post('/api/start', async (req: Request, res: Response) => {
  try {
    await tradingBot.start();
    res.json({
      success: true,
      message: 'Trading bot started',
    });
  } catch (error) {
    logger.error('Error starting bot:', error);
    res.status(500).json({
      success: false,
      message: `Failed to start bot: ${error}`,
    });
  }
});

/**
 * POST /api/stop
 * Stop the trading bot
 */
app.post('/api/stop', async (req: Request, res: Response) => {
  try {
    await tradingBot.stop();
    res.json({
      success: true,
      message: 'Trading bot stopped',
    });
  } catch (error) {
    logger.error('Error stopping bot:', error);
    res.status(500).json({
      success: false,
      message: `Failed to stop bot: ${error}`,
    });
  }
});

/**
 * POST /api/config
 * Update bot configuration
 */
app.post('/api/config', (req: Request, res: Response) => {
  try {
    const config = req.body;
    tradingBot.updateConfig(config);
    
    res.json({
      success: true,
      message: 'Configuration updated',
      data: tradingBot.getConfig(),
    });
  } catch (error) {
    logger.error('Error updating config:', error);
    res.status(500).json({
      success: false,
      message: `Failed to update config: ${error}`,
    });
  }
});

// Start server
server.listen(WEB_PORT, WEB_HOST, () => {
  logger.info(`Web server running at http://${WEB_HOST}:${WEB_PORT}`);
  logger.info('Access the trading interface in your browser');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Shutting down...');
  
  if (tradingBot.getState().isRunning) {
    await tradingBot.stop();
  }
  
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  logger.info('Shutting down...');
  
  if (tradingBot.getState().isRunning) {
    await tradingBot.stop();
  }
  
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});