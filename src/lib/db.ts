import { PrismaClient } from "@prisma/client";
const g = globalThis as unknown as { prisma?: PrismaClient };
const url = process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL;
export const db = (g.prisma ??= new PrismaClient(url ? { datasources: { db: { url } } } : undefined));
