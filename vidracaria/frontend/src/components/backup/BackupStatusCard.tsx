import React from 'react';
import { BackupStatusResponse } from '../../services/backupService';
import { Clock, ShieldCheck, HardDrive, FileText } from 'lucide-react';

interface BackupStatusCardProps {
  status: BackupStatusResponse | null;
  loading?: boolean;
}

export const formatBytes = (bytes: number | null): string => {
  if (!bytes) return 'N/A';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const formatDate = (dateStr: string | null): string => {
  if (!dateStr) return 'Nenhum backup realizado';
  return new Date(dateStr).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const STATUS_BADGES: Record<string, string> = {
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  RUNNING: 'bg-primary-50 text-primary-700 border-primary-200',
  ERROR: 'bg-red-50 text-red-700 border-red-200'
};

const STATUS_LABELS: Record<string, string> = {
  SUCCESS: 'Concluído',
  RUNNING: 'Em andamento',
  ERROR: 'Falha'
};

interface MetricCardProps {
  icon: any;
  title: string;
  value: React.ReactNode;
  badgeText?: string;
  badgeClass?: string;
}

function MetricCard({ icon: Icon, title, value, badgeText, badgeClass }: MetricCardProps) {
  return (
    <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 flex flex-col gap-3">
      <div className="flex justify-between items-start">
        <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
          <Icon size={20} />
        </div>
        {badgeText && (
          <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md border ${badgeClass}`}>
            {badgeText}
          </span>
        )}
      </div>
      <div>
        <p className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1">{title}</p>
        <p className="text-sm font-semibold text-neutral-900">{value}</p>
      </div>
    </div>
  );
}

interface BackupCardProps {
  lastBackup: string;
  size: string;
  duration: string;
  badgeText: string;
  badgeClass: string;
  statusLabel: string;
}

function getBackupDuration(durationMs?: number | null): string {
  if (!durationMs) return 'N/A';
  return `${(durationMs / 1000).toFixed(2)}s`;
}

function getBackupCardProps(status: BackupStatusResponse | null): BackupCardProps {
  if (!status) {
    return {
      lastBackup: 'Nenhum backup realizado',
      size: 'N/A',
      duration: 'N/A',
      badgeText: 'Carregando...',
      badgeClass: 'bg-neutral-100 text-neutral-600 border-neutral-200',
      statusLabel: 'Aguardando'
    };
  }

  const st = status.status;
  return {
    lastBackup: formatDate(status.lastBackupTime),
    size: formatBytes(status.fileSizeBytes),
    duration: getBackupDuration(status.durationMs),
    badgeText: st || 'Carregando...',
    badgeClass: STATUS_BADGES[st] || 'bg-neutral-100 text-neutral-600 border-neutral-200',
    statusLabel: STATUS_LABELS[st] || 'Aguardando'
  };
}

export const BackupStatusCard: React.FC<BackupStatusCardProps> = ({ status }) => {
  const cardProps = getBackupCardProps(status);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <MetricCard
        icon={Clock}
        title="Último Backup"
        value={cardProps.lastBackup}
      />
      <MetricCard
        icon={ShieldCheck}
        title="Status da Rotina"
        value={cardProps.statusLabel}
        badgeText={cardProps.badgeText}
        badgeClass={cardProps.badgeClass}
      />
      <MetricCard
        icon={HardDrive}
        title="Tamanho"
        value={cardProps.size}
      />
      <MetricCard
        icon={FileText}
        title="Duração"
        value={cardProps.duration}
      />
    </div>
  );
};
