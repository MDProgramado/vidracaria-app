import db from "../../config/database";
import { CreateClientDTO, UpdateClientDTO, CreateWorksiteDTO, CreateContactDTO } from "./clients.schema";
import { encrypt, decrypt } from "../../shared/encryption";
import { storage } from "../../shared/storage";

function formatClientOutput(client: any): any {
  if (!client) return client;
  if (client.cpf_cnpj) {
    client.cpf_cnpj = decrypt(client.cpf_cnpj);
  }
  return client;
}

export class ClientsService {
  async getClients(query: { search?: string; type?: string; status?: string; page?: number; limit?: number }) {
    const pageNum = Math.max(1, Number(query.page) || 1);
    const limitNum = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const { search, type, status } = query;
    const offset = (pageNum - 1) * limitNum;

    let qb = db("clients");

    if (status === "deleted") {
      qb = qb.whereNotNull("deleted_at");
    } else if (status === "all") {
      // no filter
    } else {
      // default: active only
      qb = qb.whereNull("deleted_at");
    }

    if (type) {
      qb = qb.where("type", type);
    }

    const hasCodeCol = await db.schema.hasColumn("clients", "code");

    if (search) {
      const escapedSearch = search.replace(/[%_]/g, '\\$&');
      const cleanCode = search.replace(/\D/g, '');
      const parsedCode = cleanCode ? parseInt(cleanCode, 10) : null;
      // "code" é INTEGER no Postgres (int4) e os códigos são sequenciais pequenos.
      // Evita overflow ao buscar por telefones/CPF com muitos dígitos.
      const codeInRange = parsedCode !== null && !isNaN(parsedCode) && parsedCode <= 2147483647;

      qb = qb.where(function() {
        this.where("name", "ilike", `%${escapedSearch}%`)
            .orWhere("phone", "ilike", `%${escapedSearch}%`)
            .orWhere("cpf_cnpj", "ilike", `%${escapedSearch}%`);
        if (hasCodeCol && codeInRange) {
          this.orWhere("code", parsedCode);
        }
      });
    }

    const [countResult] = await qb.clone().count("id as total");
    const total = parseInt(countResult.total as string, 10);

    const data = await qb.select("*").orderBy("created_at", "desc").limit(limitNum).offset(offset);
    const formattedData = data.map((client: any) => formatClientOutput(client));

    return {
      data: formattedData,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      }
    };
  }

  async getClientById(id: string) {
    const client = await db("clients").where({ id }).whereNull("deleted_at").first();
    if (!client) throw new Error("Cliente não encontrado");

    formatClientOutput(client);

    const worksites = await db("client_worksites").where({ client_id: id }).whereNull("deleted_at");
    const contacts = await db("contacts").where({ client_id: id }).whereNull("deleted_at");
    const attachments = await db("attachments").where({ client_id: id }).whereNull("deleted_at");

    return { ...client, worksites, contacts, attachments };
  }

  async createClient(data: CreateClientDTO, ipAddress: string) {
    // Check unique phone — including soft-deleted to avoid constraint violations
    const existingActive = await db("clients").where({ phone: data.phone }).whereNull("deleted_at").first();
    if (existingActive) {
      throw new Error("Telefone já cadastrado em outro cliente ativo");
    }
    const existingDeleted = await db("clients").where({ phone: data.phone }).whereNotNull("deleted_at").first();
    if (existingDeleted) {
      // Reactivate the soft-deleted client instead of creating a duplicate
      const { privacy_accepted, ...clientData } = data;
      const updatePayload: any = { ...clientData, deleted_at: null, updated_at: db.fn.now() };
      if (updatePayload.cpf_cnpj) {
        updatePayload.cpf_cnpj = encrypt(updatePayload.cpf_cnpj);
      }
      const [reactivated] = await db("clients")
        .where({ id: existingDeleted.id })
        .update(updatePayload)
        .returning("*");
      if (privacy_accepted) {
        await db("consents").insert({
          client_id: reactivated.id,
          type: 'PRIVACY_POLICY',
          ip_address: ipAddress
        });
      }
      return formatClientOutput(reactivated);
    }

    const { privacy_accepted, ...clientData } = data;

    if (clientData.cpf_cnpj) {
      clientData.cpf_cnpj = encrypt(clientData.cpf_cnpj);
    }

    // Auto-generate sequential client code
    const hasCodeCol = await db.schema.hasColumn("clients", "code");
    let insertData: any = { ...clientData };

    if (hasCodeCol) {
      const maxRow = await db('clients').max('code as max_code').first();
      const code = (Number(maxRow?.max_code) || 0) + 1;
      insertData.code = code;
    }

    const [client] = await db("clients").insert(insertData).returning("*");
    
    if (privacy_accepted) {
      await db("consents").insert({
        client_id: client.id,
        type: 'PRIVACY_POLICY',
        ip_address: ipAddress
      });
    }

    return formatClientOutput(client);
  }

  async updateClient(id: string, data: UpdateClientDTO) {
    if (data.phone) {
      const existing = await db("clients")
        .where({ phone: data.phone })
        .whereNot({ id })
        .whereNull("deleted_at")
        .first();
      
      if (existing) {
        throw new Error("Telefone já cadastrado em outro cliente");
      }
    }

    const updatePayload: any = { ...data };
    if (updatePayload.cpf_cnpj) {
      updatePayload.cpf_cnpj = encrypt(updatePayload.cpf_cnpj);
    }

    const [client] = await db("clients")
      .where({ id })
      .whereNull("deleted_at")
      .update({ ...updatePayload, updated_at: db.fn.now() })
      .returning("*");

    if (!client) throw new Error("Cliente não encontrado");
    return formatClientOutput(client);
  }

  async deleteClient(id: string) {
    const activeOrder = await db("work_orders")
      .join("budgets", "work_orders.budget_id", "budgets.id")
      .where("budgets.client_id", id)
      .whereNot("work_orders.status", "FINALIZADO")
      .whereNull("work_orders.deleted_at")
      .first();

    if (activeOrder) {
      const error: any = new Error("Cliente possui ordens de serviço pendentes.");
      error.statusCode = 409;
      throw error;
    }

    const [client] = await db("clients")
      .where({ id })
      .whereNull("deleted_at")
      .update({ deleted_at: db.fn.now(), updated_at: db.fn.now() })
      .returning("*");
      
    if (!client) throw new Error("Cliente não encontrado");

    await db("client_worksites").where({ client_id: id }).update({ deleted_at: db.fn.now() });
    await db("contacts").where({ client_id: id }).update({ deleted_at: db.fn.now() });
    await db("attachments").where({ client_id: id }).update({ deleted_at: db.fn.now() });

    return { success: true };
  }

  async createWorksite(clientId: string, data: CreateWorksiteDTO) {
    const [worksite] = await db("client_worksites").insert({ ...data, client_id: clientId }).returning("*");
    return worksite;
  }

  async createContact(clientId: string, data: CreateContactDTO) {
    const [contact] = await db("contacts").insert({ ...data, client_id: clientId }).returning("*");
    return contact;
  }

  async uploadAttachment(clientId: string, file: any, tag?: string) {
    const client = await db("clients").where({ id: clientId }).whereNull("deleted_at").first();
    if (!client) throw new Error("Cliente não encontrado");

    const fileUrl = await storage.saveFile(file);

    const [attachment] = await db("attachments")
      .insert({
        client_id: clientId,
        file_url: fileUrl,
        file_type: file.mimetype,
        tag: tag || file.originalname
      })
      .returning("*");

    return attachment;
  }

  async getAttachments(clientId: string) {
    return await db("attachments").where({ client_id: clientId }).whereNull("deleted_at").orderBy("created_at", "desc");
  }

  async deleteAttachment(attachmentId: string) {
    const [attachment] = await db("attachments")
      .where({ id: attachmentId })
      .update({ deleted_at: db.fn.now() })
      .returning("*");

    if (!attachment) throw new Error("Anexo não encontrado");
    return { success: true };
  }
}

export const clientsService = new ClientsService();
