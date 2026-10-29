import { PrismaClient } from '@prisma/client';

/**
 * A single shared Prisma client for the whole process. Every
 * controller/service should import { prisma } from here rather than
 * constructing `new PrismaClient()` itself — Postgres connection pools
 * are expensive, and one per request (or per module, under hot reload)
 * quickly exhausts available connections.
 *
 * In development, `tsx watch` re-evaluates this module on every file
 * change, which would normally create a fresh PrismaClient (and a
 * fresh connection pool) on every reload. Stashing the instance on
 * `globalThis` survives the reload and keeps it a true singleton.
 */
declare global {
  // eslint-disable-next-line no-var
  var __prismaClient__: PrismaClient | undefined;
}

export const prisma: PrismaClient = globalThis.__prismaClient__ ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.__prismaClient__ = prisma;
}
