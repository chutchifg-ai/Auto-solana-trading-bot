import { LAMPORTS_PER_SOL } from '@solana/web3.js';

export const lamportsToSol = (lamports: number): number => {
  return lamports / LAMPORTS_PER_SOL;
};

export const solToLamports = (sol: number): number => {
  return Math.floor(sol * LAMPORTS_PER_SOL);
};

export const formatSol = (sol: number): string => {
  return `${sol.toFixed(4)} SOL`;
};

export const formatUsd = (usd: number): string => {
  return `$${usd.toFixed(2)}`;
};

export const formatPercentage = (percentage: number): string => {
  const sign = percentage >= 0 ? '+' : '';
  return `${sign}${percentage.toFixed(2)}%`;
};

export const sleep = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

export const truncateAddress = (address: string, chars: number = 4): string => {
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
};

export const calculatePnL = (entryPrice: number, currentPrice: number, amount: number): {
  pnlSol: number;
  pnlPercentage: number;
} => {
  const entryValue = entryPrice * amount;
  const currentValue = currentPrice * amount;
  const pnlSol = currentValue - entryValue;
  const pnlPercentage = ((currentPrice - entryPrice) / entryPrice) * 100;

  return { pnlSol, pnlPercentage };
};

export const isValidSolanaAddress = (address: string): boolean => {
  try {
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address);
  } catch {
    return false;
  }
};

export const retry = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<T> => {
  let lastError: any;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (i < maxRetries - 1) {
        await sleep(delay * Math.pow(2, i));
      }
    }
  }

  throw lastError;
};
