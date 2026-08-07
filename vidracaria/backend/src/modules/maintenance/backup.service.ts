import path from 'path';
import fs from 'fs';
import { env } from '../../config/env';
import { exec } from 'child_process';
import util from 'util';
import { logger } from '../../shared/logger';

const execPromise = util.promisify(exec);

export interface BackupStatus {
  lastBackupTime: string | null;
  status: 'SUCCESS' | 'ERROR' | 'IDLE' | 'RUNNING';
  fileName: string | null;
  fileSizeBytes: number | null;
  durationMs: number | null;
  hoursSinceLastBackup: number | null;
  isOutdated: boolean;
  alert: string | null;
  logs: string[];
}

export class BackupService {
  private static getBackupDir(): string {
    return env.BACKUP_DIR
      ? path.resolve(env.BACKUP_DIR)
      : path.resolve(process.cwd(), 'backups');
  }

  private static getStatusFilePath(): string {
    return path.join(this.getBackupDir(), 'status.json');
  }

  private static getLogFilePath(): string {
    return path.join(this.getBackupDir(), 'backup.log');
  }

  /**
   * Garante a existência da estrutura de diretórios para backup
   */
  public static ensureDirectories(): void {
    const backupDir = this.getBackupDir();
    const dbDir = path.join(backupDir, 'db');
    const storageDir = path.join(backupDir, 'storage');

    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
    if (!fs.existsSync(storageDir)) fs.mkdirSync(storageDir, { recursive: true });
  }

  /**
   * Executa o backup completo (Banco + Storage + Limpeza 30d)
   */
  public static async runBackup(): Promise<BackupStatus> {
    this.ensureDirectories();
    const startTime = Date.now();
    const backupDir = this.getBackupDir();
    const dbDir = path.join(backupDir, 'db');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `backup-${timestamp}.sql.gz`;
    const filePath = path.join(dbDir, fileName);
    const logPath = this.getLogFilePath();

    logger.info(`[BackupService] Iniciando backup automático em ${filePath}`);
    this.appendLog(`[${new Date().toISOString()}] INFO: Iniciando backup automático...`);

    // Atualiza status para RUNNING
    this.saveStatus({
      lastBackupTime: this.readStatus()?.lastBackupTime || null,
      status: 'RUNNING',
      fileName: null,
      fileSizeBytes: null,
      durationMs: null,
      hoursSinceLastBackup: null,
      isOutdated: false,
      alert: null,
      logs: [],
    });

    try {
      const scriptPath = path.resolve(process.cwd(), 'scripts', 'backup.sh');
      const isLinuxOrMac = process.platform !== 'win32';

      if (isLinuxOrMac && fs.existsSync(scriptPath)) {
        logger.info('[BackupService] Executando script backup.sh via bash...');
        const execEnv = { ...process.env, BACKUP_DIR: backupDir };
        const { stdout, stderr } = await execPromise(`bash "${scriptPath}"`, { env });
        if (stdout) this.appendLog(stdout);
        if (stderr) logger.warn(`[BackupService] stderr do script: ${stderr}`);
      } else {
        // Fallback direto via Node / pg_dump para compatibilidade cross-platform (Windows / sem bash)
        logger.info('[BackupService] Executando backup via pg_dump direto...');
        const dbUrl = env.DATABASE_URL || 'postgresql://vidracaria:vidracaria123@localhost:5432/vidracaria';
        
        // pg_dump command
        const dumpCmd = `pg_dump "${dbUrl}" | gzip > "${filePath}"`;
        await execPromise(dumpCmd);
        this.appendLog(`[${new Date().toISOString()}] SUCCESS: pg_dump gerado em ${filePath}`);

        // Purge files older than 30 days
        const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        if (fs.existsSync(dbDir)) {
          const files = fs.readdirSync(dbDir);
          for (const file of files) {
            const fullPath = path.join(dbDir, file);
            const stats = fs.statSync(fullPath);
            if (stats.mtimeMs < thirtyDaysAgo) {
              fs.unlinkSync(fullPath);
              this.appendLog(`[${new Date().toISOString()}] INFO: Removido backup antigo (>30d): ${file}`);
            }
          }
        }
      }

      const endTime = Date.now();
      const durationMs = endTime - startTime;
      let fileSize = 0;
      if (fs.existsSync(filePath)) {
        fileSize = fs.statSync(filePath).size;
      }

      const nowIso = new Date().toISOString();
      const statusData: BackupStatus = {
        lastBackupTime: nowIso,
        status: 'SUCCESS',
        fileName,
        fileSizeBytes: fileSize,
        durationMs,
        hoursSinceLastBackup: 0,
        isOutdated: false,
        alert: null,
        logs: this.getRecentLogs(30),
      };

      this.saveStatus(statusData);
      this.appendLog(`[${nowIso}] SUCCESS: Backup finalizado em ${durationMs}ms (${fileSize} bytes).`);
      logger.info(`[BackupService] Backup concluído com sucesso em ${durationMs}ms`);
      return statusData;
    } catch (error: any) {
      const nowIso = new Date().toISOString();
      const durationMs = Date.now() - startTime;
      const errorMsg = error?.message || 'Erro desconhecido durante o backup';
      
      logger.error(`[BackupService] Falha no backup: ${errorMsg}`, { stack: error?.stack });
      this.appendLog(`[${nowIso}] ERROR: Falha no backup: ${errorMsg}`);

      const prevStatus = this.readStatus();
      const statusData: BackupStatus = {
        lastBackupTime: prevStatus?.lastBackupTime || null,
        status: 'ERROR',
        fileName: null,
        fileSizeBytes: null,
        durationMs,
        hoursSinceLastBackup: this.calculateHours(prevStatus?.lastBackupTime),
        isOutdated: true,
        alert: `Falha no último backup: ${errorMsg}`,
        logs: this.getRecentLogs(30),
      };

      this.saveStatus(statusData);
      return statusData;
    }
  }

  /**
   * Retorna o status atual do último backup e trechos dos logs
   */
  public static getStatus(): BackupStatus {
    this.ensureDirectories();
    const current = this.readStatus();
    const logs = this.getRecentLogs(50);
    const lastBackupTime = current?.lastBackupTime || this.findLatestBackupFileTimestamp();
    const hoursSinceLastBackup = this.calculateHours(lastBackupTime);
    const isOutdated = hoursSinceLastBackup === null || hoursSinceLastBackup > 36;

    let alert: string | null = null;
    if (hoursSinceLastBackup === null) {
      alert = 'Nenhum backup foi realizado ainda.';
    } else if (isOutdated) {
      alert = `Atenção: O último backup foi realizado há ${hoursSinceLastBackup.toFixed(1)} horas (limite: 36h).`;
    } else if (current?.status === 'ERROR') {
      alert = 'Atenção: O último backup falhou.';
    }

    return {
      lastBackupTime,
      status: current?.status || (lastBackupTime ? 'SUCCESS' : 'IDLE'),
      fileName: current?.fileName || null,
      fileSizeBytes: current?.fileSizeBytes || null,
      durationMs: current?.durationMs || null,
      hoursSinceLastBackup,
      isOutdated,
      alert,
      logs,
    };
  }

  /**
   * Verifica a saúde do backup para inclusão no endpoint /health
   */
  public static checkHealth(): { healthy: boolean; hoursSinceLastBackup: number | null; alert: string | null } {
    const status = this.getStatus();
    return {
      healthy: !status.isOutdated && status.status !== 'ERROR',
      hoursSinceLastBackup: status.hoursSinceLastBackup,
      alert: status.alert,
    };
  }

  // --- Auxiliares Privados ---

  private static readStatus(): BackupStatus | null {
    try {
      const pathFile = this.getStatusFilePath();
      if (fs.existsSync(pathFile)) {
        const raw = fs.readFileSync(pathFile, 'utf-8');
        return JSON.parse(raw);
      }
    } catch (e) {
      logger.warn('[BackupService] Não foi possível ler status.json');
    }
    return null;
  }

  private static saveStatus(status: BackupStatus): void {
    try {
      this.ensureDirectories();
      fs.writeFileSync(this.getStatusFilePath(), JSON.stringify(status, null, 2), 'utf-8');
    } catch (e: any) {
      logger.error(`[BackupService] Falha ao salvar status.json: ${e?.message}`);
    }
  }

  private static appendLog(message: string): void {
    try {
      this.ensureDirectories();
      fs.appendFileSync(this.getLogFilePath(), message.trim() + '\n', 'utf-8');
    } catch (e: any) {
      logger.error(`[BackupService] Falha ao escrever log: ${e?.message}`);
    }
  }

  private static getRecentLogs(maxLines: number = 30): string[] {
    try {
      const logFile = this.getLogFilePath();
      if (fs.existsSync(logFile)) {
        const content = fs.readFileSync(logFile, 'utf-8');
        const lines = content.split('\n').filter(Boolean);
        return lines.slice(-maxLines);
      }
    } catch (e) {
      logger.warn('[BackupService] Falha ao ler backup.log');
    }
    return [];
  }

  private static calculateHours(timestamp: string | null | undefined): number | null {
    if (!timestamp) return null;
    const diffMs = Date.now() - new Date(timestamp).getTime();
    if (isNaN(diffMs)) return null;
    return diffMs / (1000 * 60 * 60);
  }

  private static findLatestBackupFileTimestamp(): string | null {
    try {
      const dbDir = path.join(this.getBackupDir(), 'db');
      if (fs.existsSync(dbDir)) {
        const files = fs.readdirSync(dbDir).filter(f => f.endsWith('.sql.gz'));
        if (files.length === 0) return null;
        
        let latestMtime = 0;
        for (const file of files) {
          const stat = fs.statSync(path.join(dbDir, file));
          if (stat.mtimeMs > latestMtime) latestMtime = stat.mtimeMs;
        }
        return latestMtime > 0 ? new Date(latestMtime).toISOString() : null;
      }
    } catch (e) {
      // ignore
    }
    return null;
  }
}
