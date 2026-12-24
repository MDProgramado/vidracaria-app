import { useState, useEffect, useCallback } from 'react';
import { backupService, BackupStatusResponse } from '../services/backupService';

function parseErrorMessage(err: any, defaultMsg: string): string {
  if (!err) return defaultMsg;
  if (err.response?.status === 403) {
    return 'Você não tem permissão para executar backups. Apenas administradores.';
  }
  const resData = err.response?.data;
  if (resData) {
    if (resData.error) return resData.error;
    if (resData.message) return resData.message;
  }
  if (err.message) return err.message;
  return defaultMsg;
}

export function useBackup() {
  const [status, setStatus] = useState<BackupStatusResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await backupService.getStatus();
      setStatus(data);
    } catch (err: any) {
      setError(parseErrorMessage(err, 'Falha ao obter status do backup.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const executeBackup = useCallback(async () => {
    if (isExecuting) return;
    try {
      setIsExecuting(true);
      setError(null);
      setMessage(null);
      const res = await backupService.triggerBackup();
      setMessage(res.message || 'Backup realizado com sucesso!');
      setStatus(res.status);
    } catch (err: any) {
      setError(parseErrorMessage(err, 'Erro ao executar o backup manual.'));
    } finally {
      setIsExecuting(false);
    }
  }, [isExecuting]);

  return {
    status,
    loading,
    isExecuting,
    error,
    message,
    refreshStatus,
    executeBackup,
    clearError: () => setError(null),
    clearMessage: () => setMessage(null)
  };
}
