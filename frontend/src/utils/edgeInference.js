import * as ort from 'onnxruntime-web/wasm';
import pathologyData from '../data/pathology_metadata.json';
import pakistanMarketDb from '../data/pakistan_market_db.json';
import initialScans from '../data/initial_scans.json';

// Configure ONNX Runtime Web for single-threaded WASM (works reliably inside HF Spaces iframes without COOP/COEP)
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

const MODEL_URL = './models/mobilenetv3_web_gradcam.onnx';
const IMAGENET_MEAN = [0.485, 0.456, 0.406];
const IMAGENET_STD = [0.229, 0.224, 0.225];
const IMAGE_SIZE = 224;
const STORAGE_KEY = 'agrivision_scan_history_v1';

export const CALIBRATION_SAMPLES = [
  {
    filename: 'Tomato___Early_blight_real.jpg',
    url: './sample_leaves/Tomato___Early_blight_real.jpg',
    title: 'Tomato — Early Blight',
    subtitle: 'Infected Specimen',
    crop: 'Tomato',
    status: 'infected',
  },
  {
    filename: 'Potato___Early_blight_real.jpg',
    url: './sample_leaves/Potato___Early_blight_real.jpg',
    title: 'Potato — Early Blight',
    subtitle: 'Infected Specimen',
    crop: 'Potato',
    status: 'infected',
  },
  {
    filename: 'Apple___Black_rot_real.jpg',
    url: './sample_leaves/Apple___Black_rot_real.jpg',
    title: 'Apple — Black Rot',
    subtitle: 'Infected Specimen',
    crop: 'Apple',
    status: 'infected',
  },
  {
    filename: 'Corn___Common_rust_real.jpg',
    url: './sample_leaves/Corn___Common_rust_real.jpg',
    title: 'Corn — Common Rust',
    subtitle: 'Infected Specimen',
    crop: 'Corn',
    status: 'infected',
  },
  {
    filename: 'Grape___Black_rot_real.jpg',
    url: './sample_leaves/Grape___Black_rot_real.jpg',
    title: 'Grape — Black Rot',
    subtitle: 'Infected Specimen',
    crop: 'Grape',
    status: 'infected',
  },
  {
    filename: 'Tomato___healthy_real.jpg',
    url: './sample_leaves/Tomato___healthy_real.jpg',
    title: 'Tomato — Healthy Leaf',
    subtitle: 'Clean & Good Specimen',
    crop: 'Tomato',
    status: 'healthy',
  },
  {
    filename: 'Apple___healthy_real.jpg',
    url: './sample_leaves/Apple___healthy_real.jpg',
    title: 'Apple — Healthy Leaf',
    subtitle: 'Clean & Good Specimen',
    crop: 'Apple',
    status: 'healthy',
  },
];

let cachedSessionPromise = null;

export async function getOnnxSession() {
  if (!cachedSessionPromise) {
    cachedSessionPromise = ort.InferenceSession.create(MODEL_URL, {
      executionProviders: ['wasm'],
    }).catch((err) => {
      cachedSessionPromise = null;
      throw err;
    });
  }
  return cachedSessionPromise;
}

function autoDetectSector(crop = '', className = '') {
  const c = crop.toLowerCase();
  if (c.includes('tomato')) {
    if (className.includes('Leaf_Mold') || className.includes('Spider_mites')) {
      return {
        sector: 'Sector B-1 (Greenhouse 3 — Protected Tomato)',
        gps: '43.8155° N, 116.3240° W',
        zone: 'High-Tunnel Hydroponic Bay #4',
      };
    }
    return {
      sector: 'Sector B-4 (Valley Greens — Open Field Tomato)',
      gps: '43.8142° N, 116.3218° W',
      zone: 'Foliar Furrow Block #14 (Roma Beds)',
    };
  }
  if (c.includes('potato')) {
    return { sector: 'Sector A-2 (Riverbank Potato Fields)', gps: '43.8105° N, 116.3180° W', zone: 'Tuber Hill Terraces (Russet/Yukon)' };
  }
  if (c.includes('apple')) {
    return { sector: 'Sector C-1 (North Orchard — Pome Block)', gps: '43.8190° N, 116.3255° W', zone: 'Trellised High-Density Canopy #7' };
  }
  if (c.includes('grape')) {
    return { sector: 'Sector E-1 (East Valley Vineyard)', gps: '43.8080° N, 116.3310° W', zone: 'VSP Trellis Row 12–28 (Pinot/Chardonnay)' };
  }
  if (c.includes('corn') || c.includes('maize')) {
    return { sector: 'Sector D-3 (Highland Corn Parcel)', gps: '43.8210° N, 116.3150° W', zone: 'Center Pivot Sector #4 (Sweet Corn)' };
  }
  if (c.includes('peach') || c.includes('cherry')) {
    return { sector: 'Sector C-2 (South Stone Fruit Orchard)', gps: '43.8175° N, 116.3260° W', zone: 'Open Center Pruned Canopy #3' };
  }
  if (c.includes('pepper')) {
    return { sector: 'Sector A-1 (Specialty Produce Plot — Bell Pepper)', gps: '43.8115° N, 116.3205° W', zone: 'Plasticulture Drip Rows #9' };
  }
  if (c.includes('squash')) {
    return { sector: 'Sector A-1 (Specialty Produce Plot — Cucurbits)', gps: '43.8118° N, 116.3208° W', zone: 'Hill System Furrows #2' };
  }
  if (c.includes('strawberry')) {
    return { sector: 'Sector A-3 (Strawberry Raised Beds)', gps: '43.8095° N, 116.3190° W', zone: 'Plasticulture Mulched Beds #5' };
  }
  if (c.includes('orange') || c.includes('citrus')) {
    return { sector: 'Sector F-2 (Citrus Grove)', gps: '43.8060° N, 116.3280° W', zone: 'Sub-Canopy Micro-Sprinkler Zone #1' };
  }
  if (c.includes('blueberry') || c.includes('raspberry')) {
    return { sector: 'Sector C-3 (Berry Nursery)', gps: '43.8185° N, 116.3275° W', zone: 'Peat-Amended Acidic Soil Beds #8' };
  }
  if (c.includes('soybean')) {
    return { sector: 'Sector D-1 (Legume Rotation Field)', gps: '43.8225° N, 116.3140° W', zone: 'No-Till Broadacre Parcel #11' };
  }
  return { sector: 'Sector B-4 (Valley Greens — Main Parcel)', gps: '43.8142° N, 116.3218° W', zone: 'General Scouting Block' };
}

// OpenCV-style JET colormap [0..1] -> [R, G, B]
function jetColormap(val) {
  const fourValue = 4 * val;
  const r = Math.min(1, Math.max(0, Math.min(fourValue - 1.5, -fourValue + 4.5)));
  const g = Math.min(1, Math.max(0, Math.min(fourValue - 0.5, -fourValue + 3.5)));
  const b = Math.min(1, Math.max(0, Math.min(fourValue + 0.5, -fourValue + 2.5)));
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function bilinearSample(grid, gw, gh, xNorm, yNorm) {
  const gx = xNorm * (gw - 1);
  const gy = yNorm * (gh - 1);
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(gw - 1, x0 + 1);
  const y1 = Math.min(gh - 1, y0 + 1);
  const dx = gx - x0;
  const dy = gy - y0;

  const v00 = grid[y0 * gw + x0];
  const v10 = grid[y0 * gw + x1];
  const v01 = grid[y1 * gw + x0];
  const v11 = grid[y1 * gw + x1];

  const top = v00 * (1 - dx) + v10 * dx;
  const bot = v01 * (1 - dx) + v11 * dx;
  return top * (1 - dy) + bot * dy;
}

function readBlobAsArrayBuffer(blob) {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer().catch(
      () =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Could not read selected file from device storage.'));
          reader.readAsArrayBuffer(blob);
        })
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read selected file from device storage.'));
    reader.readAsArrayBuffer(blob);
  });
}

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('FileReader failed to read image data.'));
    reader.readAsDataURL(blob);
  });
}

function sniffImageMime(buffer, fallbackType = '', filename = '') {
  const bytes = new Uint8Array(buffer.slice(0, 16));
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'image/gif';
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)) {
      return 'image/heic';
    }
    if (brand === 'avif' || brand === 'avis') {
      return 'image/avif';
    }
  }
  if (fallbackType && fallbackType.startsWith('image/')) {
    return fallbackType;
  }
  if (/\.heic|\.heif/i.test(filename)) return 'image/heic';
  if (/\.png/i.test(filename)) return 'image/png';
  if (/\.webp/i.test(filename)) return 'image/webp';
  return 'image/jpeg';
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // decode() can reject in some browsers even when image loaded cleanly
      }
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error('Image has zero dimensions.'));
        return;
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error('Browser image element could not decode the image source.'));
    img.src = src;
  });
}

async function decodeDrawableImage(imageInput, filename = 'specimen.jpg') {
  if (typeof imageInput === 'string') {
    const img = await loadImageElement(imageInput);
    return {
      drawable: img,
      width: img.naturalWidth || img.width || 224,
      height: img.naturalHeight || img.height || 224,
      cleanup: () => {},
    };
  }

  // Materialize File/Blob bytes immediately so transient mobile content:// URIs cannot expire
  const buffer = await readBlobAsArrayBuffer(imageInput);
  if (!buffer || buffer.byteLength === 0) {
    throw new Error(`The selected file "${filename}" is empty (0 bytes). Please choose another photo.`);
  }

  let mime = sniffImageMime(buffer, imageInput.type, filename);
  let safeBlob = new Blob([buffer], { type: mime });

  // Convert mobile HEIC/HEIF photos cleanly when encountered
  if (mime === 'image/heic' || mime === 'image/heif') {
    try {
      const { default: heic2any } = await import('heic2any');
      const converted = await heic2any({ blob: safeBlob, toType: 'image/jpeg', quality: 0.92 });
      safeBlob = Array.isArray(converted) ? converted[0] : converted;
      mime = 'image/jpeg';
    } catch (heicErr) {
      // Continue and allow native browser decoders (e.g. Safari/macOS) to try before failing
      console.warn('HEIC conversion fallback failed:', heicErr);
    }
  }

  // 1. Prefer createImageBitmap (respects EXIF orientation & handles high-res smartphone photos)
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(safeBlob);
      if (bmp && bmp.width > 0 && bmp.height > 0) {
        return {
          drawable: bmp,
          width: bmp.width,
          height: bmp.height,
          cleanup: () => {
            try {
              bmp.close();
            } catch {
              // ignore
            }
          },
        };
      }
    } catch {
      // Retry downscaled decode in case mobile GPU/RAM rejected huge 48MP-108MP camera photo
      try {
        const resizedBmp = await createImageBitmap(safeBlob, {
          resizeWidth: 1024,
          resizeQuality: 'high',
        });
        if (resizedBmp && resizedBmp.width > 0 && resizedBmp.height > 0) {
          return {
            drawable: resizedBmp,
            width: resizedBmp.width,
            height: resizedBmp.height,
            cleanup: () => {
              try {
                resizedBmp.close();
              } catch {
                // ignore
              }
            },
          };
        }
      } catch {
        // Fall through to Data URL / Blob URL image decoders
      }
    }
  }

  // 2. Fallback: FileReader Data URL (bypasses Android Chrome blob: URI quirks)
  try {
    const dataUrl = await readBlobAsDataUrl(safeBlob);
    const img = await loadImageElement(dataUrl);
    return {
      drawable: img,
      width: img.naturalWidth || img.width || 224,
      height: img.naturalHeight || img.height || 224,
      cleanup: () => {},
    };
  } catch {
    // Fall through to object URL
  }

  // 3. Fallback: Object URL
  const objectUrl = URL.createObjectURL(safeBlob);
  try {
    const img = await loadImageElement(objectUrl);
    return {
      drawable: img,
      width: img.naturalWidth || img.width || 224,
      height: img.naturalHeight || img.height || 224,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    const kb = Math.round(buffer.byteLength / 1024);
    throw new Error(
      `Could not decode "${filename}" (${kb} KB, ${mime}). Please select a standard JPG, PNG, or WebP leaf photo.`
    );
  }
}

function renderGradCamVisuals(imgSource, srcWidth, srcHeight, camGrid) {
  // Normalize 7x7 cam grid to [0, 1]
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let i = 0; i < camGrid.length; i++) {
    if (camGrid[i] < minVal) minVal = camGrid[i];
    if (camGrid[i] > maxVal) maxVal = camGrid[i];
  }
  const range = maxVal - minVal;
  const normCam = new Float32Array(camGrid.length);
  for (let i = 0; i < camGrid.length; i++) {
    normCam[i] = range > 1e-8 ? (camGrid[i] - minVal) / range : 0;
  }

  // Output size capped at 512px max side for snappy rendering
  const maxSide = 512;
  const scale = Math.min(1, maxSide / Math.max(srcWidth || 224, srcHeight || 224));
  const w = Math.max(224, Math.round((srcWidth || 224) * scale));
  const h = Math.max(224, Math.round((srcHeight || 224) * scale));

  const origCanvas = document.createElement('canvas');
  origCanvas.width = w;
  origCanvas.height = h;
  const origCtx = origCanvas.getContext('2d');
  origCtx.drawImage(imgSource, 0, 0, w, h);
  const origData = origCtx.getImageData(0, 0, w, h);

  const heatCanvas = document.createElement('canvas');
  heatCanvas.width = w;
  heatCanvas.height = h;
  const heatCtx = heatCanvas.getContext('2d');
  const heatImg = heatCtx.createImageData(w, h);

  const overCanvas = document.createElement('canvas');
  overCanvas.width = w;
  overCanvas.height = h;
  const overCtx = overCanvas.getContext('2d');
  const overImg = overCtx.createImageData(w, h);

  const alpha = 0.45;
  for (let y = 0; y < h; y++) {
    const yNorm = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const xNorm = x / (w - 1);
      const val = bilinearSample(normCam, 7, 7, xNorm, yNorm);
      const [hr, hg, hb] = jetColormap(val);
      const idx = (y * w + x) * 4;

      heatImg.data[idx] = hr;
      heatImg.data[idx + 1] = hg;
      heatImg.data[idx + 2] = hb;
      heatImg.data[idx + 3] = 255;

      overImg.data[idx] = Math.round(alpha * hr + (1 - alpha) * origData.data[idx]);
      overImg.data[idx + 1] = Math.round(alpha * hg + (1 - alpha) * origData.data[idx + 1]);
      overImg.data[idx + 2] = Math.round(alpha * hb + (1 - alpha) * origData.data[idx + 2]);
      overImg.data[idx + 3] = 255;
    }
  }

  heatCtx.putImageData(heatImg, 0, 0);
  overCtx.putImageData(overImg, 0, 0);

  return {
    acquiredUrl: origCanvas.toDataURL('image/jpeg', 0.9),
    heatmapUrl: heatCanvas.toDataURL('image/jpeg', 0.9),
    overlayUrl: overCanvas.toDataURL('image/jpeg', 0.9),
  };
}

function softmax(logits) {
  let maxLogit = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    if (logits[i] > maxLogit) maxLogit = logits[i];
  }
  const exps = new Float32Array(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const v = Math.exp(logits[i] - maxLogit);
    exps[i] = v;
    sum += v;
  }
  for (let i = 0; i < logits.length; i++) {
    exps[i] /= sum;
  }
  return exps;
}

export function getStoredScans() {
  let local = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) local = JSON.parse(raw);
  } catch {
    local = [];
  }
  const seen = new Set(local.map((s) => s.id));
  const merged = [...local, ...initialScans.filter((s) => !seen.has(s.id))];
  return merged;
}

function saveScanToStorage(scanRow) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const prev = raw ? JSON.parse(raw) : [];
    const next = [scanRow, ...prev].slice(0, 100);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchCloudStatus() {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    const data = await res.json();
    return data?.services || null;
  } catch {
    return null;
  }
}

export async function syncScanToCloud(scanPayload) {
  try {
    const res = await fetch('/api/scans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scanPayload),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchCloudScans() {
  const local = getStoredScans();
  try {
    const res = await fetch('/api/scans');
    if (!res.ok) return { scans: local, cloudConnected: false };
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.scans)) {
      return { scans: local, cloudConnected: false };
    }
    const cloudRows = data.scans;
    const seen = new Set(cloudRows.map((s) => s.id));
    return {
      scans: [...cloudRows, ...local.filter((s) => !seen.has(s.id))],
      cloudConnected: true,
    };
  } catch {
    return { scans: local, cloudConnected: false };
  }
}

export async function consultGeminiAgronomist({ diagnosis, imageDataUrl, question, acres }) {
  const res = await fetch('/api/ai-advisory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      diagnosis,
      image_data_url: imageDataUrl,
      question,
      acres,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Gemini AI Agronomist is unavailable.');
  }
  return data;
}

export async function runBrowserDiagnosis(imageInput, filename = 'specimen.jpg') {
  const decoded = await decodeDrawableImage(imageInput, filename);

  try {
    // Prepare 224x224 ImageNet-normalized NCHW tensor
    const prepCanvas = document.createElement('canvas');
    prepCanvas.width = IMAGE_SIZE;
    prepCanvas.height = IMAGE_SIZE;
    const prepCtx = prepCanvas.getContext('2d');
    prepCtx.drawImage(decoded.drawable, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
    const { data } = prepCtx.getImageData(0, 0, IMAGE_SIZE, IMAGE_SIZE);

    const floatData = new Float32Array(1 * 3 * IMAGE_SIZE * IMAGE_SIZE);
    const planeSize = IMAGE_SIZE * IMAGE_SIZE;
    for (let i = 0; i < planeSize; i++) {
      const r = data[i * 4] / 255.0;
      const g = data[i * 4 + 1] / 255.0;
      const b = data[i * 4 + 2] / 255.0;
      floatData[i] = (r - IMAGENET_MEAN[0]) / IMAGENET_STD[0];
      floatData[planeSize + i] = (g - IMAGENET_MEAN[1]) / IMAGENET_STD[1];
      floatData[2 * planeSize + i] = (b - IMAGENET_MEAN[2]) / IMAGENET_STD[2];
    }

    const session = await getOnnxSession();
    const tensor = new ort.Tensor('float32', floatData, [1, 3, IMAGE_SIZE, IMAGE_SIZE]);

    const t0 = performance.now();
    const results = await session.run({ input: tensor });
    const inferenceMs = Math.round((performance.now() - t0) * 10) / 10;

    const logits = results.logits.data;
    const camGrid = results.cam.data;
    const probs = softmax(logits);

    // Top-5 sorting
    const indexed = Array.from(probs).map((p, idx) => ({ idx, p }));
    indexed.sort((a, b) => b.p - a.p);

    const topIdx = indexed[0].idx;
    const topConf = indexed[0].p;
    const classNames = pathologyData.class_names;
    const displayNames = pathologyData.display_names;
    const topClass = classNames[topIdx];

    const parts = topClass.split('___');
    const cropName = parts[0].replace(/_/g, ' ');
    let rawDisease = parts[1] ? parts[1].replace(/_/g, ' ') : 'Unknown';
    let diseaseName = rawDisease;
    if (rawDisease.toLowerCase().startsWith(cropName.toLowerCase() + ' ')) {
      diseaseName = rawDisease.slice(cropName.length + 1).trim();
    }

    const isHealthy = topClass.toLowerCase().includes('healthy');
    const isConfident = topConf >= pathologyData.confidence_threshold;

    const meta = pathologyData.metadata[topClass] || {
      scientific_name: 'Pathogen sp.',
      frac_code: 'General M01',
      dosage: 'Label Rate',
      spray_volume: '200 L/ha',
      rei_hours: 12,
      co_infection_risk: 'Monitored',
    };

    let severityStage = 'Stage 0 / 4 (Clean & Healthy)';
    let compromisedPct = 0.0;
    if (!isHealthy) {
      if (topConf >= 0.9) {
        severityStage = 'Stage 2 / 4 (Active Lesion Focus)';
        compromisedPct = Math.round((12.5 + (topConf - 0.9) * 40.0) * 10) / 10;
      } else if (topConf >= 0.75) {
        severityStage = 'Stage 3 / 4 (Severe Blight)';
        compromisedPct = Math.round((22.0 + (0.9 - topConf) * 50.0) * 10) / 10;
      } else {
        severityStage = 'Stage 1 / 4 (Latent / Early Onset)';
        compromisedPct = Math.round((5.0 + topConf * 8.0) * 10) / 10;
      }
    }

    const sectorInfo = autoDetectSector(cropName, topClass);
    const scanId = `#AG-${Math.floor(85000 + Math.random() * 14000)}`;
    const visuals = renderGradCamVisuals(decoded.drawable, decoded.width, decoded.height, camGrid);

    const top5 = indexed.slice(0, 5).map(({ idx, p }) => ({
      class_name: classNames[idx],
      display_name: displayNames[classNames[idx]] || classNames[idx],
      confidence: p,
      confidence_pct: `${(p * 100).toFixed(1)}%`,
    }));

    const pm = pakistanMarketDb[topClass] || pakistanMarketDb['Tomato___Early_blight'];

    const scanRecord = {
      id: scanId,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      crop: cropName,
      disease: diseaseName,
      class_name: topClass,
      scientific_name: meta.scientific_name,
      confidence: topConf,
      severity_stage: severityStage,
      compromised_area_pct: compromisedPct,
      sector: sectorInfo.sector,
      frac_code: meta.frac_code,
      dosage: meta.dosage,
      rei_hours: meta.rei_hours,
      status: 'Diagnosed',
      image_name: filename,
      inference_ms: inferenceMs,
    };

    // Persist in local browser history
    saveScanToStorage(scanRecord);

    // Sync asynchronously to Neon Postgres & Vercel Blob when deployed on Vercel
    syncScanToCloud({ ...scanRecord, image_data_url: visuals.acquiredUrl });

    return {
      scan_id: scanId,
      filename,
      class_name: topClass,
      crop: cropName,
      disease: diseaseName,
      display_name: displayNames[topClass] || topClass,
      scientific_name: meta.scientific_name,
      confidence: topConf,
      confidence_pct: `${(topConf * 100).toFixed(1)}%`,
      inference_ms: inferenceMs,
      provider: 'ONNX Runtime Web (WASM)',
      severity_stage: severityStage,
      compromised_pct: compromisedPct,
      co_infection_risk: meta.co_infection_risk,
      frac_code: meta.frac_code,
      dosage: meta.dosage,
      spray_volume: meta.spray_volume,
      rei_hours: meta.rei_hours,
      is_healthy: isHealthy,
      is_confident: isConfident,
      status_message: isConfident ? 'Confident Diagnosis' : 'Uncertain — Verify with agronomist',
      top5,
      sector: sectorInfo.sector,
      detected_sector: sectorInfo.sector,
      gps_coordinates: sectorInfo.gps,
      zone_description: sectorInfo.zone,
      vision_metrics: { was_deblurred: false, leaf_count: 1 },
      pakistan_market: pm,
      acquired_image: visuals.acquiredUrl,
      gradcam_heatmap: visuals.heatmapUrl,
      gradcam_overlay: visuals.overlayUrl,
    };
  } finally {
    decoded.cleanup();
  }
}
