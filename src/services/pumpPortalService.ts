import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { config } from '../config';
import { Logger } from '../utils/logger';
import { PumpPortalTrade } from '../types';

export class PumpPortalService extends EventEmitter {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 5000;
  private isConnecting = false;

  async connect(): Promise<void> {
    if (this.isConnecting || this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    this.isConnecting = true;

    try {
      this.ws = new WebSocket(config.pumpPortalWsUrl);

      this.ws.on('open', () => {
        Logger.success('Connected to PumpPortal WebSocket');
        this.reconnectAttempts = 0;
        this.isConnecting = false;

        // Subscribe to new token events
        const payload = {
          method: 'subscribeNewToken',
        };
        this.ws?.send(JSON.stringify(payload));

        // Also subscribe to trades
        const tradesPayload = {
          method: 'subscribeAccountTrade',
          keys: ['all'], // Subscribe to all trades
        };
        this.ws?.send(JSON.stringify(tradesPayload));
      });

      this.ws.on('message', (data: WebSocket.Data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleMessage(message);
        } catch (error) {
          Logger.error('Failed to parse PumpPortal message', error);
        }
      });

      this.ws.on('error', (error) => {
        Logger.error('PumpPortal WebSocket error', error);
        this.isConnecting = false;
      });

      this.ws.on('close', () => {
        Logger.warning('PumpPortal WebSocket closed');
        this.isConnecting = false;
        this.attemptReconnect();
      });
    } catch (error) {
      Logger.error('Failed to connect to PumpPortal', error);
      this.isConnecting = false;
      this.attemptReconnect();
    }
  }

  private handleMessage(message: any): void {
    try {
      if (message.txType === 'create') {
        // New token created
        Logger.trend(`New token detected: ${message.mint} (${message.name})`);
        this.emit('newToken', {
          mint: message.mint,
          name: message.name,
          symbol: message.symbol,
          uri: message.uri,
          timestamp: Date.now(),
        });
      } else if (message.txType === 'buy' || message.txType === 'sell') {
        // Trade event
        const trade: PumpPortalTrade = {
          signature: message.signature,
          mint: message.mint,
          traderPublicKey: message.traderPublicKey,
          txType: message.txType,
          tokenAmount: message.tokenAmount,
          solAmount: message.solAmount,
          timestamp: message.timestamp,
          newTokenAmount: message.newTokenAmount,
          marketCapSol: message.marketCapSol,
          vTokensInBondingCurve: message.vTokensInBondingCurve,
          vSolInBondingCurve: message.vSolInBondingCurve,
        };

        this.emit('trade', trade);
      }
    } catch (error) {
      Logger.error('Error handling PumpPortal message', error);
    }
  }

  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      Logger.error('Max reconnection attempts reached for PumpPortal');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

    Logger.info(`Reconnecting to PumpPortal in ${delay / 1000}s (attempt ${this.reconnectAttempts})`);

    setTimeout(() => {
      this.connect();
    }, delay);
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
