import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const BackupPolicies: React.FC = () => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6">
      <h2 className="text-lg font-bold text-neutral-900 mb-4 flex items-center gap-2">
        <ShieldCheck className="text-primary-600" size={20} />
        Políticas e Diretrizes de Backup
      </h2>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <li className="flex items-start gap-3 bg-neutral-50 p-4 rounded-xl border border-neutral-100">
          <div className="mt-0.5 w-2 h-2 rounded-full bg-primary-500 shrink-0"></div>
          <div>
            <strong className="block text-sm text-neutral-900 mb-1">Frequência</strong>
            <span className="text-xs text-neutral-600">Agendamento diário às 02:00 AM.</span>
          </div>
        </li>
        <li className="flex items-start gap-3 bg-neutral-50 p-4 rounded-xl border border-neutral-100">
          <div className="mt-0.5 w-2 h-2 rounded-full bg-primary-500 shrink-0"></div>
          <div>
            <strong className="block text-sm text-neutral-900 mb-1">Retenção</strong>
            <span className="text-xs text-neutral-600">Backups mantidos por 30 dias com purge automático.</span>
          </div>
        </li>
        <li className="flex items-start gap-3 bg-neutral-50 p-4 rounded-xl border border-neutral-100">
          <div className="mt-0.5 w-2 h-2 rounded-full bg-primary-500 shrink-0"></div>
          <div>
            <strong className="block text-sm text-neutral-900 mb-1">Armazenamento</strong>
            <span className="text-xs text-neutral-600">Salvo isoladamente em <code className="bg-white border border-neutral-200 text-neutral-800 px-1.5 py-0.5 rounded font-mono text-[10px]">backups/db/</code>.</span>
          </div>
        </li>
        <li className="flex items-start gap-3 bg-neutral-50 p-4 rounded-xl border border-neutral-100">
          <div className="mt-0.5 w-2 h-2 rounded-full bg-primary-500 shrink-0"></div>
          <div>
            <strong className="block text-sm text-neutral-900 mb-1">Alerta de Saúde</strong>
            <span className="text-xs text-neutral-600">Notificação disparada no <code className="bg-white border border-neutral-200 text-neutral-800 px-1.5 py-0.5 rounded font-mono text-[10px]">/health</code> se o backup ultrapassar 36 horas.</span>
          </div>
        </li>
      </ul>
    </div>
  );
};
