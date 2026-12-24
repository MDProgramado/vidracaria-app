import type { Knex } from "knex";
import dotenv from "dotenv";
import path from "path";
import { maskDatabaseUrl } from "./shared/maskDatabaseUrl";

// Carrega o .env da raiz do backend (um nível acima de src/)
dotenv.config({ path: path.resolve(__dirname, "../.env") });

console.log("DATABASE_URL usada pelo Knex:", maskDatabaseUrl(process.env.DATABASE_URL));

const isSqliteDev = process.env.DATABASE_URL?.startsWith("sqlite");

const config: { [key: string]: Knex.Config } = {
  development: isSqliteDev
    ? {
        client: "sqlite3",
        connection: {
          filename: process.env.DATABASE_URL
            ? process.env.DATABASE_URL.replace("sqlite3://", "").replace("sqlite://", "")
            : "./src/dev.sqlite3",
        },
        useNullAsDefault: true,
        pool: {
          min: 2,
          max: 10,
        },
        migrations: {
          tableName: "knex_migrations",
          directory: "./database/migrations",
          extension: "ts",
        },
        seeds: {
          directory: "./database/seeds",
          extension: "ts",
        },
      }
    : {
        client: "pg",
        connection: process.env.DATABASE_URL,
        pool: {
          min: 2,
          max: 10,
        },
        migrations: {
          tableName: "knex_migrations",
          directory: "./database/migrations",
          extension: "ts",
        },
        seeds: {
          directory: "./database/seeds",
          extension: "ts",
        },
      },
  staging: {
    client: "pg",
    connection: process.env.DATABASE_URL,
    pool: {
      min: 2,
      max: 10,
    },
    migrations: {
      tableName: "knex_migrations",
      directory: "./database/migrations",
      extension: "ts",
    },
    seeds: {
      directory: "./database/seeds",
      extension: "ts",
    },
  },
  production: {
    client: "pg",
    connection: process.env.DATABASE_URL,
    pool: {
      min: 2,
      max: 20,
    },
    migrations: {
      tableName: "knex_migrations",
      directory: "./database/migrations",
      extension: "ts",
    },
    seeds: {
      directory: "./database/seeds",
      extension: "ts",
    },
  },
  test: {
    client: "pg",
    connection: process.env.TEST_DATABASE_URL,
    pool: {
      min: 2,
      max: 10,
    },
    migrations: {
      tableName: "knex_migrations",
      directory: "./database/migrations",
      extension: "ts",
    },
    seeds: {
      directory: "./database/seeds",
      extension: "ts",
    },
  },
};

export default config;
