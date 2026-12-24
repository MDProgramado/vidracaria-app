import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useClientStore } from '../stores/clientStore';
import { clientService, Client, ClientWorksite, Contact, Attachment } from '../services/clientService';
import { budgetService, Budget } from '../services/budgetService';

export type ClientTab = 'dados' | 'obras' | 'contatos' | 'anexos' | 'historico' | 'financeiro';

export function useClientDetail() {
  const { id } = useParams<{ id: string }>();
  const { currentClient, fetchClientById, updateClient: updateClientStore, isLoading, error, clearCurrentClient } = useClientStore();
  
  const [activeTab, setActiveTab] = useState<ClientTab>('dados');
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [worksites, setWorksites] = useState<ClientWorksite[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  useEffect(() => {
    if (id) {
      fetchClientById(id);
    }
    return () => clearCurrentClient();
  }, [id, fetchClientById, clearCurrentClient]);

  useEffect(() => {
    if (currentClient) {
      setWorksites(currentClient.worksites || []);
      setContacts(currentClient.contacts || []);
      setAttachments(currentClient.attachments || []);
    }
  }, [currentClient]);

  useEffect(() => {
    if (id) {
      budgetService.getByClient(id, 100)
        .then(res => setBudgets(Array.isArray(res) ? res : (res as any)?.data || []))
        .catch(() => setBudgets([]));
    }
  }, [id]);

  const updateClient = useCallback(async (data: Partial<Client>) => {
    if (!id) return;
    await updateClientStore(id, data);
  }, [id, updateClientStore]);

  const addWorksite = useCallback(async (data: Partial<ClientWorksite>) => {
    if (!id) return;
    try {
      const newWorksite = await clientService.createWorksite(id, data);
      setWorksites(prev => [...prev, newWorksite]);
    } catch (err: any) {
      alert(err.message || 'Erro ao adicionar obra');
    }
  }, [id]);

  const removeWorksite = useCallback((worksiteId: string) => {
    setWorksites(prev => prev.filter(w => w.id !== worksiteId));
  }, []);

  const addContact = useCallback(async (data: Partial<Contact>) => {
    if (!id) return;
    try {
      const newContact = await clientService.createContact(id, data);
      setContacts(prev => [...prev, newContact]);
    } catch (err: any) {
      alert(err.message || 'Erro ao adicionar contato');
    }
  }, [id]);

  const removeContact = useCallback((contactId: string) => {
    setContacts(prev => prev.filter(c => c.id !== contactId));
  }, []);

  const uploadAttachment = useCallback(async (file: File) => {
    if (!id) return;
    try {
      const newAttachment = await clientService.uploadAttachment(id, file);
      setAttachments(prev => [newAttachment, ...prev]);
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || 'Erro ao enviar anexo');
    }
  }, [id]);

  const removeAttachment = useCallback(async (attachmentId: string) => {
    try {
      await clientService.deleteAttachment(attachmentId);
      setAttachments(prev => prev.filter(a => a.id !== attachmentId));
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || 'Erro ao remover anexo');
    }
  }, []);

  return {
    id,
    client: currentClient,
    budgets,
    worksites,
    contacts,
    attachments,
    loading: isLoading,
    error,
    activeTab,
    setActiveTab,
    updateClient,
    addWorksite,
    removeWorksite,
    addContact,
    removeContact,
    uploadAttachment,
    removeAttachment
  };
}
