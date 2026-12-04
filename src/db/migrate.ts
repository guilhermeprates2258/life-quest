/* Applies the SQL migrations in ./drizzle. Usage: DATABASE_URL=... npm run db:migrate
   On Vercel + Neon the direct (unpooled) connection is used when available: schema changes should not go through
   the connection pooler. */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const pool = new Pool({ connectionString: url });
await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
await pool.end();
console.log("migrations applied");
