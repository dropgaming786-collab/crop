import { readJsonBody, setCorsHeaders } from './_lib/http.js';

export default async function handler(req, res) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_AI_STUDIO_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env['GOOGLE AI STUDIO API KEY'];
  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      error: 'Google AI Studio API key is not configured on this server.',
    });
  }

  try {
    const body = await readJsonBody(req);
    const diagnosis = body.diagnosis || {};
    const question = String(body.question || '').trim();
    const acres = Number(body.acres || 2);
    const imageDataUrl = typeof body.image_data_url === 'string' ? body.image_data_url : '';

    const parts = [];
    const promptText = [
      'You are AgriVision AI Chief Agronomist for Pakistani farmers.',
      'Provide a concise, practical second-opinion & field advisory based on the ONNX leaf scan and (if attached) the leaf photo itself.',
      '',
      'ONNX Model Scan Summary:',
      `- Crop: ${diagnosis.crop || 'Unknown'}`,
      `- Predicted Disease/Condition: ${diagnosis.disease || 'Unknown'}`,
      `- Confidence: ${diagnosis.confidence_pct || 'N/A'}`,
      `- Severity Stage: ${diagnosis.severity_stage || 'N/A'}`,
      `- Healthy Flag: ${diagnosis.is_healthy ? 'Healthy' : 'Infected / Uncertain'}`,
      `- Farm Area: ${acres} Acres`,
      question ? `\nFarmer Question: "${question}"` : '\nTask: Verify visually whether the leaf shows disease lesions or healthy foliage, and give clear immediate field steps.',
      '',
      'Rules:',
      '- Keep response under 220 words total.',
      '- Include two clean sections: "English Field Advisory" (bullet points) and "اردو زرعی مشورہ" (short practical Urdu bullets).',
      '- If confidence is < 75%, advise visual inspection before buying chemical sprays.',
    ].join('\n');

    parts.push({ text: promptText });

    const imgMatch = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (imgMatch) {
      parts.push({
        inlineData: {
          mimeType: imgMatch[1],
          data: imgMatch[2],
        },
      });
    }

    const candidateModels = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-flash-latest'];
    let lastError = 'Gemini API request failed';
    let lastStatus = 502;

    for (const modelName of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;

      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1500,
          },
        }),
      });

      const data = await upstream.json();
      if (upstream.ok) {
        const reply =
          data?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || '')
            .join('\n')
            .trim() || 'No advisory returned.';

        return res.status(200).json({
          ok: true,
          model: modelName,
          advisory: reply,
        });
      }

      lastStatus = upstream.status;
      lastError = data?.error?.message || lastError;
      if (![404, 429, 500, 503].includes(upstream.status)) {
        break;
      }
    }

    return res.status(lastStatus).json({
      ok: false,
      error: lastError,
    });
  } catch (err) {
    console.error('/api/ai-advisory error:', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Failed to consult Gemini AI' });
  }
}
