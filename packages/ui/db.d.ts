export type OniyaDbDriver =
  | "memory"
  | "sqlite"
  | "turso"
  | "mongodb"
  | "postgres"
  | "d1"
  | "upstash";

export interface OniyaDbConfig {
  driver?: OniyaDbDriver;
  url?: string;
  token?: string;
  dbName?: string;
  d1?: unknown;
}

export interface OniyaCollection<T extends Record<string, unknown> = Record<string, unknown>> {
  list(query?: Record<string, unknown>): Promise<T[]>;
  get(id: string, opts?: { include?: string }): Promise<T | null>;
  search(q: string, opts?: Record<string, unknown>): Promise<T[]>;
  ensureIndex(field: string): Promise<void>;
  insert(doc: Partial<T>): Promise<T>;
  update(id: string, patch: Partial<T>): Promise<T | null>;
  remove(id: string): Promise<boolean>;
  count(query?: Record<string, unknown>): Promise<number>;
  clear(): Promise<void>;
}

export interface OniyaDB {
  readonly driver: OniyaDbDriver;
  collection<T extends Record<string, unknown> = Record<string, unknown>>(name: string): OniyaCollection<T>;
  query(sql: string, params?: unknown[]): Promise<unknown>;
  client(): Promise<unknown>;
  close(): Promise<void>;
}

export function createDB(config?: OniyaDbConfig): OniyaDB;
