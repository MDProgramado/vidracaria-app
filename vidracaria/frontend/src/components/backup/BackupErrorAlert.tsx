import React from 'react';
import { AlertCircle, X } from 'lucide-react';

interface BackupErrorAlertProps {
  error: string | null;
  onDismiss?: () => void;
}

export const BackupErrorAlert: React.FC<BackupErrorAlertProps> = ({ error, onDismiss }) => {
  if (!error) return null;

  return (
    <div className="bg-red-50 border border-red-200 p-4 rounded-xl text-red-700 text-sm font-medium flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <AlertCircle size={18} className="text-red-600 shrink-0" />
        <span>{error}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="text-red-500 hover:text-red-800">
          <X size={16} />
        </button>
      )}
    </div>
  );
};
