import { api } from './api';

export interface Client {
  id: string;
  name: string;
  phone: string;
  type: "PF" | "PJ";
  cpf_cnpj?: string;
  email?: string;
  billing_cep?: string;
  billing_street?: string;
  billing_number?: string;
  billing_complement?: string;
  billing_neighborhood?: string;
  billing_city?: string;
  billing_state?: string;
  created_at: string;
  updated_at: string;
}

export interface ClientWorksite {
  id: string;
  client_id: string;
  nickname: string;
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  contact_name?: string;
  contact_phone?: string;
  created_at: string;
}

export interface Contact {
  id: string;
  client_id: string;
  name: string;
  role?: string;
  phone?: string;
  email?: string;
  is_decision_maker: boolean;
  is_technical: boolean;
  created_at: string;
}

export interface Attachment {
  id: string;
  client_id: string;
  budget_id?: string;
  file_url: string;
  file_type: string;
  tag?: string;
  created_at: string;
}

export interface ClientDetails extends Client {
  worksites: ClientWorksite[];
  contacts: Contact[];
  attachments: Attachment[];
}

export interface ClientListResponse {
  data: Client[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }
}

export const clientService = {
  async getClients(params?: { search?: string; type?: string; status?: string; page?: number; limit?: number }): Promise<ClientListResponse> {
    const response = await api.get('/clients', { params });
    return response.data;
  },

  async getClientById(id: string): Promise<ClientDetails> {
    const response = await api.get(`/clients/${id}`);
    return response.data;
  },

  async createClient(data: Partial<Client> & { privacy_accepted?: boolean }): Promise<Client> {
    const response = await api.post('/clients', data);
    return response.data;
  },

  async updateClient(id: string, data: Partial<Client>): Promise<Client> {
    const response = await api.put(`/clients/${id}`, data);
    return response.data;
  },

  async deleteClient(id: string): Promise<void> {
    await api.delete(`/clients/${id}`);
  },

  async createWorksite(clientId: string, data: Partial<ClientWorksite>): Promise<ClientWorksite> {
    const response = await api.post(`/clients/${clientId}/worksites`, data);
    return response.data;
  },

  async createContact(clientId: string, data: Partial<Contact>): Promise<Contact> {
    const response = await api.post(`/clients/${clientId}/contacts`, data);
    return response.data;
  },

  async uploadAttachment(clientId: string, file: File, tag?: string): Promise<Attachment> {
    const formData = new FormData();
    formData.append('file', file);
    if (tag) formData.append('tag', tag);
    const response = await api.post(`/clients/${clientId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },

  async getAttachments(clientId: string): Promise<Attachment[]> {
    const response = await api.get(`/clients/${clientId}/attachments`);
    return response.data;
  },

  async deleteAttachment(attachmentId: string): Promise<void> {
    await api.delete(`/clients/attachments/${attachmentId}`);
  }
};
