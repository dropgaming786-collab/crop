import React, { useEffect, useRef, useState } from 'react';
import { consultGeminiAgronomist } from '../utils/edgeInference';
import { estimateTreatmentPlan } from '../utils/treatmentEstimator';
import SatelliteFieldModal from '../components/SatelliteFieldModal';

function isSupportedImageFile(file) {
  if (!file) return false;
  if (file.type) {
    if (file.type.startsWith('image/')) return true;
    if (file.type !== 'application/octet-stream') return false;
  }
  const name = file.name || '';
  if (!name || !name.includes('.')) return true;
  if (/\.(jpe?g|png|webp|gif|bmp|avif|jfif|heic|heif|dng)$/i.test(name)) return true;
  return false;
}

const OVERRIDE_SECTORS = [
  'Sector A-1 (Specialty Produce Plot — Bell Pepper)',
  'Sector A-2 (Riverbank Potato Fields)',
  'Sector A-3 (Strawberry Raised Beds)',
  'Sector B-1 (Greenhouse 3 — Protected Tomato)',
  'Sector B-4 (Valley Greens — Open Field Tomato)',
  'Sector C-1 (North Orchard — Pome Block)',
  'Sector C-2 (South Stone Fruit Orchard)',
  'Sector C-3 (Berry Nursery)',
  'Sector D-1 (Legume Rotation Field)',
  'Sector D-3 (Highland Corn Parcel)',
  'Sector E-1 (East Valley Vineyard)',
  'Sector F-2 (Citrus Grove)',
  'Sector G-1 (Punjab Wheat Belt — Sahiwal/Multan)',
  'Sector G-2 (Kallar Basmati Belt — Gujranwala)',
  'Sector G-3 (Southern Cotton Belt — Bahawalpur)',
];

function cleanUrdu(text) {
  if (!text) return '';
  return text.replace(/\s*\([A-Za-z0-9\s/-_–]+\)\s*/g, ' ').trim() || text;
}

function formatCropDisease(crop, disease) {
  if (!crop) return disease || 'Unknown';
  if (!disease || disease.toLowerCase() === 'healthy') return `${crop} — Healthy`;
  let cleanD = disease.trim();
  if (cleanD.toLowerCase().startsWith(crop.toLowerCase() + ' ')) {
    cleanD = cleanD.slice(crop.length + 1).trim();
  }
  return `${crop} — ${cleanD}`;
}

function getCompanyBadgeStyle(company = '', origin = '') {
  if (
    origin === 'Pakistani Company' ||
    /Four Brothers|Tara|Evyol|Auriga|Sayban|Sohni Dharti|Fatima|Sarsabz|FFC|Engro|Kanzo|Ali Akbar|Swat/i.test(company)
  ) {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35';
  }
  if (company.includes('Syngenta')) return 'bg-sky-500/15 text-sky-300 border-sky-400/35';
  if (company.includes('Bayer')) return 'bg-teal-500/15 text-teal-300 border-teal-400/35';
  if (company.includes('FMC') || company.includes('Corteva')) return 'bg-rose-500/15 text-rose-300 border-rose-400/35';
  if (company.includes('BASF')) return 'bg-violet-500/15 text-violet-300 border-violet-400/35';
  return 'bg-white/5 text-emerald-100 border-white/15';
}

function DiseaseRateGauge({ rate = 0, isHealthy = false, isConfident = true }) {
  const clamped = Math.max(0, Math.min(100, Number(rate) || 0));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  let stroke = '#10b981';
  let textColor = 'text-emerald-300';
  if (!isConfident) {
    stroke = '#f59e0b';
    textColor = 'text-amber-300';
  } else if (!isHealthy) {
    if (clamped >= 25) {
      stroke = '#fb7185';
      textColor = 'text-rose-300';
    } else if (clamped >= 10) {
      stroke = '#f59e0b';
      textColor = 'text-amber-300';
    } else {
      stroke = '#34d399';
      textColor = 'text-emerald-300';
    }
  }

  return (
    <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 104 104">
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="8"
        />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="transparent"
          stroke={stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`font-data-mono text-xl font-extrabold ${textColor}`}>{clamped.toFixed(1)}%</span>
        <span className="font-data-mono text-[9px] uppercase tracking-wider text-emerald-100/60">
          Disease Rate
        </span>
      </div>
    </div>
  );
}

export default function FieldScanner({
  samples,
  diagnosis,
  isAnalyzing,
  errorMessage,
  engineStatus,
  cloudServices,
  isSatelliteModalOpen,
  setIsSatelliteModalOpen,
  satelliteSummary,
  setSatelliteSummary,
  onDiagnoseFile,
  onDiagnoseSample,
  onOpenCamera,
  onExportDiagnosis,
  onPrintPrescription,
  onInvalidFile,
}) {
  const [acqMode, setAcqMode] = useState('upload'); // 'upload' | 'samples'
  const [showAcqDrawer, setShowAcqDrawer] = useState(false);
  const [gradcamView, setGradcamView] = useState('overlay'); // 'tri' | 'overlay' | 'heatmap'
  const [isDragging, setIsDragging] = useState(false);
  const [showSectorOverride, setShowSectorOverride] = useState(false);
  const [manualSector, setManualSector] = useState('');
  const [showDifferential, setShowDifferential] = useState(false);
  const [userAcres, setUserAcres] = useState(2.0);
  const [selectedBrandIdx, setSelectedBrandIdx] = useState(0);
  const [sprayPasses, setSprayPasses] = useState(null);
  const [aiAdvisory, setAiAdvisory] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [aiQuestion, setAiQuestion] = useState('');
  const [lastScanId, setLastScanId] = useState(null);

  const fileInputRef = useRef(null);
  const mobileCameraInputRef = useRef(null);

  if (diagnosis?.scan_id && diagnosis.scan_id !== lastScanId) {
    setLastScanId(diagnosis.scan_id);
    setSprayPasses(null);
    setSelectedBrandIdx(0);
    setAiAdvisory(null);
    setAiError(null);
    setAiQuestion('');
    setShowAcqDrawer(false);
  }

  const handleConsultGemini = async (customQ = '') => {
    if (!diagnosis) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await consultGeminiAgronomist({
        diagnosis,
        imageDataUrl: diagnosis.acquired_image,
        question: customQ || aiQuestion,
        acres: userAcres,
      });
      setAiAdvisory(res);
    } catch (err) {
      setAiError(err?.message || 'Gemini AI Agronomist is unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  const processSelectedFile = (file) => {
    if (!file) return;
    if (!isSupportedImageFile(file)) {
      onInvalidFile?.(
        `Unsupported file "${file.name || 'unknown'}". Please upload a leaf photo in JPG, PNG, or WebP format.`
      );
      return;
    }
    setManualSector('');
    onDiagnoseFile(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    processSelectedFile(file);
  };

  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            const pastedFile = new File([blob], `pasted_leaf_${Date.now()}.png`, {
              type: blob.type || 'image/png',
            });
            if (!isSupportedImageFile(pastedFile)) {
              onInvalidFile?.('Unsupported pasted image format.');
              return;
            }
            setManualSector('');
            onDiagnoseFile(pastedFile);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onDiagnoseFile, onInvalidFile]);

  const activeSector = manualSector || diagnosis?.detected_sector || diagnosis?.sector || '';
  const pm = diagnosis?.pakistan_market || {};
  const isHealthy = Boolean(diagnosis?.is_healthy);
  const conf = diagnosis?.confidence ?? 0;
  const isConfident = Boolean(diagnosis?.is_confident) && conf >= 0.75;

  const brandCount = (pm.top_brands || []).length;
  const safeBrandIdx = brandCount > 0 && selectedBrandIdx < brandCount ? selectedBrandIdx : 0;
  const estimate = diagnosis
    ? estimateTreatmentPlan({
        diagnosis,
        acres: userAcres,
        brandIndex: safeBrandIdx,
        sprayPasses,
      })
    : null;

  const necrosisPct = diagnosis?.lesion_metrics?.necrosis_pct ?? 0;
  const chlorosisPct = diagnosis?.lesion_metrics?.chlorosis_pct ?? 0;
  const healthyCanopyPct = Math.max(0, Math.round((100 - (diagnosis?.compromised_pct ?? 0)) * 10) / 10);

  return (
    <div className="flex flex-col w-full py-4 pb-12 gap-4">
      <SatelliteFieldModal
        isOpen={isSatelliteModalOpen}
        onClose={() => setIsSatelliteModalOpen(false)}
        onApplyArea={(satData) => {
          setUserAcres(satData.acres);
          setSatelliteSummary(satData);
        }}
      />

      {/* Shared Hidden File & Mobile Camera Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onClick={(e) => {
          e.target.value = '';
        }}
        onChange={handleFileChange}
      />
      <input
        ref={mobileCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onClick={(e) => {
          e.target.value = '';
        }}
        onChange={handleFileChange}
      />

      {/* ═══════════════════════════════════════════════════════════════════════
          TELEMETRY & ACQUISITION RIBBON
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="hud-card rounded-2xl bg-[#111c18] border border-emerald-500/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-data-mono text-[11px] font-bold uppercase tracking-wider">
            {engineStatus?.provider || 'ONNX Edge WASM'}
          </span>
          <span className="font-data-mono text-[11px] text-emerald-100/70">
            51 Crop &amp; Disease Classes • PK Wheat/Rice/Cotton • Sentinel-2 + PK Market
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-label-sm text-[12px] font-extrabold flex items-center gap-1.5 shadow-[0_0_16px_rgba(16,185,129,0.2)] transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">folder_open</span>
            <span>Upload Leaf</span>
          </button>

          <button
            type="button"
            onClick={onOpenCamera}
            className="px-3 py-1.5 rounded-xl bg-[#090f0d] hover:bg-white/5 border border-emerald-500/30 text-emerald-200 font-label-sm text-[12px] font-bold flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px] text-emerald-400">photo_camera</span>
            <span>Camera</span>
          </button>

          <button
            type="button"
            onClick={() => mobileCameraInputRef.current?.click()}
            className="sm:hidden px-3 py-1.5 rounded-xl bg-[#090f0d] border border-emerald-500/30 text-emerald-200 font-label-sm text-[12px] font-bold flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px] text-emerald-400">add_a_photo</span>
            <span>Phone Cam</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSatelliteModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-label-sm text-[12px] font-bold flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px] text-sky-400">satellite_alt</span>
            <span>Satellite ({userAcres} ac)</span>
          </button>

          {diagnosis && (
            <button
              type="button"
              onClick={() => {
                setAcqMode('samples');
                setShowAcqDrawer((v) => !v);
              }}
              className="px-3 py-1.5 rounded-xl bg-[#090f0d] hover:bg-white/5 border border-emerald-500/25 text-emerald-200 font-label-sm text-[12px] font-bold flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px] text-amber-400">science</span>
              <span>{showAcqDrawer ? 'Hide Samples' : `Samples (${samples.length})`}</span>
            </button>
          )}
        </div>
      </section>

      {/* Full Acquisition & Sample Deck (shown before first scan OR when toggled) */}
      {(!diagnosis || showAcqDrawer) && (
        <section className="hud-card rounded-2xl bg-[#111c18] border border-emerald-500/25 p-5 shadow-xl space-y-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-500/20">
            <div>
              <div className="font-data-mono text-[11px] text-emerald-400 uppercase tracking-wider font-bold">
                Edge Specimen Acquisition
              </div>
              <h2 className="font-headline-md text-white font-bold">
                Drop a Leaf Photo, Capture Live, or Test Calibration Samples
              </h2>
            </div>

            <div className="flex items-center gap-1 bg-[#090f0d] p-1 rounded-xl border border-emerald-500/20">
              <button
                type="button"
                onClick={() => setAcqMode('upload')}
                className={`px-3 py-1.5 rounded-lg font-label-sm text-[12px] font-bold transition-colors ${
                  acqMode === 'upload' ? 'bg-emerald-500 text-slate-950' : 'text-emerald-100/70 hover:text-white'
                }`}
              >
                Upload / Dropzone
              </button>
              <button
                type="button"
                onClick={() => setAcqMode('samples')}
                className={`px-3 py-1.5 rounded-lg font-label-sm text-[12px] font-bold transition-colors ${
                  acqMode === 'samples' ? 'bg-emerald-500 text-slate-950' : 'text-emerald-100/70 hover:text-white'
                }`}
              >
                Calibration Samples ({samples.length})
              </button>
            </div>
          </div>

          {acqMode === 'upload' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
                isDragging
                  ? 'border-emerald-400 bg-emerald-500/10 scale-[1.005]'
                  : 'border-emerald-500/35 bg-[#090f0d]/70 hover:border-emerald-400/70 hover:bg-[#0d1814]'
              }`}
            >
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
                <span className="material-symbols-outlined text-[32px]">add_photo_alternate</span>
              </div>
              <div>
                <p className="font-headline-sm text-white font-bold">
                  Drop leaf image here, paste (Ctrl+V), or click to browse
                </p>
                <p className="font-body-sm text-emerald-100/65 mt-1">
                  Supports JPG, PNG, WebP, HEIC • Runs local MobileNetV3 ONNX + Grad-CAM + Image Disease Rate
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-label-md font-extrabold flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">folder_open</span>
                  <span>Browse Device Image</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenCamera();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#111c18] hover:bg-white/10 text-emerald-200 border border-emerald-500/30 font-label-md font-bold flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px] text-emerald-400">photo_camera</span>
                  <span>Live Camera</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {samples.map((samp) => (
                <div
                  key={samp.filename}
                  className="rounded-xl bg-[#090f0d] border border-emerald-500/20 hover:border-emerald-400/60 overflow-hidden flex flex-col justify-between transition-all"
                >
                  <div className="relative h-32 bg-black/40">
                    <img src={samp.url} alt={samp.title} className="w-full h-full object-cover" />
                    <span
                      className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        samp.status === 'healthy'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-rose-500 text-white'
                      }`}
                    >
                      {samp.status}
                    </span>
                  </div>
                  <div className="p-3 flex flex-col gap-2">
                    <div>
                      <div className="font-label-md text-[13px] font-bold text-white">{samp.title}</div>
                      <div className="font-body-sm text-[11px] text-emerald-100/60">{samp.subtitle}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDiagnoseSample(samp.filename)}
                      disabled={isAnalyzing}
                      className="w-full py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 border border-emerald-500/30 font-label-sm font-bold transition-colors"
                    >
                      Run ONNX Scan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Loading & Error Banners */}
      {isAnalyzing && (
        <div className="rounded-2xl bg-[#111c18] border border-emerald-400/50 p-5 flex items-center gap-4 shadow-lg">
          <div className="w-10 h-10 rounded-full border-4 border-emerald-500/25 border-t-emerald-400 animate-spin shrink-0" />
          <div>
            <div className="font-headline-sm text-white font-bold">
              Running Neural Inference + Image Lesion Quantification...
            </div>
            <div className="font-body-sm text-emerald-200/75">
              Executing MobileNetV3 ONNX, adaptive sharpness, Grad-CAM localization, and pixel disease-rate scoring.
            </div>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-2xl bg-rose-950/50 border border-rose-500/50 p-4 flex items-start gap-3 text-rose-100">
          <span className="material-symbols-outlined text-rose-400 text-[24px] shrink-0">error</span>
          <div>
            <div className="font-headline-sm font-bold text-white">Diagnostic Request Failed</div>
            <div className="font-body-sm text-rose-200 mt-0.5">{errorMessage}</div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          DESIGN 2 ENHANCED: 3-COLUMN BENTO HUD + PAKISTANI MARKET STRIP
         ═══════════════════════════════════════════════════════════════════════ */}
      {diagnosis && !isAnalyzing && (
        <>
          {/* Clinical Gate Status Banner */}
          <div
            className={`hud-card rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              !isConfident
                ? 'bg-amber-950/35 border-amber-400/50'
                : isHealthy
                ? 'bg-emerald-950/40 border-emerald-400/50'
                : 'bg-rose-950/40 border-rose-500/50'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl">{!isConfident ? '🟡' : isHealthy ? '🟢' : '🔴'}</span>
              <div>
                <div className="font-headline-sm sm:font-headline-md font-extrabold text-white">
                  {!isConfident
                    ? `UNCERTAIN / LOW CONFIDENCE (${diagnosis.confidence_pct}) — Verify Visually Before Spraying`
                    : isHealthy
                    ? `HEALTHY CROP VERIFIED (${diagnosis.confidence_pct}) — Zero Chemical Spray Needed`
                    : `INFECTED: ${formatCropDisease(diagnosis.crop, diagnosis.disease)} (${diagnosis.confidence_pct})`}
                </div>
                <div
                  className={`font-urdu text-sm sm:text-base font-bold mt-0.5 ${
                    !isConfident ? 'text-amber-300' : isHealthy ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                  dir="rtl"
                  lang="ur"
                >
                  {!isConfident
                    ? 'غیر حتمی تشخیص — براہ کرم پتّے کی صاف اور قریبی تصویر دوبارہ اپ لوڈ کریں'
                    : isHealthy
                    ? 'حالت: بالکل ٹھیک اور صحت مند فصل (کسی زہر کے اسپرے کی ضرورت نہیں)'
                    : `${pm.disease_urdu || diagnosis.disease} • ${pm.urgency || 'فوری علاج درکار ہے'}`}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-black/40 border border-white/15 font-data-mono text-[11px] font-bold text-emerald-200">
                {diagnosis.scan_id} • {diagnosis.inference_ms}ms
              </span>
              <span
                className={`px-3 py-1 rounded-full font-label-sm text-[11px] font-extrabold ${
                  !isConfident
                    ? 'bg-amber-400 text-slate-950'
                    : isHealthy
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {!isConfident ? 'LOW CONFIDENCE (<75%)' : isHealthy ? 'HEALTHY' : 'ACTION REQUIRED'}
              </span>
            </div>
          </div>

          {/* TOP 3-COLUMN BENTO GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* COLUMN 1 (4 cols): Vision & Grad-CAM Inspector */}
            <div className="hud-card lg:col-span-4 rounded-2xl bg-[#111c18] border border-emerald-500/25 p-4 flex flex-col justify-between gap-3 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-data-mono text-[10px] text-emerald-400 uppercase tracking-wider font-bold">
                    01 • Vision &amp; Grad-CAM
                  </span>
                  <h3 className="font-headline-sm text-white font-bold">Neural Lesion Localization</h3>
                </div>

                <div className="flex items-center bg-[#090f0d] p-0.5 rounded-lg border border-emerald-500/20">
                  {[
                    { id: 'overlay', label: 'Overlay' },
                    { id: 'tri', label: 'Tri' },
                    { id: 'heatmap', label: 'Heat' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setGradcamView(m.id)}
                      className={`px-2 py-1 rounded-md font-data-mono text-[10px] font-bold transition-colors ${
                        gradcamView === m.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-emerald-100/65 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {gradcamView === 'tri' ? (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { src: diagnosis.acquired_image, label: 'Original' },
                    { src: diagnosis.gradcam_heatmap, label: 'Grad-CAM' },
                    { src: diagnosis.gradcam_overlay, label: 'Overlay' },
                  ].map((p) => (
                    <div key={p.label} className="rounded-xl overflow-hidden bg-[#090f0d] border border-emerald-500/20">
                      <img src={p.src} alt={p.label} className="w-full h-44 object-contain" />
                      <div className="py-1 text-center font-data-mono text-[10px] text-emerald-200 border-t border-emerald-500/15">
                        {p.label}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl overflow-hidden bg-[#090f0d] border border-emerald-500/20">
                    <img
                      src={diagnosis.acquired_image}
                      alt="Acquired specimen"
                      className="w-full h-56 object-contain"
                    />
                    <div className="px-2.5 py-1.5 text-[10px] font-data-mono text-emerald-200/80 border-t border-emerald-500/15 truncate">
                      Input: {diagnosis.filename}
                    </div>
                  </div>
                  <div className="rounded-xl overflow-hidden bg-[#090f0d] border border-emerald-500/20">
                    <img
                      src={gradcamView === 'heatmap' ? diagnosis.gradcam_heatmap : diagnosis.gradcam_overlay}
                      alt="Grad-CAM output"
                      className="w-full h-56 object-contain"
                    />
                    <div className="px-2.5 py-1.5 text-[10px] font-data-mono text-emerald-300 border-t border-emerald-500/15">
                      {gradcamView === 'heatmap' ? '7×7 Raw JET Map' : 'Clinical Overlay'}
                    </div>
                  </div>
                </div>
              )}

              {/* Vision Enhancer & Sector Telemetry */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 font-data-mono text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
                    {diagnosis.vision_metrics?.tta_applied ? '3x TTA Fusion Active' : 'Single-Pass Edge'}
                  </span>
                  {diagnosis.vision_metrics?.was_deblurred && (
                    <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-300">
                      Deblurred ({diagnosis.vision_metrics.initial_sharpness} → {diagnosis.vision_metrics.final_sharpness})
                    </span>
                  )}
                </div>

                <div className="rounded-xl bg-[#090f0d] border border-emerald-500/20 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-emerald-300 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">location_on</span>
                      {activeSector}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSectorOverride((v) => !v)}
                      className="text-emerald-400/80 hover:text-emerald-300 font-data-mono text-[10px] underline"
                    >
                      {showSectorOverride ? 'Done' : 'Change'}
                    </button>
                  </div>
                  <div className="font-data-mono text-[10px] text-emerald-100/60">
                    GPS: {satelliteSummary?.gps || diagnosis.gps_coordinates} • {diagnosis.zone_description}
                  </div>
                  {showSectorOverride && (
                    <select
                      value={manualSector}
                      onChange={(e) => setManualSector(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#111c18] border border-emerald-500/30 text-[11px] text-white outline-none"
                    >
                      <option value="">Auto-Detected ({diagnosis.detected_sector})</option>
                      {OVERRIDE_SECTORS.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            {/* COLUMN 2 (4 cols): Image Disease Rate HUD & Gemini Agronomist */}
            <div className="hud-card lg:col-span-4 rounded-2xl bg-[#111c18] border border-emerald-500/25 p-4 flex flex-col justify-between gap-3 shadow-xl">
              <div>
                <span className="font-data-mono text-[10px] text-emerald-400 uppercase tracking-wider font-bold">
                  02 • Image-Measured Severity
                </span>
                <h3 className="font-headline-sm text-white font-bold">
                  {pm.crop_urdu ? `${diagnosis.crop} • ${cleanUrdu(pm.crop_urdu)}` : diagnosis.crop}
                </h3>
                <p className="font-body-sm text-[12px] text-emerald-100/65 italic">
                  Agent: {diagnosis.scientific_name}
                </p>
              </div>

              {/* Radial Gauge + Composition Breakdown */}
              <div className="rounded-xl bg-[#090f0d] border border-emerald-500/20 p-3.5 flex items-center gap-4">
                <DiseaseRateGauge
                  rate={diagnosis.compromised_pct}
                  isHealthy={isHealthy}
                  isConfident={isConfident}
                />
                <div className="flex-1 space-y-2 min-w-0">
                  <div>
                    <div className="text-[11px] font-bold text-emerald-200/75 uppercase font-data-mono">
                      Severity Stage
                    </div>
                    <div className="text-[13px] font-bold text-white leading-snug">
                      {diagnosis.severity_stage}
                    </div>
                  </div>

                  {/* Stacked Necrosis / Chlorosis / Healthy Bar */}
                  <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full overflow-hidden bg-white/10 flex">
                      <div
                        style={{ width: `${Math.min(100, necrosisPct)}%` }}
                        className="bg-rose-500 h-full"
                        title={`Necrosis ${necrosisPct}%`}
                      />
                      <div
                        style={{ width: `${Math.min(100, chlorosisPct)}%` }}
                        className="bg-amber-400 h-full"
                        title={`Chlorosis ${chlorosisPct}%`}
                      />
                      <div
                        style={{ width: `${Math.min(100, healthyCanopyPct)}%` }}
                        className="bg-emerald-500 h-full"
                        title={`Healthy ${healthyCanopyPct}%`}
                      />
                    </div>
                    <div className="flex flex-wrap justify-between gap-1 font-data-mono text-[10px] text-emerald-100/75">
                      <span className="text-rose-300">Necrosis {necrosisPct}%</span>
                      <span className="text-amber-300">Chlorosis {chlorosisPct}%</span>
                      <span className="text-emerald-300">Leaf {diagnosis.lesion_metrics?.leaf_coverage_pct ?? 0}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* FRAC / REI / Differential */}
              <div className="grid grid-cols-2 gap-2 font-data-mono text-[11px]">
                <div className="rounded-xl bg-[#090f0d] border border-emerald-500/20 p-2.5">
                  <div className="text-[10px] text-emerald-300/70 uppercase">FRAC Group</div>
                  <div className="font-bold text-white truncate" title={diagnosis.frac_code}>
                    {diagnosis.frac_code}
                  </div>
                </div>
                <div className="rounded-xl bg-[#090f0d] border border-emerald-500/20 p-2.5">
                  <div className="text-[10px] text-emerald-300/70 uppercase">Re-Entry (REI)</div>
                  <div className="font-bold text-white">{diagnosis.rei_hours} Hours</div>
                </div>
              </div>

              {diagnosis.top5?.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowDifferential((v) => !v)}
                    className="font-data-mono text-[11px] font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[15px]">troubleshoot</span>
                    <span>{showDifferential ? 'Hide' : 'View'} Top-5 Class Probabilities</span>
                  </button>
                  {showDifferential && (
                    <div className="mt-2 p-2.5 rounded-xl bg-[#090f0d] border border-amber-500/30 space-y-1">
                      {diagnosis.top5.slice(0, 4).map((c) => (
                        <div key={c.class_name} className="flex justify-between text-[11px]">
                          <span className="text-emerald-100/80 truncate">{c.display_name}</span>
                          <span className="font-data-mono font-bold text-amber-300 shrink-0">
                            {c.confidence_pct}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Embedded NVIDIA NIM + Gemini AI Agronomist */}
              {(cloudServices?.ai_agronomist === 'configured' ||
                cloudServices?.nvidia_nim === 'configured' ||
                cloudServices?.gemini_ai === 'configured') && (
                <div className="rounded-xl bg-[#090f0d]/85 border border-emerald-400/30 p-3 space-y-2 print:hidden">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-data-mono text-[10px] uppercase font-bold text-emerald-300">
                      {aiAdvisory?.provider
                        ? `${aiAdvisory.provider} Agronomist (EN/UR)`
                        : cloudServices?.nvidia_nim === 'configured'
                        ? 'NVIDIA NIM + Gemini Agronomist (EN/UR)'
                        : 'Gemini AI Agronomist (EN/UR)'}
                    </span>
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={() => handleConsultGemini('')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-label-sm text-[11px] font-extrabold flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[14px]">auto_awesome</span>
                      <span>{aiLoading ? 'Analyzing...' : 'Verify Leaf'}</span>
                    </button>
                  </div>

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={aiQuestion}
                      onChange={(e) => setAiQuestion(e.target.value)}
                      placeholder="Ask in English or Urdu..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#111c18] border border-emerald-500/25 text-[12px] text-white placeholder:text-emerald-200/40 outline-none"
                    />
                    <button
                      type="button"
                      disabled={aiLoading || !aiQuestion.trim()}
                      onClick={() => handleConsultGemini(aiQuestion)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 text-emerald-200 font-label-sm text-[11px] font-bold"
                    >
                      Ask
                    </button>
                  </div>

                  {aiError && <div className="text-[11px] text-amber-300">{aiError}</div>}
                  {aiAdvisory?.advisory && (
                    <div className="max-h-36 overflow-y-auto rounded-lg bg-[#111c18] border border-emerald-500/20 p-2.5 text-[12px] text-emerald-100 whitespace-pre-wrap leading-relaxed">
                      {aiAdvisory.advisory}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* COLUMN 3 (4 cols): Satellite Area & Exact Dosage/PKR HUD */}
            {estimate && (
              <div className="hud-card lg:col-span-4 rounded-2xl bg-[#111c18] border border-emerald-500/25 p-4 flex flex-col justify-between gap-3 shadow-xl">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-data-mono text-[10px] text-emerald-400 uppercase tracking-wider font-bold">
                      03 • Satellite Area &amp; Exact Budget
                    </span>
                    <h3 className="font-headline-sm text-white font-bold">Dosage, Water &amp; PKR HUD</h3>
                  </div>

                  {estimate.protocol.mode === 'foliar' && !isHealthy && (
                    <div className="flex items-center bg-[#090f0d] p-0.5 rounded-lg border border-emerald-500/20">
                      {[1, 2].map((rounds) => (
                        <button
                          key={rounds}
                          type="button"
                          onClick={() => setSprayPasses(rounds)}
                          className={`px-2 py-1 rounded-md font-data-mono text-[10px] font-bold ${
                            estimate.effectivePasses === rounds
                              ? 'bg-emerald-500 text-slate-950'
                              : 'text-emerald-100/65 hover:text-white'
                          }`}
                        >
                          {rounds}× Spray
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Satellite & Farm Area Control Card */}
                <div className="rounded-xl bg-[#090f0d] border border-emerald-500/20 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label-sm text-[12px] font-bold text-emerald-200">
                      Farm Area ({(userAcres * 8).toFixed(1)} Kanals)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0.1"
                        max="500"
                        step="0.1"
                        value={userAcres}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isNaN(v) && v >= 0.1) setUserAcres(Math.min(500, v));
                        }}
                        className="w-16 px-2 py-1 rounded-lg bg-[#111c18] border border-emerald-500/35 font-data-mono text-sm font-extrabold text-emerald-300 text-right outline-none"
                      />
                      <span className="font-data-mono text-[11px] text-emerald-200/70">Acres</span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min="0.5"
                    max="25"
                    step="0.5"
                    value={Math.min(25, userAcres)}
                    onChange={(e) => setUserAcres(Number(e.target.value))}
                    className="w-full h-1.5 bg-emerald-950 rounded-full appearance-none cursor-pointer accent-emerald-400"
                  />

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsSatelliteModalOpen(true)}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-label-sm text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[15px] text-sky-400">satellite_alt</span>
                      <span>Measure Polygon on Satellite (Free)</span>
                    </button>
                  </div>

                  {satelliteSummary && (
                    <div className="text-[11px] pt-1 border-t border-emerald-500/15 text-emerald-200/85 flex flex-wrap justify-between gap-1">
                      <span>🛰️ {satelliteSummary.gps}</span>
                      {satelliteSummary.weatherInfo && (
                        <span className={satelliteSummary.weatherInfo.spraySafe ? 'text-emerald-300' : 'text-amber-300'}>
                          {satelliteSummary.weatherInfo.spraySafe ? '✅ Spray Safe' : '⚠️ Wind Caution'} ({satelliteSummary.weatherInfo.windKmh} km/h)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* 4 Exact Telemetry Output Tiles */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 p-3">
                    <div className="font-data-mono text-[10px] uppercase text-sky-300 font-bold">
                      Water Required
                    </div>
                    <div className="font-metric-display text-xl font-extrabold text-white mt-0.5">
                      {estimate.totalTanks > 0 ? `${estimate.totalWaterLiters.toLocaleString()} L` : 'Manual'}
                    </div>
                    <div className="font-urdu text-[11px] text-sky-200/90" dir="rtl" lang="ur">
                      {estimate.totalTanks > 0
                        ? `${estimate.totalTanks} × 20 لیٹر ڈولکیاں`
                        : estimate.protocol.labelUr}
                    </div>
                  </div>

                  <div className="rounded-xl bg-violet-500/10 border border-violet-400/30 p-3">
                    <div className="font-data-mono text-[10px] uppercase text-violet-300 font-bold">
                      Medicine ({estimate.diseaseRatePct}% Rate)
                    </div>
                    <div className="font-metric-display text-xl font-extrabold text-white mt-0.5">
                      {estimate.exactQtyDisplay}
                    </div>
                    <div className="font-urdu text-[11px] text-violet-200/90" dir="rtl" lang="ur">
                      فی ڈولکی: {estimate.exactPerTankDisplay}
                    </div>
                  </div>

                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/35 p-3">
                    <div className="font-data-mono text-[10px] uppercase text-emerald-300 font-bold">
                      Medicine Cost
                    </div>
                    <div className="font-metric-display text-xl font-extrabold text-emerald-300 mt-0.5">
                      Rs. {estimate.exactDealerCost.toLocaleString()}
                    </div>
                    <div className="font-urdu text-[11px] text-emerald-200/85" dir="rtl" lang="ur">
                      {estimate.packsNeeded} × {estimate.packSizeDisplay} پیک
                    </div>
                  </div>

                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-3">
                    <div className="font-data-mono text-[10px] uppercase text-amber-300 font-bold">
                      Total Field Expense
                    </div>
                    <div className="font-metric-display text-xl font-extrabold text-amber-300 mt-0.5">
                      Rs. {estimate.exactTotalExpense.toLocaleString()}
                    </div>
                    <div className="font-data-mono text-[10px] text-amber-200/80">
                      Med + Rs. {estimate.exactLaborCost} Labor
                    </div>
                  </div>
                </div>

                {/* Selected Brand Pill */}
                <div className="rounded-xl bg-[#090f0d] border border-emerald-500/20 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-emerald-200/75 truncate">
                    Selected: <strong className="text-white">{estimate.selectedBrand.brand}</strong>
                  </span>
                  <span className="font-data-mono text-emerald-300 shrink-0">
                    Leftover: {estimate.leftoverDisplay}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* ═══════════════════════════════════════════════════════════════════════
              BOTTOM STRIP: PAKISTANI AGROCHEMICAL BRANDS + DESI REMEDIES & DEALERS
             ═══════════════════════════════════════════════════════════════════════ */}
          <section className="hud-card rounded-2xl bg-[#111c18] border border-emerald-500/25 p-5 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-500/20">
              <div>
                <span className="font-data-mono text-[10px] text-emerald-400 uppercase tracking-wider font-bold">
                  04 • Localized Pakistani Agrochemical Prescriptions
                </span>
                <h2 className="font-headline-md text-white font-bold flex flex-wrap items-center gap-2">
                  <span>Recommended Pakistani &amp; Multinational Formulations</span>
                  <span className="font-urdu text-base text-emerald-300" dir="rtl" lang="ur">
                    (پاکستانی کمپنیوں کی مستند زرعی ادویات اور لاگت)
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={onPrintPrescription}
                  className="px-3 py-1.5 rounded-xl bg-[#090f0d] hover:bg-white/5 border border-emerald-500/25 text-emerald-100 font-label-sm text-[12px] font-bold flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px] text-emerald-400">print</span>
                  <span>Print Parchi</span>
                </button>
                <button
                  type="button"
                  onClick={onExportDiagnosis}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-label-sm text-[12px] font-extrabold flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">download</span>
                  <span>Export Dossier</span>
                </button>
              </div>
            </div>

            {/* Horizontal Multi-Card Pakistani Brand Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {(pm.top_brands || []).map((b, idx) => {
                const brandEst = estimateTreatmentPlan({
                  diagnosis,
                  acres: userAcres,
                  brandIndex: idx,
                  sprayPasses,
                });
                const isSelectedBrand = safeBrandIdx === idx;

                return (
                  <div
                    key={b.brand + idx}
                    onClick={() => setSelectedBrandIdx(idx)}
                    className={`rounded-xl p-4 border cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                      isSelectedBrand
                        ? 'bg-emerald-500/10 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.18)]'
                        : 'bg-[#090f0d] border-emerald-500/20 hover:border-emerald-400/50'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-headline-sm text-[15px] font-extrabold text-white leading-snug">
                          {b.brand}
                        </span>
                        {b.origin === 'Pakistani Company' && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-data-mono text-[10px] font-extrabold shrink-0">
                            Pakistani Brand
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full border font-label-sm text-[11px] font-bold ${getCompanyBadgeStyle(
                            b.company,
                            b.origin
                          )}`}
                        >
                          {b.company}
                        </span>
                      </div>

                      <div className="font-data-mono text-[11px] text-emerald-200/80 bg-white/[0.04] px-2.5 py-1 rounded-lg border border-white/5">
                        Active: {b.active}
                      </div>

                      {b.role && (
                        <div className="font-urdu text-xs text-emerald-300/90" dir="rtl" lang="ur">
                          {b.role}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-emerald-500/15">
                      <div className="grid grid-cols-2 gap-2 text-right font-urdu text-xs" dir="rtl" lang="ur">
                        <div className="rounded-lg bg-[#111c18] p-2 border border-emerald-500/15">
                          <div className="text-[10px] text-emerald-200/65">فی ایکڑ خوراک</div>
                          <div className="font-bold text-white">{b.dose_acre}</div>
                        </div>
                        <div className="rounded-lg bg-[#111c18] p-2 border border-emerald-500/15">
                          <div className="text-[10px] text-emerald-200/65">20 لیٹر ڈولکی</div>
                          <div className="font-bold text-white">{b.tank_20l}</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="font-data-mono text-[12px] font-bold text-emerald-300">
                          {b.price_pkr}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-data-mono text-[11px] font-extrabold ${
                            isSelectedBrand
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-emerald-500/15 text-emerald-200'
                          }`}
                        >
                          {userAcres} ac: Rs. {brandEst.exactDealerCost.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desi Remedies, Dealers & Precautions Strip */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 pt-2">
              <div className="rounded-xl bg-[#090f0d] border border-emerald-500/20 p-3.5 space-y-2">
                <div className="font-label-sm font-bold text-emerald-300 flex items-center justify-between">
                  <span>🌾 Desi &amp; Cultural Remedies</span>
                  <span className="font-urdu text-xs" dir="rtl" lang="ur">دیسی ٹوٹکے</span>
                </div>
                <div className="space-y-1.5">
                  {(pm.desi_organic || []).map((tip, i) => (
                    <div key={i} className="font-urdu text-xs text-emerald-100/85 bg-[#111c18] p-2 rounded-lg border-r-2 border-emerald-400" dir="rtl" lang="ur">
                      {tip}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#090f0d] border border-emerald-500/20 p-3.5 space-y-2">
                <div className="font-label-sm font-bold text-sky-300 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">storefront</span>
                  <span>Dealers &amp; Mandi Availability</span>
                </div>
                <p className="font-urdu text-xs text-emerald-100/85" dir="rtl" lang="ur">
                  {pm.dealers || 'تمام منظور شدہ زرعی مراکز اور غلہ منڈی کھاد ڈیلرز سے دستیاب ہے۔'}
                </p>
              </div>

              <div className="rounded-xl bg-[#090f0d] border border-rose-500/30 p-3.5 space-y-2">
                <div className="font-label-sm font-bold text-rose-300 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">health_and_safety</span>
                  <span>Spray Safety Rules (احتیاطی تدابیر)</span>
                </div>
                <ul className="font-urdu text-xs text-rose-100/85 space-y-1 pr-4 list-disc" dir="rtl" lang="ur">
                  <li>سپرے صبح 8 سے 10 بجے یا شام 4 بجے کے بعد ٹھنڈے وقت کریں۔</li>
                  <li>تیز ہوا (&gt;10 کلومیٹر/گھنٹہ) اور بارش میں سپرے ہرگز نہ کریں۔</li>
                  <li>ماسک اور دستانے پہنیں، سپرے کے بعد ہاتھ منہ دھوئیں۔</li>
                </ul>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
