import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  VersionedTransaction,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import { getAssociatedTokenAddress, getAccount } from '@solana/spl-token';
import bs58 from 'bs58';
import { config } from '../config';
import { Logger } from '../utils/logger';
import { lamportsToSol } from '../utils/helpers';

export class WalletService {
  private connection: Connection;
  private keypair: Keypair;
  public publicKey: PublicKey;

  constructor() {
    this.connection = new Connection(config.rpcEndpoint, {
      commitment: config.commitmentLevel as any,
      confirmTransactionInitialTimeout: 60000,
    });

    try {
      const privateKeyBytes = bs58.decode(config.privateKey);
      this.keypair = Keypair.fromSecretKey(privateKeyBytes);
      this.publicKey = this.keypair.publicKey;
      Logger.success(`Wallet initialized: ${this.publicKey.toBase58()}`);
    } catch (error) {
      Logger.error('Failed to initialize wallet', error);
      throw new Error('Invalid private key');
    }
  }

  async getSolBalance(): Promise<number> {
    try {
      const balance = await this.connection.getBalance(this.publicKey);
      return lamportsToSol(balance);
    } catch (error) {
      Logger.error('Failed to get SOL balance', error);
      throw error;
    }
  }

  async getTokenBalance(tokenMint: string): Promise<number> {
    try {
      const mintPubkey = new PublicKey(tokenMint);
      const tokenAccount = await getAssociatedTokenAddress(
        mintPubkey,
        this.publicKey
      );

      try {
        const account = await getAccount(this.connection, tokenAccount);
        return Number(account.amount);
      } catch {
        // Token account doesn't exist
        return 0;
      }
    } catch (error) {
      Logger.error(`Failed to get token balance for ${tokenMint}`, error);
      return 0;
    }
  }

  async sendTransaction(transaction: Transaction | VersionedTransaction): Promise<string> {
    try {
      if (transaction instanceof Transaction) {
        transaction.recentBlockhash = (
          await this.connection.getLatestBlockhash()
        ).blockhash;
        transaction.feePayer = this.publicKey;
        transaction.sign(this.keypair);
      } else {
        // VersionedTransaction is already signed by Jupiter
      }

      const signature = await this.connection.sendRawTransaction(
        transaction.serialize(),
        {
          skipPreflight: false,
          preflightCommitment: 'confirmed',
          maxRetries: 3,
        }
      );

      Logger.info(`Transaction sent: ${signature}`);

      // Wait for confirmation
      const confirmation = await this.connection.confirmTransaction(
        signature,
        'confirmed'
      );

      if (confirmation.value.err) {
        throw new Error(`Transaction failed: ${JSON.stringify(confirmation.value.err)}`);
      }

      Logger.success(`Transaction confirmed: ${signature}`);
      return signature;
    } catch (error) {
      Logger.error('Failed to send transaction', error);
      throw error;
    }
  }

  getConnection(): Connection {
    return this.connection;
  }

  getKeypair(): Keypair {
    return this.keypair;
  }

  async getTokenAccountsInfo(): Promise<any[]> {
    try {
      const tokenAccounts = await this.connection.getParsedTokenAccountsByOwner(
        this.publicKey,
        { programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA') }
      );

      return tokenAccounts.value.map(account => ({
        mint: account.account.data.parsed.info.mint,
        balance: account.account.data.parsed.info.tokenAmount.uiAmount,
        decimals: account.account.data.parsed.info.tokenAmount.decimals,
      }));
    } catch (error) {
      Logger.error('Failed to get token accounts', error);
      return [];
    }
  }
}
