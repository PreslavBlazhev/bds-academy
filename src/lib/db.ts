import "server-only";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const client = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
  return client;
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

let pragmasApplied = false;
/** SQLite: WAL и foreign keys. Извиква се лениво при първата заявка от услугите. */
export async function ensureSqlitePragmas() {
  if (pragmasApplied) return;
  pragmasApplied = true;
  try {
    await db.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
    await db.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
    await db.$queryRawUnsafe("PRAGMA foreign_keys = ON;");
  } catch {
    pragmasApplied = false;
  }
}
