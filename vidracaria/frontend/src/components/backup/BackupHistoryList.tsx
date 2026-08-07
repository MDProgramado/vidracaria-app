import React from 'react';
import { FileText, RefreshCw } from 'lucide-react';

interface BackupHistoryListProps {
  logs?: string[];
  loading?: boolean;
  onRefresh?: () => void;
}

export const BackupHistoryList: React.FC<BackupHistoryListProps> = ({
  logs = [],
  onRefresh
}) => {
  const hasLogs = logs.length > 0;

  return (
    <div className="bg-[#0A0A0A] text-neutral-100 rounded-xl shadow-md border border-neutral-800 overflow-hidden flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-[#111]">
        <span className="font-semibold text-neutral-300 flex items-center gap-2 text-sm">
          <FileText size={16} className="text-neutral-400" />
          Logs de Execução <span className="text-neutral-500 font-mono text-xs">(backups/backup.log)</span>
        </span>
        {onRefresh && (
          <button
            onClick={onRefresh}
            className="text-neutral-400 hover:text-white flex items-center gap-1.5 text-xs transition-colors bg-neutral-800 hover:bg-neutral-700 px-3 py-1.5 rounded-md"
          >
            <RefreshCw size={12} /> Atualizar Logs
          </button>
        )}
      </div>

      <div className="h-72 overflow-y-auto p-6 font-mono text-xs space-y-1.5">
        {hasLogs ? (
          logs.map((logLine, idx) => (
            <p
              key={idx}
              className={
                logLine.includes('ERROR')
                  ? 'text-red-400 font-semibold'
                  : logLine.includes('SUCCESS')
                  ? 'text-emerald-400'
                  : logLine.includes('WARNING')
                  ? 'text-amber-400'
                  : 'text-neutral-300'
              }
            >
              {logLine}
            </p>
          ))
        ) : (
          <p className="text-neutral-500 italic">Nenhum log registrado até o momento.</p>
        )}
      </div>
    </div>
  );
};
