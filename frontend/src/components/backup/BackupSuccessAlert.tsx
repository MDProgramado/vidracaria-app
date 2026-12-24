import React from 'react';
import { CheckCircle } from 'lucide-react';

interface BackupSuccessAlertProps {
  message: string | null;
}

export const BackupSuccessAlert: React.FC<BackupSuccessAlertProps> = ({ message }) => {
  if (!message) return null;

  return (
    <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-emerald-700 text-sm font-medium flex items-center gap-2">
      <CheckCircle className="size-5 text-emerald-600" />
      <span>{message}</span>
    </div>
  );
};
