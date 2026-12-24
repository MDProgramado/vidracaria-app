import knex from "knex";
import config from "../knexfile";
import { env } from "./env";

const environment = env.NODE_ENV || "development";
const db = knex(config[environment as keyof typeof config] || config.development);

export default db;
