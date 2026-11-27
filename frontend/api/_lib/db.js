import { neon } from '@neondatabase/serverless';

let schemaPromise = null;

export function getDatabaseUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
}

export function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL or POSTGRES_URL environment variable is not configured.');
  }
  return neon(url);
}

export async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS agrivision_scans (
          id TEXT PRIMARY KEY,
          timestamp TEXT NOT NULL,
          crop TEXT NOT NULL,
          disease TEXT NOT NULL,
          class_name TEXT,
          scientific_name TEXT,
          confidence DOUBLE PRECISION NOT NULL,
          severity_stage TEXT,
          compromised_area_pct DOUBLE PRECISION DEFAULT 0,
          sector TEXT,
          frac_code TEXT,
          dosage TEXT,
          rei_hours INTEGER DEFAULT 0,
          status TEXT DEFAULT 'Diagnosed',
          image_name TEXT,
          blob_url TEXT,
          inference_ms DOUBLE PRECISION,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `;
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}
