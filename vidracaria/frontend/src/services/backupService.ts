import { api } from './api';

export interface BackupStatusResponse {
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

export const backupService = {
  getStatus: async (): Promise<BackupStatusResponse> => {
    const response = await api.get<BackupStatusResponse>('/maintenance/backup/status');
    return response.data;
  },

  triggerBackup: async (): Promise<{ message: string; status: BackupStatusResponse }> => {
    const response = await api.post<{ message: string; status: BackupStatusResponse }>('/maintenance/backup');
    return response.data;
  },
};
