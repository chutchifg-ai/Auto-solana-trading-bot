export class Logger {
  private static formatTimestamp(): string {
    return new Date().toISOString();
  }

  static info(message: string, ...args: any[]): void {
    console.log(`[${this.formatTimestamp()}] [INFO] ${message}`, ...args);
  }

  static success(message: string, ...args: any[]): void {
    console.log(`[${this.formatTimestamp()}] [SUCCESS] ✓ ${message}`, ...args);
  }

  static warning(message: string, ...args: any[]): void {
    console.warn(`[${this.formatTimestamp()}] [WARNING] ⚠ ${message}`, ...args);
  }

  static error(message: string, error?: any): void {
    console.error(`[${this.formatTimestamp()}] [ERROR] ✗ ${message}`);
    if (error) {
      console.error(error);
    }
  }

  static trade(message: string, ...args: any[]): void {
    console.log(`[${this.formatTimestamp()}] [TRADE] 💰 ${message}`, ...args);
  }

  static trend(message: string, ...args: any[]): void {
    console.log(`[${this.formatTimestamp()}] [TREND] 📈 ${message}`, ...args);
  }
}
