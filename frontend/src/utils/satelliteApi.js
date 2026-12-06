/**
 * Free Satellite, Sentinel-2 STAC & Agro-Weather API Utilities
 * Zero API keys required:
 * - Esri World Imagery & EOX Sentinel-2 Cloudless (map tiles)
 * - OpenStreetMap Nominatim (geocoding)
 * - Element84 Earth Search STAC v1 (Sentinel-2 L2A scenes)
 * - Open-Meteo (real-time spray wind/temperature/rain)
 */

const EARTH_RADIUS_M = 6378137;

/**
 * Geodesic polygon area in square meters using spherical excess formula (WGS84).
 */
export function calculatePolygonAreaSqMeters(points = []) {
  if (!Array.isArray(points) || points.length < 3) return 0;
  const rad = Math.PI / 180;
  let area = 0;
  const len = points.length;
  for (let i = 0; i < len; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % len];
    const lon1 = p1.lng * rad;
    const lat1 = p1.lat * rad;
    const lon2 = p2.lng * rad;
    const lat2 = p2.lat * rad;
    area += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.abs((area * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function convertSqMetersToUnits(sqMeters) {
  const safe = Math.max(0, Number(sqMeters) || 0);
  const acres = safe / 4046.8564224;
  const hectares = safe / 10000;
  const kanals = safe / 505.857;
  const marlas = safe / 25.29285;
  return {
    sqMeters: Math.round(safe),
    acres: Math.round(acres * 100) / 100,
    hectares: Math.round(hectares * 100) / 100,
    kanals: Math.round(kanals * 10) / 10,
    marlas: Math.round(marlas * 10) / 10,
  };
}

export async function searchFarmLocation(query) {
  const q = String(query || '').trim();
  if (!q) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('Location search failed.');
  const rows = await res.json();
  return (rows || []).map((r) => ({
    name: r.display_name,
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
  }));
}

/**
 * Queries free Element84 Earth Search STAC API for latest Sentinel-2 L2A scenes over coordinates.
 */
export async function fetchLatestSentinelScene(lat, lng) {
  const delta = 0.02;
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta];
  const res = await fetch('https://earth-search.aws.element84.com/v1/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      collections: ['sentinel-2-l2a'],
      bbox,
      limit: 3,
      query: {
        'eo:cloud_cover': { lt: 45 },
      },
      sortby: [{ field: 'properties.datetime', direction: 'desc' }],
    }),
  });
  if (!res.ok) {
    throw new Error(`Sentinel-2 STAC API returned ${res.status}`);
  }
  const data = await res.json();
  const feat = data?.features?.[0];
  if (!feat) {
    return null;
  }
  const p = feat.properties || {};
  const assets = feat.assets || {};
  return {
    id: feat.id,
    datetime: p.datetime ? p.datetime.slice(0, 10) : 'Recent',
    cloudCover: typeof p['eo:cloud_cover'] === 'number' ? Math.round(p['eo:cloud_cover'] * 10) / 10 : null,
    platform: p.platform || 'Sentinel-2',
    mgrsTile: p['mgrs:utm_zone']
      ? `${p['mgrs:utm_zone']}${p['mgrs:latitude_band'] || ''}${p['mgrs:grid_square'] || ''}`
      : p['s2:mgrs_tile'] || 'L2A',
    thumbnailUrl: assets.thumbnail?.href || assets.rendered_preview?.href || null,
    ndviAvailable: Boolean(assets.red && assets.nir),
  };
}

/**
 * Queries free Open-Meteo API for current spray wind, temperature, humidity & rain.
 */
export async function fetchSprayWeather(lat, lng) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(
    4
  )}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Weather API unavailable');
  const data = await res.json();
  const c = data?.current || {};
  const wind = Number(c.wind_speed_10m ?? 0);
  const temp = Number(c.temperature_2m ?? 25);
  const rain = Number(c.precipitation ?? 0);
  const humidity = Number(c.relative_humidity_2m ?? 50);

  let spraySafe = true;
  let sprayNote = 'Good conditions for foliar spraying.';
  let sprayNoteUr = 'فولیئر اسپرے کے لیے موسم مناسب ہے۔';

  if (rain > 0.1) {
    spraySafe = false;
    sprayNote = 'Rain detected — delay spray to prevent wash-off.';
    sprayNoteUr = 'بارش ہو رہی ہے — اسپرے مؤخر کریں ورنہ دوا دھل جائے گی۔';
  } else if (wind > 10) {
    spraySafe = false;
    sprayNote = `High wind (${wind} km/h > 10 km/h) — spray drift risk!`;
    sprayNoteUr = `تیز ہوا (${wind} کلومیٹر/گھنٹہ) — اسپرے ضائع ہونے کا خطرہ ہے۔`;
  } else if (temp > 36) {
    spraySafe = false;
    sprayNote = `High heat (${temp}°C) — spray after 4 PM or early morning.`;
    sprayNoteUr = `شدید گرمی (${temp}°C) — شام 4 بجے کے بعد یا صبح سویرے اسپرے کریں۔`;
  }

  return {
    temperatureC: temp,
    humidityPct: humidity,
    windKmh: wind,
    precipitationMm: rain,
    spraySafe,
    sprayNote,
    sprayNoteUr,
  };
}
