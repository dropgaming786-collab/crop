import { readJsonBody, setCorsHeaders } from './_lib/http.js';

function buildAgronomistPrompt(diagnosis, acres, question) {
  return [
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
    question
      ? `\nFarmer Question: "${question}"`
      : '\nTask: Verify visually whether the leaf shows disease lesions or healthy foliage, and give clear immediate field steps.',
    '',
    'Rules:',
    '- Keep response under 220 words total.',
    '- Include two clean sections: "English Field Advisory" (bullet points) and "اردو زرعی مشورہ" (short practical Urdu bullets).',
    '- If confidence is < 75%, advise visual inspection before buying chemical sprays.',
  ].join('\n');
}

async function queryNvidiaNim({ apiKey, promptText, imageDataUrl }) {
  const models = ['nvidia/nemotron-3.5-super-vl-120b-a12b', 'nvidia/cosmos-reason2-8b'];
  let lastError = 'NVIDIA NIM request failed';
  let lastStatus = 502;

  const content = [{ type: 'text', text: promptText }];
  if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(imageDataUrl)) {
    content.push({ type: 'image_url', image_url: { url: imageDataUrl } });
  }

  for (const modelName of models) {
    const upstream = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content }],
        temperature: 0.25,
        max_tokens: 1500,
      }),
    });

    const data = await upstream.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (upstream.ok && reply) {
      return { ok: true, provider: 'NVIDIA NIM Vision', model: modelName, advisory: reply };
    }

    lastStatus = upstream.status || 502;
    lastError = data?.error?.message || data?.detail || lastError;
    if (![404, 429, 500, 502, 503].includes(lastStatus)) break;
  }

  return { ok: false, status: lastStatus, error: lastError };
}

async function queryGemini({ apiKey, promptText, imageDataUrl }) {
  const parts = [{ text: promptText }];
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

      return { ok: true, provider: 'Google Gemini', model: modelName, advisory: reply };
    }

    lastStatus = upstream.status;
    lastError = data?.error?.message || lastError;
    if (![404, 429, 500, 503].includes(upstream.status)) break;
  }

  return { ok: false, status: lastStatus, error: lastError };
}

export default async function handler(req, res) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const nvidiaKey = process.env.NVIDIA_API_KEY;
  const geminiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_AI_STUDIO_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env['GOOGLE AI STUDIO API KEY'];

  if (!nvidiaKey && !geminiKey) {
    return res.status(503).json({
      ok: false,
      error: 'Neither NVIDIA_API_KEY nor GEMINI_API_KEY is configured on this server.',
    });
  }

  try {
    const body = await readJsonBody(req);
    const diagnosis = body.diagnosis || {};
    const question = String(body.question || '').trim();
    const acres = Number(body.acres || 2);
    const imageDataUrl = typeof body.image_data_url === 'string' ? body.image_data_url : '';
    const promptText = buildAgronomistPrompt(diagnosis, acres, question);

    const attempts = [];
    if (nvidiaKey) {
      attempts.push(() => queryNvidiaNim({ apiKey: nvidiaKey, promptText, imageDataUrl }));
    }
    if (geminiKey) {
      attempts.push(() => queryGemini({ apiKey: geminiKey, promptText, imageDataUrl }));
    }

    let lastFailure = { status: 502, error: 'AI Agronomist request failed' };
    for (const attempt of attempts) {
      const result = await attempt();
      if (result.ok) {
        return res.status(200).json(result);
      }
      lastFailure = result;
    }

    return res.status(lastFailure.status || 502).json({
      ok: false,
      error: lastFailure.error,
    });
  } catch (err) {
    console.error('/api/ai-advisory error:', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Failed to consult AI Agronomist' });
  }
}
