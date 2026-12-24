import React from 'react';
import { RefreshCw } from 'lucide-react';

interface BackupActionButtonProps {
  onExecute: () => void;
  isExecuting: boolean;
  disabled?: boolean;
}

export const BackupActionButton: React.FC<BackupActionButtonProps> = ({
  onExecute,
  isExecuting,
  disabled = false
}) => {
  return (
    <button
      onClick={onExecute}
      disabled={disabled || isExecuting}
      className="bg-primary-600 hover:bg-primary-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2 text-sm disabled:opacity-50"
    >
      <RefreshCw className={`size-4 ${isExecuting ? 'animate-spin' : ''}`} />
      {isExecuting ? 'Executando Backup...' : 'Executar Backup Agora'}
    </button>
  );
};
