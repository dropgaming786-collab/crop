import { put } from '@vercel/blob';
import { ensureSchema, getSql } from './_lib/db.js';
import { readJsonBody, setCorsHeaders } from './_lib/http.js';

export default async function handler(req, res) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    await ensureSchema();
    const sql = getSql();

    if (req.method === 'GET') {
      const rows = await sql`
        SELECT
          id,
          timestamp,
          crop,
          disease,
          class_name,
          scientific_name,
          confidence,
          severity_stage,
          compromised_area_pct,
          sector,
          frac_code,
          dosage,
          rei_hours,
          status,
          image_name,
          blob_url,
          inference_ms
        FROM agrivision_scans
        ORDER BY created_at DESC
        LIMIT 100
      `;
      return res.status(200).json({ ok: true, scans: rows });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const id = String(body.id || `#AG-${Math.floor(85000 + Math.random() * 14000)}`);
      const timestamp = String(
        body.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 19)
      );
      const crop = String(body.crop || 'Unknown');
      const disease = String(body.disease || 'Unknown');
      const className = body.class_name ? String(body.class_name) : null;
      const scientificName = body.scientific_name ? String(body.scientific_name) : null;
      const confidence = Number(body.confidence ?? 0);
      const severityStage = body.severity_stage ? String(body.severity_stage) : null;
      const compromisedPct = Number(body.compromised_area_pct ?? 0);
      const sector = body.sector ? String(body.sector) : null;
      const fracCode = body.frac_code ? String(body.frac_code) : null;
      const dosage = body.dosage ? String(body.dosage) : null;
      const reiHours = Number.parseInt(body.rei_hours ?? 0, 10) || 0;
      const status = String(body.status || 'Diagnosed');
      const imageName = body.image_name ? String(body.image_name) : 'specimen.jpg';
      const inferenceMs = body.inference_ms != null ? Number(body.inference_ms) : null;

      // Upload specimen thumbnail to Vercel Blob if BLOB_READ_WRITE_TOKEN is connected
      let blobUrl = null;
      if (process.env.BLOB_READ_WRITE_TOKEN && typeof body.image_data_url === 'string') {
        const match = body.image_data_url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          try {
            const contentType = match[1];
            const buffer = Buffer.from(match[2], 'base64');
            const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '');
            const ext = contentType.includes('png') ? 'png' : 'jpg';
            const blob = await put(`scans/${cleanId}_${Date.now()}.${ext}`, buffer, {
              access: 'public',
              contentType,
            });
            blobUrl = blob.url;
          } catch (blobErr) {
            console.warn('Vercel Blob upload skipped:', blobErr?.message);
          }
        }
      }

      await sql`
        INSERT INTO agrivision_scans (
          id, timestamp, crop, disease, class_name, scientific_name,
          confidence, severity_stage, compromised_area_pct, sector,
          frac_code, dosage, rei_hours, status, image_name, blob_url, inference_ms
        ) VALUES (
          ${id}, ${timestamp}, ${crop}, ${disease}, ${className}, ${scientificName},
          ${confidence}, ${severityStage}, ${compromisedPct}, ${sector},
          ${fracCode}, ${dosage}, ${reiHours}, ${status}, ${imageName}, ${blobUrl}, ${inferenceMs}
        )
        ON CONFLICT (id) DO UPDATE SET
          blob_url = COALESCE(EXCLUDED.blob_url, agrivision_scans.blob_url)
      `;

      return res.status(200).json({
        ok: true,
        id,
        blob_url: blobUrl,
      });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('/api/scans error:', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Internal server error' });
  }
}
