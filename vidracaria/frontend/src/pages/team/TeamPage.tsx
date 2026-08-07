import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { UserPlus, Edit2, UserMinus, Users } from 'lucide-react';
import { formatPhone } from '../../utils/formatters';

const COLORS = [
  '#3B82F6', // Blue
  '#10B981', // Green
  '#EF4444', // Red
  '#8B5CF6', // Purple
  '#F59E0B', // Orange
  '#EC4899', // Pink
  '#06B6D4'  // Cyan
];

export const TeamPage: React.FC = () => {
  const [members, setMembers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingMember, setEditingMember] = useState<any>(null);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    role: 'INSTALADOR',
    color: '#3B82F6'
  });

  const fetchTeam = useCallback(async () => {
    try {
      const res = await api.get('/team');
      setMembers(res.data);
    } catch (err: any) {
      alert('Erro ao carregar equipe: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeam();
  }, [fetchTeam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMember) {
        await api.put(`/team/${editingMember.id}`, formData);
      } else {
        await api.post('/team', formData);
      }
      setShowModal(false);
      fetchTeam();
    } catch (err: any) {
      alert('Erro ao salvar: ' + (err.response?.data?.error || err.message));
    }
  };

  const handleDeactivate = async (id: string) => {
    if (!confirm('Deseja realmente desativar este membro?')) return;
    try {
      await api.delete(`/team/${id}`);
      fetchTeam();
    } catch (err: any) {
      alert('Erro ao desativar: ' + err.message);
    }
  };

  const openModal = (member?: any) => {
    if (member) {
      setEditingMember(member);
      setFormData({
        name: member.name,
        phone: member.phone ? formatPhone(member.phone) : '',
        role: member.role,
        color: member.color
      });
    } else {
      setEditingMember(null);
      setFormData({ name: '', phone: '', role: 'INSTALADOR', color: '#3B82F6' });
    }
    setShowModal(true);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <Users className="text-primary-600" size={24} />
            Equipe
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Gerencie instaladores, medidores e vendedores</p>
        </div>
        <button 
          onClick={() => openModal()}
          className="bg-primary-600 hover:bg-primary-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2 text-sm"
        >
          <UserPlus size={18} />
          <span>Novo Membro</span>
        </button>
      </div>

      {isLoading ? (
        <div className="h-64 w-full flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map(member => (
            <div key={member.id} className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex items-start gap-4 hover:border-primary-200 transition-colors">
              <div 
                className="w-14 h-14 rounded-full flex items-center justify-center text-white text-xl font-bold shadow-sm shrink-0"
                style={{ backgroundColor: member.color }}
              >
                {member.name.substring(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-neutral-900 text-lg truncate">{member.name}</h3>
                <span className="inline-block mt-1 mb-2 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-neutral-100 text-neutral-600">
                  {member.role}
                </span>
                <p className="text-neutral-500 text-sm mb-4 truncate">{member.phone || 'Sem telefone'}</p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => openModal(member)}
                    className="flex-1 py-1.5 flex justify-center items-center gap-1.5 bg-neutral-50 hover:bg-primary-50 text-neutral-600 hover:text-primary-600 border border-neutral-200 hover:border-primary-200 rounded-md transition-colors text-xs font-medium"
                    title="Editar"
                  >
                    <Edit2 size={14} /> Editar
                  </button>
                  <button 
                    onClick={() => handleDeactivate(member.id)}
                    className="w-8 flex justify-center items-center bg-neutral-50 hover:bg-danger/10 text-neutral-400 hover:text-danger border border-neutral-200 hover:border-danger/20 rounded-md transition-colors"
                    title="Desativar"
                  >
                    <UserMinus size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {members.length === 0 && (
            <div className="col-span-full py-12 text-center bg-white rounded-xl border border-neutral-200 border-dashed">
              <Users size={48} className="mx-auto text-neutral-300 mb-4" />
              <p className="text-neutral-500">Nenhum membro cadastrado na equipe.</p>
            </div>
          )}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 border-b border-neutral-200">
              <h2 className="text-xl font-bold text-neutral-900">
                {editingMember ? 'Editar Membro' : 'Novo Membro da Equipe'}
              </h2>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <form id="team-form" onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Nome Completo</label>
                  <input 
                    type="text" 
                    required
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
                    placeholder="Ex: João Silva"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Telefone (WhatsApp)</label>
                  <input 
                    type="text" 
                    value={formData.phone}
                    onChange={e => setFormData({...formData, phone: formatPhone(e.target.value)})}
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
                    placeholder="(00) 00000-0000"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Função</label>
                  <select 
                    value={formData.role}
                    onChange={e => setFormData({...formData, role: e.target.value})}
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
                  >
                    <option value="VIDRACEIRO">Vidraceiro</option>
                    <option value="INSTALADOR">Instalador</option>
                    <option value="MEDIDOR">Medidor</option>
                    <option value="AUXILIAR">Auxiliar</option>
                    <option value="ADMINISTRATIVO">Administrativo</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-2">Cor de Identificação</label>
                  <div className="flex flex-wrap gap-3">
                    {COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setFormData({...formData, color: c})}
                        className={`w-8 h-8 rounded-full border-2 transition-transform ${formData.color === c ? 'border-neutral-900 scale-110 shadow-md' : 'border-transparent hover:scale-110'}`}
                        style={{ backgroundColor: c }}
                        title="Selecionar cor"
                        aria-label="Selecionar cor"
                      />
                    ))}
                  </div>
                </div>
              </form>
            </div>
            
            <div className="p-6 border-t border-neutral-100 bg-neutral-50 flex gap-3">
              <button 
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2.5 bg-white border border-neutral-200 text-neutral-700 rounded-lg font-medium hover:bg-neutral-50 transition-colors"
              >
                Cancelar
              </button>
              <button 
                type="submit"
                form="team-form"
                className="flex-1 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
