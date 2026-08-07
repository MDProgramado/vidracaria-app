import React from 'react';
import { useBackup } from '../../hooks/useBackup';
import { BackupSkeleton } from '../../components/backup/BackupSkeleton';
import { BackupStatusCard } from '../../components/backup/BackupStatusCard';
import { BackupActionButton } from '../../components/backup/BackupActionButton';
import { BackupHistoryList } from '../../components/backup/BackupHistoryList';
import { BackupErrorAlert } from '../../components/backup/BackupErrorAlert';
import { BackupSuccessAlert } from '../../components/backup/BackupSuccessAlert';
import { BackupPolicies } from '../../components/backup/BackupPolicies';
import { Database } from 'lucide-react';

export const BackupPage: React.FC = () => {
  const {
    status,
    loading,
    isExecuting,
    error,
    message,
    executeBackup,
    refreshStatus,
    clearError
  } = useBackup();

  if (loading && !status) {
    return <BackupSkeleton />;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <Database className="text-primary-600" size={24} />
            Sistema de Backup
          </h1>
          <p className="text-neutral-500 text-sm mt-1">
            Gerencie e monitore backups do banco PostgreSQL e armazenamento de mídia.
          </p>
        </div>

        <BackupActionButton
          onExecute={executeBackup}
          isExecuting={isExecuting}
          disabled={isExecuting || loading}
        />
      </div>

      <BackupErrorAlert error={error} onDismiss={clearError} />
      <BackupSuccessAlert message={message} />

      <BackupStatusCard status={status} loading={loading} />
      <BackupPolicies />
      <BackupHistoryList logs={status?.logs} onRefresh={refreshStatus} />
    </div>
  );
};
