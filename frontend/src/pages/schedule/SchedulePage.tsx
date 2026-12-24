import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, User, Plus, Clock, MapPin, X, Info } from 'lucide-react';
import { formatBudgetNumber } from '../../utils/formatters';

import { ErrorModal } from '../../components/shared/ErrorModal';

export const SchedulePage: React.FC = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<any[]>([]);
  const [team, setTeam] = useState<any[]>([]);
  const [pending, setPending] = useState<{ pendingVisits: any[], pendingInstalls: any[] }>({ pendingVisits: [], pendingInstalls: [] });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);
  
  const [filterTeamId, setFilterTeamId] = useState<string>('');
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  // Modal de Criação de Evento
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [eventType, setEventType] = useState<'VISIT' | 'INSTALL'>('VISIT');
  const [selectedBudgetId, setSelectedBudgetId] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [selectedTeamMemberId, setSelectedTeamMemberId] = useState('');
  const [address, setAddress] = useState('');
  const [obs, setObs] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getWeekDays = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day; // Adjust to Sunday
    const sunday = new Date(d.setDate(diff));
    
    return Array.from({length: 7}).map((_, i) => {
      const dayDate = new Date(sunday);
      dayDate.setDate(sunday.getDate() + i);
      return dayDate;
    });
  };

  const weekDays = getWeekDays(currentDate);
  const startStr = weekDays[0].toISOString().split('T')[0];
  const endStr = weekDays[6].toISOString().split('T')[0] + 'T23:59:59.999Z';

  const fetchData = useCallback(async () => {
    try {
      const [eventsRes, teamRes, pendingRes] = await Promise.all([
        api.get(`/schedule?start=${startStr}&end=${endStr}${filterTeamId ? `&team_member_id=${filterTeamId}` : ''}`),
        api.get('/team'),
        api.get('/schedule/pending')
      ]);
      setEvents(eventsRes.data);
      setTeam(teamRes.data);
      setPending(pendingRes.data);
    } catch (err: any) {
      console.error(err);
    }
  }, [startStr, endStr, filterTeamId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDragStart = (e: React.DragEvent, eventId: string) => {
    e.dataTransfer.setData('eventId', eventId);
  };

  const handleDrop = async (e: React.DragEvent, dayDate: Date, hour: number) => {
    e.preventDefault();
    const eventId = e.dataTransfer.getData('eventId');
    if (!eventId) return;

    const event = events.find(ev => ev.id === eventId);
    if (!event) return;

    const oldStart = new Date(event.start_time);
    const oldEnd = new Date(event.end_time);
    const durationMs = oldEnd.getTime() - oldStart.getTime();

    const newStart = new Date(dayDate);
    newStart.setHours(hour, 0, 0, 0);
    const newEnd = new Date(newStart.getTime() + durationMs);

    try {
      await api.put(`/schedule/${eventId}/move`, {
        start_time: newStart.toISOString(),
        end_time: newEnd.toISOString()
      });
      fetchData();
    } catch (err: any) {
      if (err.response?.status === 409) {
        if (confirm(err.response.data.error + '\n\nDeseja forçar o agendamento mesmo assim?')) {
          await api.put(`/schedule/${eventId}/move`, {
            start_time: newStart.toISOString(),
            end_time: newEnd.toISOString(),
            force: true
          });
          fetchData();
        }
      } else {
        setErrorMessage('Erro ao mover evento: ' + (err.response?.data?.error || err.message));
      }
    }
  };

  const nextWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 7);
    setCurrentDate(d);
  };

  const prevWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 7);
    setCurrentDate(d);
  };

  // Helper para abrir o modal de criação
  const openCreateModal = (dayDate?: Date, hour?: number, prefilledItem?: { type: 'VISIT' | 'INSTALL', item: any }) => {
    const targetDate = dayDate ? dayDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
    const startHourStr = hour !== undefined ? String(hour).padStart(2, '0') + ':00' : '09:00';
    const endHourStr = hour !== undefined ? String(hour + 1).padStart(2, '0') + ':00' : '10:00';

    setEventDate(targetDate);
    setStartTime(startHourStr);
    setEndTime(endHourStr);
    setObs('');
    
    if (prefilledItem) {
      setEventType(prefilledItem.type);
      if (prefilledItem.type === 'VISIT') {
        setSelectedBudgetId(prefilledItem.item.id);
        setSelectedOrderId('');
      } else {
        setSelectedOrderId(prefilledItem.item.id);
        setSelectedBudgetId('');
      }
      autoFillAddress(prefilledItem.item);
    } else {
      setEventType('VISIT');
      setSelectedBudgetId(pending.pendingVisits[0]?.id || '');
      setSelectedOrderId(pending.pendingInstalls[0]?.id || '');
      if (pending.pendingVisits[0]) {
        autoFillAddress(pending.pendingVisits[0]);
      } else {
        setAddress('');
      }
    }

    if (team.length > 0) {
      setSelectedTeamMemberId(team[0].id);
    } else {
      setSelectedTeamMemberId('');
    }

    setShowCreateModal(true);
  };

  const autoFillAddress = (item: any) => {
    if (!item) return;
    const parts = [
      item.billing_street,
      item.billing_number ? `nº ${item.billing_number}` : '',
      item.billing_neighborhood,
      item.billing_city ? `${item.billing_city}${item.billing_state ? `/${item.billing_state}` : ''}` : ''
    ].filter(Boolean);
    if (parts.length > 0) {
      setAddress(parts.join(', '));
    }
  };

  const handleEventTypeChange = (type: 'VISIT' | 'INSTALL') => {
    setEventType(type);
    if (type === 'VISIT') {
      const firstVisit = pending.pendingVisits[0];
      setSelectedBudgetId(firstVisit?.id || '');
      setSelectedOrderId('');
      if (firstVisit) autoFillAddress(firstVisit);
    } else {
      const firstInstall = pending.pendingInstalls[0];
      setSelectedOrderId(firstInstall?.id || '');
      setSelectedBudgetId('');
      if (firstInstall) autoFillAddress(firstInstall);
    }
  };

  const handleBudgetIdChange = (budgetId: string) => {
    setSelectedBudgetId(budgetId);
    const item = pending.pendingVisits.find(b => b.id === budgetId);
    if (item) autoFillAddress(item);
  };

  const handleOrderIdChange = (orderId: string) => {
    setSelectedOrderId(orderId);
    const item = pending.pendingInstalls.find(o => o.id === orderId);
    if (item) autoFillAddress(item);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (eventType === 'VISIT' && !selectedBudgetId) {
      setErrorMessage('Selecione um Orçamento para agendar a Visita Técnica.');
      return;
    }
    if (eventType === 'INSTALL' && !selectedOrderId) {
      setErrorMessage('Selecione uma Ordem de Serviço para agendar a Instalação.');
      return;
    }
    if (!eventDate || !startTime || !endTime) {
      setErrorMessage('Informe a data e os horários de início e término do agendamento.');
      return;
    }

    const startIso = new Date(`${eventDate}T${startTime}:00`).toISOString();
    const endIso = new Date(`${eventDate}T${endTime}:00`).toISOString();

    const payload: any = {
      event_type: eventType,
      start_time: startIso,
      end_time: endIso,
      team_member_ids: selectedTeamMemberId ? [selectedTeamMemberId] : [],
      address: address || undefined,
      obs: obs || undefined
    };

    if (eventType === 'VISIT') {
      payload.budget_id = selectedBudgetId;
    } else {
      payload.order_id = selectedOrderId;
    }

    try {
      setIsSubmitting(true);
      await api.post('/schedule', payload);
      setShowCreateModal(false);
      fetchData();
    } catch (err: any) {
      if (err.response?.status === 409 || err.response?.data?.isConflict) {
        if (confirm(`${err.response.data.error || 'Conflito de horário.'}\n\nDeseja forçar o agendamento mesmo assim?`)) {
          try {
            await api.post('/schedule?force=true', payload);
            setShowCreateModal(false);
            fetchData();
          } catch (retryErr: any) {
            setErrorMessage('Erro ao forçar agendamento: ' + (retryErr.response?.data?.error || retryErr.message));
          }
        }
      } else {
        let msg = err.response?.data?.error || err.message;
        if (Array.isArray(msg)) msg = msg.map((m: any) => m.message).join(', ');
        setErrorMessage('Erro ao criar agendamento: ' + msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper para renderizar os cards no grid
  const renderEventsForSlot = (dayDate: Date, hour: number) => {
    return events.filter(e => {
      const start = new Date(e.start_time);
      return start.getDate() === dayDate.getDate() && 
             start.getMonth() === dayDate.getMonth() && 
             start.getHours() === hour;
    }).map(e => {
      const tMember = team.find(t => e.team_member_ids?.includes(t.id));
      const color = tMember ? tMember.color : '#6366f1'; // default indigo
      return (
        <div 
          key={e.id}
          draggable
          onDragStart={(evt) => handleDragStart(evt, e.id)}
          className="absolute w-[94%] left-[3%] rounded-md p-2 text-xs text-white shadow-sm cursor-grab active:cursor-grabbing overflow-hidden hover:z-10 hover:shadow-md transition-all border border-black/10"
          style={{ backgroundColor: color, minHeight: '40px', zIndex: 1 }}
          onClick={(evt) => {
            evt.stopPropagation();
            setSelectedEvent(e);
          }}
        >
          <div className="font-semibold tracking-tight truncate drop-shadow-sm">{e.event_type === 'INSTALL' ? `OS #${e.order_number}` : 'Visita'}</div>
          <div className="truncate opacity-90">{e.client_name}</div>
        </div>
      );
    });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] bg-neutral-50 overflow-hidden">
      {/* Header */}
      <div className="p-4 md:p-6 border-b border-neutral-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white shrink-0">
        <div className="flex flex-col md:flex-row md:items-center gap-4 w-full md:w-auto">
          <div className="flex bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden min-h-[44px]">
            <button onClick={prevWeek} className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 active:scale-95 transition-transform"><ChevronLeft size={18}/></button>
            <button onClick={() => setCurrentDate(new Date())} className="px-4 py-2.5 min-h-[44px] text-sm font-semibold text-neutral-700 border-x border-neutral-200 hover:bg-neutral-50 active:scale-95 transition-transform">Hoje</button>
            <button onClick={nextWeek} className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 active:scale-95 transition-transform"><ChevronRight size={18}/></button>
          </div>
          <h2 className="text-xl font-bold text-neutral-900 tracking-tight capitalize">
            {weekDays[0].toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
          </h2>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <select 
            value={filterTeamId}
            onChange={(e) => setFilterTeamId(e.target.value)}
            className="p-2.5 min-h-[44px] text-sm font-medium border border-neutral-200 text-neutral-700 rounded-xl bg-white shadow-sm flex-1 md:w-48 focus:ring-primary-500 focus:border-primary-500 transition-colors"
          >
            <option value="">Todas as equipes</option>
            {team.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button 
            onClick={() => openCreateModal()}
            className="bg-primary-600 hover:bg-primary-700 active:scale-95 text-white px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all text-sm font-bold min-h-[44px]"
          >
            <Plus size={18} />
            <span className="hidden sm:inline">Novo Evento</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Main Calendar Area */}
        <div className="flex-1 overflow-auto flex flex-col bg-white">
          {isMobile ? (
            <div className="p-3 sm:p-4 space-y-4">
              {weekDays.map(day => {
                const dayEvents = events.filter(e => {
                  const start = new Date(e.start_time);
                  return start.getDate() === day.getDate() && start.getMonth() === day.getMonth();
                });

                const isToday = day.getDate() === new Date().getDate() && day.getMonth() === new Date().getMonth();
                
                return (
                  <div key={day.toISOString()} className="bg-neutral-50/60 rounded-xl p-3 border border-neutral-200/80 shadow-sm">
                    <div className="flex justify-between items-center mb-3 pb-2 border-b border-neutral-200">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold capitalize ${isToday ? 'text-primary-600' : 'text-neutral-900'}`}>
                          {day.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}
                        </span>
                        {isToday && (
                          <span className="bg-primary-100 text-primary-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                            Hoje
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => openCreateModal(day, 9)}
                        className="text-xs text-primary-600 font-semibold flex items-center gap-1 hover:underline"
                      >
                        <Plus size={14} /> Agendar
                      </button>
                    </div>

                    {dayEvents.length === 0 ? (
                      <div className="text-center text-neutral-400 py-3 text-xs bg-white rounded-lg border border-dashed border-neutral-200">
                        Nenhum compromisso agendado
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {dayEvents.slice(0, 3).map(e => {
                          const tMember = team.find(t => e.team_member_ids?.includes(t.id));
                          return (
                            <div 
                              key={e.id} 
                              onClick={() => setSelectedEvent(e)}
                              className="bg-white border rounded-xl p-3 shadow-sm border-l-4 cursor-pointer hover:shadow-md transition-all" 
                              style={{ borderLeftColor: tMember?.color || '#3b82f6' }}
                            >
                              <div className="flex justify-between items-start mb-1.5">
                                <span className="font-bold text-neutral-900 text-xs flex items-center gap-1">
                                  <Clock size={13} className="text-neutral-400"/>
                                  {new Date(e.start_time).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}
                                </span>
                                <span className="text-[10px] bg-neutral-100 text-neutral-600 px-2 py-0.5 rounded font-medium">
                                  {e.event_type === 'INSTALL' ? 'Instalação' : 'Visita'}
                                </span>
                              </div>
                              <p className="font-bold text-neutral-900 text-sm">{e.client_name}</p>
                              {e.address && (
                                <p className="text-xs text-neutral-500 truncate flex items-center gap-1 mt-1">
                                  <MapPin size={12} className="text-neutral-400 shrink-0"/> {e.address}
                                </p>
                              )}
                              <div className="mt-2 flex justify-between items-center">
                                <span className="text-[11px] font-medium text-neutral-500 flex items-center gap-1 bg-neutral-50 px-2 py-0.5 rounded border border-neutral-100">
                                  <User size={12}/> {tMember?.name || 'Não atribuído'}
                                </span>
                              </div>
                            </div>
                          );
                        })}

                        {dayEvents.length > 3 && (
                          <div className="text-center pt-1">
                            <span className="text-xs font-bold text-primary-600 bg-primary-50 px-3 py-1 rounded-full border border-primary-100">
                              + {dayEvents.length - 3} mais evento{dayEvents.length - 3 > 1 ? 's' : ''} neste dia
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="min-w-[800px] h-full flex flex-col relative">
              {/* Grid Header */}
              <div className="flex border-b border-neutral-200 sticky top-0 bg-white z-10 shadow-sm">
                <div className="w-16 border-r border-neutral-200 flex-shrink-0 bg-neutral-50/50"></div>
                {weekDays.map((day, i) => {
                  const isToday = day.getDate() === new Date().getDate() && day.getMonth() === new Date().getMonth();
                  return (
                    <div key={i} className={`flex-1 p-3 text-center border-r border-neutral-200 min-w-[120px] ${isToday ? 'bg-primary-50/30' : ''}`}>
                      <div className={`text-xs font-semibold uppercase tracking-wider ${isToday ? 'text-primary-600' : 'text-neutral-500'}`}>
                        {day.toLocaleDateString('pt-BR', { weekday: 'short' })}
                      </div>
                      <div className={`text-2xl font-bold mt-1 ${isToday ? 'text-primary-600' : 'text-neutral-900'}`}>
                        {day.getDate()}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Grid Body */}
              <div className="flex-1 overflow-y-auto relative bg-neutral-50/30">
                {Array.from({length: 11}).map((_, i) => { // 08:00 to 18:00
                  const hour = i + 8;
                  return (
                    <div key={hour} className="flex h-24 border-b border-neutral-100 relative group">
                      <div className="w-16 border-r border-neutral-200 flex-shrink-0 text-xs text-neutral-400 font-medium p-2 text-right bg-white">
                        {hour}:00
                      </div>
                      {weekDays.map((day, j) => {
                        const isToday = day.getDate() === new Date().getDate() && day.getMonth() === new Date().getMonth();
                        return (
                          <div 
                            key={j} 
                            className={`flex-1 border-r border-neutral-100 relative hover:bg-primary-50/50 transition-colors cursor-pointer ${isToday ? 'bg-primary-50/10' : ''}`}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => handleDrop(e, day, hour)}
                            onClick={() => openCreateModal(day, hour)}
                          >
                            {renderEventsForSlot(day, hour)}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar de Pendentes (Desktop) */}
        {!isMobile && (
          <div className="w-80 border-l border-neutral-200 bg-white flex flex-col shrink-0">
            <div className="p-4 md:p-6 border-b border-neutral-200">
              <h3 className="font-bold text-neutral-900 flex items-center gap-2 tracking-tight"><CalendarIcon size={20} className="text-primary-600"/> Tarefas Pendentes</h3>
              <p className="text-xs text-neutral-500 mt-1">Clique ou arraste para a agenda.</p>
            </div>
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-8 bg-neutral-50/50 hide-scrollbar">
              
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-2 h-2 rounded-full bg-danger"></div>
                  <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">Aguardando Instalação <span className="text-neutral-500 ml-1">({pending.pendingInstalls.length})</span></h4>
                </div>
                <div className="space-y-3">
                  {pending.pendingInstalls.length === 0 && <p className="text-sm text-neutral-400 italic">Nenhuma instalação pendente.</p>}
                  {pending.pendingInstalls.map(os => (
                    <div 
                      key={os.id} 
                      onClick={() => openCreateModal(undefined, undefined, { type: 'INSTALL', item: os })}
                      className="bg-white p-4 rounded-xl shadow-sm border border-neutral-200 cursor-pointer hover:border-danger hover:shadow-md transition-all group"
                    >
                      <div className="font-bold text-neutral-900 text-sm group-hover:text-danger transition-colors">OS #{os.number}</div>
                      <div className="text-sm text-neutral-600 truncate mt-1">{os.client_name}</div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-2 h-2 rounded-full bg-warning"></div>
                  <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">Aguardando Medição <span className="text-neutral-500 ml-1">({pending.pendingVisits.length})</span></h4>
                </div>
                <div className="space-y-3">
                  {pending.pendingVisits.length === 0 && <p className="text-sm text-neutral-400 italic">Nenhuma medição pendente.</p>}
                  {pending.pendingVisits.map(b => (
                    <div 
                      key={b.id} 
                      onClick={() => openCreateModal(undefined, undefined, { type: 'VISIT', item: b })}
                      className="bg-white p-4 rounded-xl shadow-sm border border-neutral-200 cursor-pointer hover:border-warning hover:shadow-md transition-all group"
                    >
                      <div className="font-bold text-neutral-900 text-sm group-hover:text-warning-600 transition-colors">Orç. #{b.id.split('-')[0]}</div>
                      <div className="text-sm text-neutral-600 truncate mt-1">{b.client_name}</div>
                    </div>
                  ))}
                </div>
              </div>
              
            </div>
          </div>
        )}
      </div>

      {/* Modal de Criação de Evento */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-y-auto my-auto">
            <div className="flex justify-between items-center p-4 sm:p-6 border-b border-neutral-100 bg-white shrink-0">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-neutral-900 tracking-tight">Criar Novo Evento</h2>
                <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">Agende uma visita técnica ou instalação.</p>
              </div>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="text-neutral-400 hover:text-neutral-700 transition-colors p-1"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {/* Tipo de Evento */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-2">Tipo de Evento</label>
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => handleEventTypeChange('VISIT')}
                    className={`py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl font-medium text-xs sm:text-sm border transition-all ${
                      eventType === 'VISIT'
                        ? 'bg-primary-50 border-primary-500 text-primary-700 shadow-sm'
                        : 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    🔍 Visita Técnica
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEventTypeChange('INSTALL')}
                    className={`py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl font-medium text-xs sm:text-sm border transition-all ${
                      eventType === 'INSTALL'
                        ? 'bg-primary-50 border-primary-500 text-primary-700 shadow-sm'
                        : 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    🛠️ Instalação
                  </button>
                </div>
              </div>

              {/* Item Vinculado (Orçamento ou OS) */}
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  {eventType === 'VISIT' ? 'Orçamento Vinculado' : 'Ordem de Serviço Vinculada'}
                </label>
                {eventType === 'VISIT' ? (
                  pending.pendingVisits.length === 0 ? (
                    <div className="w-full bg-amber-50 border border-amber-200 text-amber-700 text-xs sm:text-sm rounded-lg p-3 flex items-center gap-2">
                      <span className="text-base">⚠️</span>
                      <span className="font-medium">Nenhum orçamento ativo encontrado. Crie um orçamento primeiro em <strong>Novo Orçamento</strong>.</span>
                    </div>
                  ) : (
                    <select
                      value={selectedBudgetId}
                      onChange={(e) => handleBudgetIdChange(e.target.value)}
                      required
                      className="w-full bg-white border border-neutral-300 text-neutral-900 text-xs sm:text-sm rounded-lg p-2.5 sm:p-3 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                    >
                      <option value="">-- Selecione um Orçamento --</option>
                      {pending.pendingVisits.map(b => (
                        <option key={b.id} value={b.id}>
                          Orç. {formatBudgetNumber(b.number, b.id)} - {b.client_name}
                        </option>
                      ))}
                    </select>
                  )
                ) : (
                  pending.pendingInstalls.length === 0 ? (
                    <div className="w-full bg-amber-50 border border-amber-200 text-amber-700 text-xs sm:text-sm rounded-lg p-3 flex items-center gap-2">
                      <span className="text-base">⚠️</span>
                      <span className="font-medium">Nenhuma OS ativa encontrada. Aprove um orçamento para gerar uma Ordem de Serviço.</span>
                    </div>
                  ) : (
                    <select
                      value={selectedOrderId}
                      onChange={(e) => handleOrderIdChange(e.target.value)}
                      required
                      className="w-full bg-white border border-neutral-300 text-neutral-900 text-xs sm:text-sm rounded-lg p-2.5 sm:p-3 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                    >
                      <option value="">-- Selecione uma OS --</option>
                      {pending.pendingInstalls.map(o => (
                        <option key={o.id} value={o.id}>
                          OS {formatBudgetNumber(o.number, o.id)} - {o.client_name}
                        </option>
                      ))}
                    </select>
                  )
                )}
              </div>

              {/* Data e Horário */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">Data</label>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    required
                    className="w-full bg-white border border-neutral-300 text-neutral-900 text-xs sm:text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">Hora Início</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                    className="w-full bg-white border border-neutral-300 text-neutral-900 text-xs sm:text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">Hora Fim</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                    className="w-full bg-white border border-neutral-300 text-neutral-900 text-xs sm:text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                  />
                </div>
              </div>

              {/* Instalador / Equipe Responsável */}
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Instalador Responsável</label>
                <select
                  value={selectedTeamMemberId}
                  onChange={(e) => setSelectedTeamMemberId(e.target.value)}
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-xs sm:text-sm rounded-lg p-2.5 sm:p-3 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                >
                  <option value="">-- Selecione o membro da equipe --</option>
                  {team.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.role})</option>
                  ))}
                </select>
              </div>

              {/* Endereço */}
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Endereço do Local</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, Número, Bairro, Cidade..."
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-xs sm:text-sm rounded-lg p-2.5 sm:p-3 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                />
              </div>

              {/* Observações */}
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Observações (opcional)</label>
                <textarea
                  rows={2}
                  value={obs}
                  onChange={(e) => setObs(e.target.value)}
                  placeholder="Instruções ou detalhes adicionais..."
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-xs sm:text-sm rounded-lg p-2.5 sm:p-3 focus:ring-primary-500 focus:border-primary-500 shadow-sm resize-y"
                />
              </div>

              {/* Ações */}
              <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="w-full sm:flex-1 py-2.5 sm:py-3 px-4 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-xl hover:bg-neutral-50 transition-colors text-xs sm:text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-3 px-4 bg-primary-600 text-white font-medium rounded-xl hover:bg-primary-700 disabled:opacity-50 transition-colors shadow-sm text-sm flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <span>Agendando...</span>
                  ) : (
                    <>
                      <Plus size={18} />
                      <span>Criar Agendamento</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ErrorModal
        isOpen={Boolean(errorMessage)}
        title="Agenda - Erro"
        message={errorMessage || ''}
        onClose={() => setErrorMessage(null)}
      />

      {/* Modal de informação do evento (clique no card) */}
      {selectedEvent && (
        <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedEvent(null)}>
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full max-h-[85vh] overflow-y-auto p-6 relative animate-in fade-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setSelectedEvent(null)}
              className="absolute top-3 right-3 text-neutral-400 hover:text-neutral-600 transition-colors p-2 rounded-lg hover:bg-neutral-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div
                className="w-3 h-10 rounded-full shrink-0"
                style={{ backgroundColor: team.find(t => selectedEvent.team_member_ids?.includes(t.id))?.color || '#6366f1' }}
              />
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  {selectedEvent.event_type === 'INSTALL' ? '🛠️ Instalação' : '🔍 Visita Técnica'}
                </span>
                <h3 className="text-lg font-bold text-neutral-900 tracking-tight leading-tight">
                  {selectedEvent.event_type === 'INSTALL'
                    ? `OS ${formatBudgetNumber(selectedEvent.order_number, selectedEvent.order_id)}`
                    : `Orçamento ${formatBudgetNumber(selectedEvent.budget_number || selectedEvent.order_budget_number, selectedEvent.budget_id)}`}
                </h3>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-start gap-3 text-sm">
                <User size={16} className="text-neutral-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-0.5">Cliente</p>
                  <p className="font-semibold text-neutral-800">{selectedEvent.client_name}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-sm">
                <Clock size={16} className="text-neutral-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-0.5">Horário</p>
                  <p className="font-semibold text-neutral-800">
                    {new Date(selectedEvent.start_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} –{' '}
                    {new Date(selectedEvent.end_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-sm">
                <MapPin size={16} className="text-neutral-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-0.5">Endereço</p>
                  <p className="font-medium text-neutral-700">{selectedEvent.address || 'Não informado'}</p>
                </div>
              </div>
              {team.find(t => selectedEvent.team_member_ids?.includes(t.id)) && (
                <div className="flex items-start gap-3 text-sm">
                  <Info size={16} className="text-neutral-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-0.5">Responsável</p>
                    <p className="font-medium text-neutral-700">{team.find(t => selectedEvent.team_member_ids?.includes(t.id))?.name}</p>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setSelectedEvent(null)}
              className="mt-6 w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-sm font-semibold rounded-lg transition-colors"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
