import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Info, AlertTriangle, ArrowRight, ExternalLink, Smartphone, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { pushService } from '../../services/pushService';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'WARNING' | 'ACTION';
  read: boolean;
  link?: string | null;
  created_at: string;
}

export const NotificationBell: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isPushActive, setIsPushActive] = useState<boolean>(false);
  const [pushLoading, setPushLoading] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Check push subscription on mount
  useEffect(() => {
    pushService.isSubscribed().then(setIsPushActive);
  }, []);

  const handleTogglePush = async () => {
    setPushLoading(true);
    try {
      if (isPushActive) {
        await pushService.unsubscribeUser();
        setIsPushActive(false);
      } else {
        const success = await pushService.subscribeUser();
        if (success) {
          setIsPushActive(true);
        }
      }
    } finally {
      setPushLoading(false);
    }
  };

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get('/notifications?limit=10');
      if (res.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unread_count || 0);
      }
    } catch (e) {
      // Silently catch error if user is logged out or backend is restarting
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000); // Polling every 15s
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAsRead = async (id: string, link?: string | null) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (e) {
      // ignore
    }
    if (link) {
      setIsOpen(false);
      navigate(link);
    }
  };

  const handleMarkAllAsRead = async () => {
    setLoading(true);
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const formatRelativeTime = (dateStr: string) => {
    const now = new Date();
    const past = new Date(dateStr);
    const diffSec = Math.floor((now.getTime() - past.getTime()) / 1000);

    if (diffSec < 60) return 'Agora mesmo';
    if (diffSec < 3600) return `há ${Math.floor(diffSec / 60)} min`;
    if (diffSec < 86400) return `há ${Math.floor(diffSec / 3600)}h`;
    return `há ${Math.floor(diffSec / 86400)}d`;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Sino Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors focus:outline-none min-h-[44px] min-w-[44px] flex items-center justify-center active:scale-95 transition-transform"
        title="Notificações"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-sm sm:w-96 sm:max-w-none bg-white rounded-2xl shadow-xl border border-neutral-200/80 z-50 overflow-hidden animate-in fade-in zoom-in-95">
          <div className="absolute -top-2 right-4 w-4 h-4 bg-white rotate-45 border-l border-t border-neutral-200" />
          {/* Header */}
          <div className="p-3.5 border-b border-neutral-100 flex justify-between items-center bg-neutral-50/50">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-neutral-900 text-sm">Notificações</h3>
              {unreadCount > 0 && (
                <span className="bg-blue-100 text-blue-700 text-xs font-semibold px-2 py-0.5 rounded-full">
                  {unreadCount} nova{unreadCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                disabled={loading}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1 transition-colors"
              >
                <CheckCheck size={14} /> Marcar todas
              </button>
            )}
          </div>

          {/* Banner de Ativar Notificações no Celular / PC */}
          <div className={`p-3 text-xs border-b flex items-center justify-between gap-2 ${
            isPushActive 
              ? 'bg-emerald-50/70 border-emerald-100 text-emerald-800'
              : 'bg-amber-50/80 border-amber-100 text-amber-900'
          }`}>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {isPushActive ? (
                <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
              ) : (
                <Smartphone size={16} className="text-amber-600 shrink-0" />
              )}
              <span className="truncate">
                {isPushActive
                  ? 'Notificações no Celular/PC ativas!'
                  : 'Receber alertas no Celular & Notebook'}
              </span>
            </div>
            <button
              onClick={handleTogglePush}
              disabled={pushLoading}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors shrink-0 shadow-sm ${
                isPushActive
                  ? 'bg-white text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              {pushLoading ? '...' : isPushActive ? 'Ativo' : 'Ativar'}
            </button>
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-neutral-100">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-neutral-400">
                <Bell size={32} className="mx-auto mb-2 text-neutral-300 stroke-[1.5]" />
                <p className="text-xs font-medium">Nenhuma notificação por enquanto.</p>
              </div>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => handleMarkAsRead(n.id, n.link)}
                  className={`p-3.5 flex gap-3 hover:bg-neutral-50 cursor-pointer transition-colors ${
                    !n.read ? 'bg-blue-50/60' : 'bg-white'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {n.type === 'WARNING' ? (
                      <span className="p-1.5 bg-amber-100 text-amber-600 rounded-lg inline-block">
                        <AlertTriangle size={16} />
                      </span>
                    ) : n.type === 'ACTION' ? (
                      <span className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg inline-block">
                        <ArrowRight size={16} />
                      </span>
                    ) : (
                      <span className="p-1.5 bg-blue-100 text-blue-600 rounded-lg inline-block">
                        <Info size={16} />
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline gap-2">
                      <h4 className={`text-xs font-semibold truncate ${!n.read ? 'text-neutral-900 font-bold' : 'text-neutral-700'}`}>
                        {n.title}
                      </h4>
                      <span className="text-[10px] text-neutral-400 shrink-0">
                        {formatRelativeTime(n.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 mt-0.5 leading-relaxed line-clamp-2">
                      {n.message}
                    </p>
                    {n.link && (
                      <span className="text-[11px] font-medium text-blue-600 flex items-center gap-1 mt-1.5 hover:underline">
                        Ver detalhes <ExternalLink size={10} />
                      </span>
                    )}
                  </div>

                  {!n.read && (
                    <div className="shrink-0 self-center">
                      <span className="h-2 w-2 rounded-full bg-blue-600 block"></span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
