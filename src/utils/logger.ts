import AsyncStorage from "@react-native-async-storage/async-storage";

interface LogEntry {
  timestamp: string;
  level: "info" | "warn" | "error";
  message: string;
  data?: any;
}

const MAX_LOGS = 1000; // Keep last 1000 logs
const LOGS_KEY = "app_logs";

class Logger {
  private async saveLogs(logs: LogEntry[]) {
    try {
      await AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs));
    } catch (error) {
      // Fallback to console if storage fails
      console.error("Failed to save logs:", error);
    }
  }

  private async getLogs(): Promise<LogEntry[]> {
    try {
      const logsString = await AsyncStorage.getItem(LOGS_KEY);
      return logsString ? JSON.parse(logsString) : [];
    } catch {
      return [];
    }
  }

  private async addLog(level: LogEntry["level"], message: string, data?: any) {
    const logs = await this.getLogs();
    const newLog: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
    };

    logs.push(newLog);

    // Keep only last MAX_LOGS entries
    if (logs.length > MAX_LOGS) {
      logs.splice(0, logs.length - MAX_LOGS);
    }

    await this.saveLogs(logs);
  }

  info(message: string, data?: any) {
    console.log(message, data);
    this.addLog("info", message, data);
  }

  warn(message: string, data?: any) {
    console.warn(message, data);
    this.addLog("warn", message, data);
  }

  error(message: string, data?: any) {
    console.error(message, data);
    this.addLog("error", message, data);
  }

  async exportLogs(): Promise<LogEntry[]> {
    return this.getLogs();
  }

  async clearLogs() {
    await AsyncStorage.removeItem(LOGS_KEY);
  }
}

export const logger = new Logger();
