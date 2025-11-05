import axios from 'axios';
import { VersionedTransaction, PublicKey } from '@solana/web3.js';
import { WalletService } from './walletService';
import { Logger } from '../utils/logger';
import { solToLamports, lamportsToSol } from '../utils/helpers';

const JUPITER_API_URL = 'https://quote-api.jup.ag/v6';
const SOL_MINT = 'So11111111111111111111111111111111111111112';

export interface JupiterQuote {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  priceImpactPct: number;
  routePlan: any[];
}

export class JupiterService {
  private walletService: WalletService;

  constructor(walletService: WalletService) {
    this.walletService = walletService;
  }

  async getQuote(
    inputMint: string,
    outputMint: string,
    amount: number,
    slippageBps: number = 1000
  ): Promise<JupiterQuote | null> {
    try {
      const response = await axios.get(`${JUPITER_API_URL}/quote`, {
        params: {
          inputMint,
          outputMint,
          amount: amount.toString(),
          slippageBps,
          onlyDirectRoutes: false,
          asLegacyTransaction: false,
        },
      });

      return response.data;
    } catch (error) {
      Logger.error('Failed to get Jupiter quote', error);
      return null;
    }
  }

  async executeSwap(quote: JupiterQuote): Promise<string | null> {
    try {
      const swapResponse = await axios.post(`${JUPITER_API_URL}/swap`, {
        quoteResponse: quote,
        userPublicKey: this.walletService.publicKey.toBase58(),
        wrapAndUnwrapSol: true,
        dynamicComputeUnitLimit: true,
        prioritizationFeeLamports: 'auto',
      });

      const swapTransactionBuf = Buffer.from(
        swapResponse.data.swapTransaction,
        'base64'
      );

      const transaction = VersionedTransaction.deserialize(swapTransactionBuf);

      // Sign the transaction
      transaction.sign([this.walletService.getKeypair()]);

      const signature = await this.walletService.sendTransaction(transaction);
      return signature;
    } catch (error) {
      Logger.error('Failed to execute swap', error);
      return null;
    }
  }

  async buyToken(
    tokenMint: string,
    solAmount: number,
    slippageBps: number = 1000
  ): Promise<{ signature: string; tokensReceived: number } | null> {
    try {
      Logger.trade(`Attempting to buy token ${tokenMint} with ${solAmount} SOL`);

      const lamports = solToLamports(solAmount);
      const quote = await this.getQuote(SOL_MINT, tokenMint, lamports, slippageBps);

      if (!quote) {
        Logger.error('Failed to get quote for buy');
        return null;
      }

      const priceImpact = quote.priceImpactPct;
      if (priceImpact > 10) {
        Logger.warning(`High price impact: ${priceImpact}%`);
      }

      const tokensReceived = parseFloat(quote.outAmount);
      Logger.info(`Expected tokens: ${tokensReceived}`);

      const signature = await this.executeSwap(quote);

      if (!signature) {
        Logger.error('Failed to execute buy swap');
        return null;
      }

      Logger.success(`Buy successful! TX: ${signature}`);
      return { signature, tokensReceived };
    } catch (error) {
      Logger.error('Failed to buy token', error);
      return null;
    }
  }

  async sellToken(
    tokenMint: string,
    tokenAmount: number,
    slippageBps: number = 1000
  ): Promise<{ signature: string; solReceived: number } | null> {
    try {
      Logger.trade(`Attempting to sell ${tokenAmount} of token ${tokenMint}`);

      const quote = await this.getQuote(
        tokenMint,
        SOL_MINT,
        Math.floor(tokenAmount),
        slippageBps
      );

      if (!quote) {
        Logger.error('Failed to get quote for sell');
        return null;
      }

      const solReceived = lamportsToSol(parseFloat(quote.outAmount));
      Logger.info(`Expected SOL: ${solReceived}`);

      const signature = await this.executeSwap(quote);

      if (!signature) {
        Logger.error('Failed to execute sell swap');
        return null;
      }

      Logger.success(`Sell successful! TX: ${signature}`);
      return { signature, solReceived };
    } catch (error) {
      Logger.error('Failed to sell token', error);
      return null;
    }
  }

  async getTokenPrice(tokenMint: string): Promise<number | null> {
    try {
      // Get price by getting a quote for 1 SOL worth
      const lamports = solToLamports(1);
      const quote = await this.getQuote(SOL_MINT, tokenMint, lamports, 1000);

      if (!quote) {
        return null;
      }

      const tokensPerSol = parseFloat(quote.outAmount);
      const solPerToken = 1 / tokensPerSol;

      return solPerToken;
    } catch (error) {
      Logger.error(`Failed to get price for ${tokenMint}`, error);
      return null;
    }
  }
}
