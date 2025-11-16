import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { PUMPPORTAL_WS_URL, WS_RECONNECT_DELAY, MAX_RECONNECT_ATTEMPTS } from '../constants';
import { PumpPortalMessage, TradeEvent } from '../types';
import { logger } from '../utils/logger';
import { sleep } from '../utils/helpers';

export class PumpPortalService extends EventEmitter {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private isConnecting = false;
  private shouldReconnect = true;

  /**
   * Connect to PumpPortal WebSocket
   */
  async connect(): Promise<void> {
    if (this.isConnecting || this.ws?.readyState === WebSocket.OPEN) {
      logger.warn('Already connected or connecting to PumpPortal');
      return;
    }

    this.isConnecting = true;
    this.shouldReconnect = true;

    try {
      logger.info('Connecting to PumpPortal WebSocket...');
      this.ws = new WebSocket(PUMPPORTAL_WS_URL);

      this.ws.on('open', () => {
        logger.info('Connected to PumpPortal WebSocket');
        this.reconnectAttempts = 0;
        this.isConnecting = false;
        
        // Subscribe to new token events
        this.subscribeToTokenCreates();
      });

      this.ws.on('message', (data: WebSocket.Data) => {
        try {
          const message = JSON.parse(data.toString()) as PumpPortalMessage;
          this.handleMessage(message);
        } catch (error) {
          logger.error('Failed to parse WebSocket message:', error);
        }
      });

      this.ws.on('error', (error) => {
        logger.error('WebSocket error:', error);
        this.emit('error', error);
      });

      this.ws.on('close', () => {
        logger.warn('WebSocket connection closed');
        this.isConnecting = false;
        this.ws = null;
        
        if (this.shouldReconnect) {
          this.reconnect();
        }
      });
    } catch (error) {
      logger.error('Failed to connect to PumpPortal:', error);
      this.isConnecting = false;
      throw error;
    }
  }

  /**
   * Disconnect from WebSocket
   */
  disconnect(): void {
    this.shouldReconnect = false;
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    logger.info('Disconnected from PumpPortal');
  }

  /**
   * Check if WebSocket is connected
   */
  isWebSocketConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Subscribe to new token creation events
   */
  private subscribeToTokenCreates(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      logger.error('Cannot subscribe - WebSocket not connected');
      return;
    }

    const subscribeMessage = {
      method: 'subscribeNewToken',
    };

    this.ws.send(JSON.stringify(subscribeMessage));
    logger.info('Subscribed to new token events');
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(message: PumpPortalMessage): void {
    try {
      const tradeEvent: TradeEvent = {
        mint: message.mint,
        traderPublicKey: message.traderPublicKey,
        txType: message.txType,
        tokenAmount: message.tokenAmount,
        solAmount: message.solAmount,
        timestamp: message.timestamp,
        signature: message.signature,
      };

      logger.debug('Received trade event:', tradeEvent);
      this.emit('trade', tradeEvent);
    } catch (error) {
      logger.error('Failed to handle message:', error);
    }
  }

  /**
   * Reconnect with exponential backoff
   */
  private async reconnect(): Promise<void> {
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      logger.error('Max reconnection attempts reached');
      this.emit('error', new Error('Max reconnection attempts reached'));
      return;
    }

    this.reconnectAttempts++;
    const delay = WS_RECONNECT_DELAY * Math.pow(2, this.reconnectAttempts - 1);
    
    logger.info(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})...`);
    await sleep(delay);
    
    try {
      await this.connect();
    } catch (error) {
      logger.error('Reconnection failed:', error);
      this.reconnect();
    }
  }
}