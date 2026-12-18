import { getDatabaseUrl, getSql } from './_lib/db.js';
import { setCorsHeaders } from './_lib/http.js';

export default async function handler(req, res) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const nvidiaConfigured = Boolean(process.env.NVIDIA_API_KEY);
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_AI_STUDIO_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env['GOOGLE AI STUDIO API KEY']
  );
  const blobConfigured = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  const dbConfigured = Boolean(getDatabaseUrl());

  let dbConnected = false;
  let dbError = null;

  if (dbConfigured) {
    try {
      const sql = getSql();
      await sql`SELECT 1 AS ok`;
      dbConnected = true;
    } catch (err) {
      dbError = err?.message || 'Database check failed';
    }
  }

  return res.status(200).json({
    status: 'ok',
    platform: 'vercel',
    services: {
      neon_postgres: dbConnected ? 'connected' : dbConfigured ? 'error' : 'not_configured',
      vercel_blob: blobConfigured ? 'configured' : 'not_configured',
      nvidia_nim: nvidiaConfigured ? 'configured' : 'not_configured',
      gemini_ai: geminiConfigured ? 'configured' : 'not_configured',
      ai_agronomist: nvidiaConfigured || geminiConfigured ? 'configured' : 'not_configured',
    },
    db_error: dbError,
  });
}
