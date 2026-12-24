import React, { useEffect, useState } from 'react';
import { Shield, Edit2, Trash2, Plus, Users, X, CheckCircle, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('VENDEDOR');
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await api.get('/users');
      setUsers(response.data);
    } catch (error: any) {
      console.error('Erro ao buscar usuários', error);
      setFeedback({ type: 'error', message: 'Erro ao carregar lista de usuários.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setRole('VENDEDOR');
    setEditingUserId(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowCreateModal(true);
  };

  const openEditModal = (user: any) => {
    setEditingUserId(user.id);
    setName(user.name);
    setEmail(user.email);
    setRole(user.role);
    setPassword('');
    setConfirmPassword('');
    setShowCreateModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!name.trim()) {
      alert('Informe o nome do usuário.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      alert('Informe um e-mail válido.');
      return;
    }

    if (!editingUserId) {
      if (!password || password.length < 6) {
        alert('A senha deve ter no mínimo 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        alert('As senhas não coincidem.');
        return;
      }
    } else {
      if (password && password.length < 6) {
        alert('A nova senha deve ter no mínimo 6 caracteres.');
        return;
      }
      if (password && password !== confirmPassword) {
        alert('As senhas não coincidem.');
        return;
      }
    }

    try {
      setSubmitting(true);
      if (editingUserId) {
        const payload: any = { name, email, role };
        if (password) payload.password = password;
        await api.put(`/users/${editingUserId}`, payload);
        setFeedback({ type: 'success', message: 'Usuário atualizado com sucesso!' });
      } else {
        await api.post('/users', { name, email, password, role });
        setFeedback({ type: 'success', message: 'Usuário criado com sucesso!' });
      }

      setShowCreateModal(false);
      resetForm();
      fetchUsers();
    } catch (err: any) {
      if (err.response?.status === 409) {
        alert('E-mail já está em uso por outro usuário.');
      } else {
        alert(err.response?.data?.error || err.message || 'Erro ao salvar usuário.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async (id: string, userName: string) => {
    if (confirm(`Tem certeza que deseja excluir o usuário "${userName}"?`)) {
      try {
        await api.delete(`/users/${id}`);
        setFeedback({ type: 'success', message: 'Usuário excluído com sucesso!' });
        fetchUsers();
      } catch (err: any) {
        alert(err.response?.data?.error || err.message || 'Erro ao excluir usuário.');
      }
    }
  };

  const getRoleBadgeColor = (userRole: string) => {
    switch (userRole) {
      case 'ADMIN': return 'bg-purple-50 text-purple-700 border-purple-100';
      case 'GERENTE': return 'bg-blue-50 text-blue-700 border-blue-100';
      case 'VENDEDOR': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
      case 'INSTALADOR': return 'bg-amber-50 text-amber-700 border-amber-100';
      default: return 'bg-neutral-50 text-neutral-700 border-neutral-100';
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <Users className="text-primary-600" size={24} />
            Usuários do Sistema
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Gerencie os acessos, permissões e papéis dos colaboradores.</p>
        </div>
        <button 
          onClick={openCreateModal}
          className="bg-primary-600 hover:bg-primary-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2 text-sm"
        >
          <Plus size={18} />
          Novo Usuário
        </button>
      </div>

      {feedback && (
        <div className={`p-4 rounded-xl border flex items-center gap-3 text-sm font-medium ${
          feedback.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'
        }`}>
          {feedback.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="h-64 w-full flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr className="text-neutral-500 text-xs uppercase tracking-wider">
                    <th className="px-6 py-4 font-semibold">Nome</th>
                    <th className="px-6 py-4 font-semibold">Email</th>
                    <th className="px-6 py-4 font-semibold">Papel (Role)</th>
                    <th className="px-6 py-4 font-semibold text-center">Status</th>
                    <th className="px-6 py-4 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center text-primary-600 font-bold border border-primary-100">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-neutral-900">{user.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-600">{user.email}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider font-bold border ${getRoleBadgeColor(user.role)}`}>
                          <Shield size={12} />
                          {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider font-bold bg-success/10 text-success">
                          Ativo
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex justify-end gap-1.5">
                          <button 
                            onClick={() => openEditModal(user)}
                            className="p-2 text-neutral-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                            title="Editar usuário"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDeleteUser(user.id, user.name)}
                            className="p-2 text-neutral-400 hover:text-danger hover:bg-danger/10 rounded-lg transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                            title="Excluir usuário"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-neutral-500">
                        Nenhum usuário encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="block md:hidden divide-y divide-neutral-100">
              {users.map((user) => (
                <div key={user.id} className="p-4 space-y-3 bg-white">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center text-primary-600 font-bold border border-primary-100 shrink-0">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-neutral-900 text-sm">{user.name}</h4>
                        <p className="text-xs text-neutral-500 truncate">{user.email}</p>
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold border ${getRoleBadgeColor(user.role)}`}>
                      <Shield size={10} />
                      {user.role}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex justify-end gap-2">
                    <button 
                      onClick={() => openEditModal(user)}
                      className="px-3 py-1.5 text-xs font-semibold text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 flex items-center gap-1 min-h-[38px]"
                    >
                      <Edit2 size={14} /> Editar
                    </button>
                    <button 
                      onClick={() => handleDeleteUser(user.id, user.name)}
                      className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 rounded-lg hover:bg-red-100 flex items-center gap-1 min-h-[38px]"
                    >
                      <Trash2 size={14} /> Excluir
                    </button>
                  </div>
                </div>
              ))}
              {users.length === 0 && (
                <div className="p-8 text-center text-neutral-500 text-sm">
                  Nenhum usuário encontrado.
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Modal de Criação / Edição de Usuário */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto flex flex-col">
            <div className="flex justify-between items-center p-6 border-b border-neutral-100">
              <div>
                <h2 className="text-xl font-bold text-neutral-900 tracking-tight">
                  {editingUserId ? 'Editar Usuário' : 'Novo Usuário do Sistema'}
                </h2>
                <p className="text-sm text-neutral-500 mt-0.5">Preencha as credenciais e permissões.</p>
              </div>
              <button onClick={() => setShowCreateModal(false)} className="text-neutral-400 hover:text-neutral-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Nome Completo</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">E-mail de Acesso</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="exemplo@vidracaria.com"
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Função / Papel (Role)</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                >
                  <option value="ADMIN">Administrador (ADMIN)</option>
                  <option value="GERENTE">Gerente (GERENTE)</option>
                  <option value="VENDEDOR">Vendedor (VENDEDOR)</option>
                  <option value="INSTALADOR">Instalador (INSTALADOR)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  {editingUserId ? 'Nova Senha (opcional)' : 'Senha de Acesso'}
                </label>
                <input
                  type="password"
                  required={!editingUserId}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={editingUserId ? 'Deixe em branco para não alterar' : 'Mínimo de 6 caracteres'}
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Confirmar Senha</label>
                <input
                  type="password"
                  required={!editingUserId && Boolean(password)}
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2.5 px-4 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-lg hover:bg-neutral-50 transition-colors text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors shadow-sm text-sm"
                >
                  {submitting ? 'Salvando...' : editingUserId ? 'Salvar Alterações' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
