import type { Knex } from "knex";
import bcrypt from "bcrypt";
import { naEmpresaModelo } from "../data/empresaModelo";

/**
 * Seed: Usuário administrador padrão
 * SEC-001: Senha hashada com bcrypt (12 rounds conforme governança)
 * ANTI-017: NUNCA armazenar senha em texto plano
 */
export async function seed(knex: Knex): Promise<void> {
  // Verificar se admin já existe para evitar duplicatas
  const existing = await knex("users")
    .where({ email: "admin@vidracaria.com" })
    .first();

  if (existing) {
    return;
  }

  const BCRYPT_ROUNDS = 12;
  const passwordHash = await bcrypt.hash("admin123", BCRYPT_ROUNDS);

  await knex("users").insert(naEmpresaModelo({
    name: "Administrador",
    email: "admin@vidracaria.com",
    password_hash: passwordHash,
    role: "ADMIN",
  }));
}
