import knex from "knex";
import config from "../knexfile";
import { env } from "./env";
import { instalarEmpresaNoBanco } from "../shared/empresaNoBanco";

const environment = env.NODE_ENV || "development";
// Cada transação leva a empresa do contexto até o banco (app.company_id).
const db = instalarEmpresaNoBanco(knex(config[environment as keyof typeof config] || config.development));

export default db;
