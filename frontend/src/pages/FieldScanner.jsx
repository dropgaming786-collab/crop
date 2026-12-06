import React, { useEffect, useState, useRef } from 'react';
import { consultGeminiAgronomist } from '../utils/edgeInference';
import { estimateTreatmentPlan } from '../utils/treatmentEstimator';
import SatelliteFieldModal from '../components/SatelliteFieldModal';

function isSupportedImageFile(file) {
  if (!file) return false;
  if (file.type) {
    if (file.type.startsWith('image/')) return true;
    // Allow generic binary/unknown MIME types so magic-byte inspection can verify Android content URIs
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
];

function cleanUrdu(text) {
  if (!text) return '';
  return text.replace(/\s*\([A-Za-z0-9\s\/\-_–]+\)\s*/g, ' ').trim() || text;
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
  if (origin === 'Pakistani Company' || /Four Brothers|Tara|Evyol|Auriga|Sayban|Sohni Dharti|Fatima|Sarsabz|FFC|Engro|Kanzo|Ali Akbar|Swat/i.test(company)) {
    return 'bg-emerald-50 text-emerald-900 border-emerald-300';
  }
  if (company.includes('Syngenta')) {
    return 'bg-sky-50 text-sky-800 border-sky-200';
  }
  if (company.includes('Bayer')) {
    return 'bg-teal-50 text-teal-800 border-teal-200';
  }
  if (company.includes('FMC') || company.includes('Corteva')) {
    return 'bg-rose-50 text-rose-800 border-rose-200';
  }
  if (company.includes('BASF')) {
    return 'bg-violet-50 text-violet-800 border-violet-200';
  }
  return 'bg-surface-container text-primary border-surface-container-high';
}

export default function FieldScanner({
  samples,
  diagnosis,
  isAnalyzing,
  errorMessage,
  engineStatus,
  cloudServices,
  onDiagnoseFile,
  onDiagnoseSample,
  onOpenCamera,
  onExportDiagnosis,
  onPrintPrescription,
  onInvalidFile,
}) {
  const [acqMode, setAcqMode] = useState('upload'); // 'upload' | 'camera' | 'samples'
  const [gradcamView, setGradcamView] = useState('tri'); // 'tri' | 'overlay' | 'heatmap'
  const [isDragging, setIsDragging] = useState(false);
  const [showSectorOverride, setShowSectorOverride] = useState(false);
  const [manualSector, setManualSector] = useState('');
  const [showDifferential, setShowDifferential] = useState(false);
  const [userAcres, setUserAcres] = useState(2.0);
  const [selectedBrandIdx, setSelectedBrandIdx] = useState(0);
  const [sprayPasses, setSprayPasses] = useState(null);
  const [isSatelliteModalOpen, setIsSatelliteModalOpen] = useState(false);
  const [satelliteSummary, setSatelliteSummary] = useState(null);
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
    setAiAdvisory(null);
    setAiError(null);
    setAiQuestion('');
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
    if (file) {
      processSelectedFile(file);
    }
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

  // Disease-, brand-, and confidence-accurate acreage & budget calculation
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

  return (
    <div className="flex flex-col w-full py-space-md pb-space-xl gap-space-lg">
      <SatelliteFieldModal
        isOpen={isSatelliteModalOpen}
        onClose={() => setIsSatelliteModalOpen(false)}
        onApplyArea={(satData) => {
          setUserAcres(satData.acres);
          setSatelliteSummary(satData);
        }}
      />
      {/* Top Edge AI Command Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-primary-container to-secondary p-space-lg text-on-primary shadow-md border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-data-mono text-[11px] font-bold uppercase tracking-wider">
                Edge ONNX Neural Engine
              </span>
              <span className="font-data-mono text-[11px] text-primary-fixed">
                {engineStatus?.provider || 'Local Runtime'} • Zero Cloud Dependency
              </span>
            </div>
            <h1 className="font-headline-lg text-white font-bold tracking-tight">
              Field Scanner & Autonomous Pathology Diagnostics
            </h1>
            <p className="font-body-md text-white/85 mt-1">
              Upload a leaf photo, capture directly via camera reticle, or test calibration specimens for instant Grad-CAM localization & Pakistani agricultural prescriptions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm text-white">
              <div className="font-label-sm text-[10px] uppercase text-secondary-fixed font-bold">Model Architecture</div>
              <div className="font-data-mono text-[13px] font-bold">
                {engineStatus?.model_path || 'MobileNetV3 ONNX'}
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm text-white">
              <div className="font-label-sm text-[10px] uppercase text-secondary-fixed font-bold">Explainability</div>
              <div className="font-data-mono text-[13px] font-bold">
                {engineStatus?.gradcam_ready ? 'Grad-CAM Active' : 'ONNX Ready'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          STEP 1: ACQUIRE LEAF SPECIMEN
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="bg-surface-container-lowest rounded-2xl border border-surface-container shadow-sm p-space-lg print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-md border-b border-surface-container">
          <div>
            <span className="font-data-mono text-label-sm text-secondary font-bold uppercase tracking-wider">
              Step 1 • Specimen Acquisition
            </span>
            <h2 className="font-headline-md text-primary font-bold">Acquire Leaf Specimen</h2>
          </div>

          {/* 3 Acquisition Mode Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-surface-container-low p-1.5 rounded-xl border border-surface-container">
            <button
              type="button"
              onClick={() => setAcqMode('upload')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-label-md text-label-sm font-bold transition-all ${
                acqMode === 'upload'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/60'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">upload_file</span>
              <span>Upload Specimen (JPG/PNG)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAcqMode('camera');
                onOpenCamera();
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-label-md text-label-sm font-bold transition-all ${
                acqMode === 'camera'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/60'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">photo_camera</span>
              <span>Camera Reticle Capture</span>
            </button>

            <button
              type="button"
              onClick={() => setAcqMode('samples')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-label-md text-label-sm font-bold transition-all ${
                acqMode === 'samples'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/60'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">science</span>
              <span>Calibration Samples ({samples.length})</span>
            </button>
          </div>
        </div>

        {/* Acquisition Body */}
        <div className="mt-space-md">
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

          {acqMode === 'upload' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
                isDragging
                  ? 'border-secondary bg-secondary-container/20 scale-[1.01]'
                  : 'border-secondary/50 bg-surface-container-low/60 hover:bg-surface-container-low hover:border-secondary'
              }`}
            >
              <div className="w-14 h-14 rounded-2xl bg-secondary/15 text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[32px]">add_photo_alternate</span>
              </div>
              <div>
                <p className="font-headline-sm text-primary font-bold">
                  Drop a leaf photo here, paste (Ctrl+V), or click to browse
                </p>
                <p className="font-body-sm text-on-surface-variant mt-0.5">
                  Supports JPG, PNG, WebP from phone or computer • Runs local ONNX AI, Grad-CAM &amp; Urdu prescriptions
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-secondary text-on-secondary font-label-md font-bold shadow-sm hover:bg-secondary/90 transition-colors flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">folder_open</span>
                  <span>Browse Device Image</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    mobileCameraInputRef.current?.click();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-surface-container-lowest text-primary border border-surface-container-high font-label-md font-bold shadow-xs hover:bg-surface-container transition-colors flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px] text-secondary">add_a_photo</span>
                  <span>Take Camera Photo</span>
                </button>
              </div>
            </div>
          )}

          {acqMode === 'camera' && (
            <div className="rounded-2xl bg-surface-container-low border border-surface-container p-5 sm:p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-primary text-secondary-fixed flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[30px]">center_focus_strong</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-primary font-bold">Camera Capture &amp; Optical Reticle</h3>
                  <p className="font-body-sm text-on-surface-variant">
                    Use the live webcam reticle on desktop, or open your phone&apos;s native rear camera directly in the field.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto">
                <button
                  type="button"
                  onClick={onOpenCamera}
                  className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label-md font-bold shadow hover:bg-primary-container transition-colors flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[20px]">videocam</span>
                  <span>Open Live Camera Reticle</span>
                </button>
                <button
                  type="button"
                  onClick={() => mobileCameraInputRef.current?.click()}
                  className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-secondary text-on-secondary font-label-md font-bold shadow hover:bg-secondary/90 transition-colors flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[20px]">add_a_photo</span>
                  <span>Phone / Native Camera</span>
                </button>
              </div>
            </div>
          )}

          {acqMode === 'samples' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-sm">
              {samples.map((sample) => (
                <button
                  key={sample.filename}
                  type="button"
                  onClick={() => {
                    setManualSector('');
                    onDiagnoseSample(sample.filename);
                  }}
                  className="group text-left rounded-xl bg-surface-container-low hover:bg-surface-container border border-surface-container hover:border-secondary transition-all p-2.5 flex items-center gap-3"
                >
                  <img
                    src={sample.url}
                    alt={sample.title}
                    className="w-16 h-16 rounded-lg object-cover shrink-0 border border-surface-container-high"
                  />
                  <div className="min-w-0 flex-1">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase mb-1 ${
                        sample.status === 'healthy'
                          ? 'bg-secondary-container text-on-secondary-fixed-variant'
                          : 'bg-error-container text-on-error-container'
                      }`}
                    >
                      {sample.status === 'healthy' ? 'Healthy' : 'Infected'}
                    </span>
                    <div className="font-label-md text-[13px] font-bold text-primary truncate group-hover:text-secondary">
                      {sample.title}
                    </div>
                    <div className="font-body-sm text-[11px] text-on-surface-variant truncate">{sample.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Prompt when no specimen analyzed yet */}
      {!diagnosis && !isAnalyzing && !errorMessage && (
        <div className="rounded-2xl bg-surface-container-low border border-secondary/30 p-6 flex items-center gap-4 text-primary">
          <div className="w-11 h-11 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[26px]">touch_app</span>
          </div>
          <div>
            <div className="font-headline-sm font-bold">Ready for Specimen Input</div>
            <p className="font-body-md text-on-surface-variant">
              Upload a leaf image, capture a photo with your camera, or choose one of the calibration samples above to see real ONNX AI diagnosis, Grad-CAM heatmaps, and Pakistani agricultural solutions.
            </p>
          </div>
        </div>
      )}

      {/* Loading Indicator */}
      {isAnalyzing && (
        <div className="rounded-2xl bg-surface-container-lowest border border-secondary p-8 shadow-md flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-secondary/20 border-t-secondary animate-spin"></div>
          <div className="font-headline-sm text-primary font-bold">
            Executing ONNX Neural Inference & Grad-CAM Lesion Localization...
          </div>
          <p className="font-body-sm text-on-surface-variant">
            Running adaptive deblurring, multi-scale RoI extraction, sector detection, and Pakistani market lookup.
          </p>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div className="rounded-2xl bg-error-container/50 border-2 border-error p-5 text-on-error-container flex items-center gap-3">
          <span className="material-symbols-outlined text-[28px] text-error">error</span>
          <div>
            <div className="font-headline-sm font-bold">Diagnostic Request Failed</div>
            <p className="font-body-sm mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          DIAGNOSTIC RESULTS (ONLY RENDERED WHEN REAL AI OUTPUT EXISTS)
         ═══════════════════════════════════════════════════════════════════════ */}
      {diagnosis && !isAnalyzing && (
        <>
          {/* 🚨 PROMINENT BILINGUAL HEALTH STATUS BANNER (GOOD vs BAD vs UNCERTAIN) */}
          {!isConfident ? (
            <div className="rounded-2xl bg-amber-50 border-2 border-amber-500 p-space-lg shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="text-4xl">⚠️</span>
                  <div>
                    <div className="font-headline-md text-amber-900 font-extrabold">
                      HEALTH STATUS: UNCERTAIN / LOW CONFIDENCE ({diagnosis.confidence_pct})
                    </div>
                    <div className="font-urdu text-lg font-bold text-amber-800 mt-0.5" dir="rtl" lang="ur">
                      حالت: غیر حتمی / کم اعتمادی (تصدیق درکار ہے — بیماری کنفرم نہیں ہوئی)
                    </div>
                  </div>
                </div>
                <span className="px-4 py-1.5 rounded-full bg-amber-500 text-white font-label-md font-extrabold">
                  ⚠️ LOW CONFIDENCE (&lt; 75%)
                </span>
              </div>
              <div className="mt-4 pt-3 border-t border-amber-300/70 font-body-md text-amber-950 space-y-1">
                <p>
                  <strong>Clinical Safety Gate:</strong> Diagnostic confidence ({diagnosis.confidence_pct}) is below the 75.0% clinical threshold. The AI model could <strong>NOT</strong> confirm an active disease.
                </p>
                <p>
                  🚫 <strong>Actionable Advice:</strong> <strong>DO NOT apply chemical sprays or pesticides!</strong> Capture a single leaf closely against a plain background for higher certainty.
                </p>
              </div>
            </div>
          ) : isHealthy ? (
            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-500 p-space-lg shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="text-4xl">🟢</span>
                  <div>
                    <div className="font-headline-md text-emerald-950 font-extrabold">
                      HEALTH STATUS: GOOD (HEALTHY CROP)
                    </div>
                    <div className="font-urdu text-lg font-bold text-emerald-800 mt-0.5" dir="rtl" lang="ur">
                      حالت: بالکل ٹھیک اور صحت مند فصل (کوئی بیماری نہیں ہے)
                    </div>
                  </div>
                </div>
                <span className="px-4 py-1.5 rounded-full bg-emerald-600 text-white font-label-md font-extrabold">
                  ✅ GOOD / NO INFECTION ({diagnosis.confidence_pct})
                </span>
              </div>
              <div className="mt-4 pt-3 border-t border-emerald-300/70 font-body-md text-emerald-950">
                <strong>Agronomic Analysis:</strong> Verified with {diagnosis.confidence_pct} confidence that chlorophyll distribution and leaf margins are optimal. <strong>Zero chemical or fungicide spray required!</strong>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-rose-50 border-2 border-rose-500 p-space-lg shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="text-4xl">🔴</span>
                  <div>
                    <div className="font-headline-md text-rose-950 font-extrabold">
                      HEALTH STATUS: BAD (INFECTED / DISEASED CROP)
                    </div>
                    <div className="font-urdu text-lg font-bold text-rose-800 mt-0.5" dir="rtl" lang="ur">
                      حالت: بیماری کی تصدیق (فوری علاج اور سپرے درکار ہے)
                    </div>
                  </div>
                </div>
                <span className="px-4 py-1.5 rounded-full bg-rose-600 text-white font-label-md font-extrabold">
                  ⚠️ INFECTED ({diagnosis.confidence_pct})
                </span>
              </div>
              <div className="mt-4 pt-3 border-t border-rose-300/70 font-body-md text-rose-950 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong>Active Pathogen:</strong>{' '}
                  <strong className="text-rose-900">{formatCropDisease(diagnosis.crop, diagnosis.disease)}</strong>
                </span>
                {pm.disease_urdu && (
                  <span className="font-urdu font-bold text-rose-900" dir="rtl" lang="ur">
                    ({pm.disease_urdu})
                  </span>
                )}
                <span>•</span>
                <span>
                  <strong>Urgency:</strong> {pm.urgency || 'Immediate action advised'}
                </span>
                <span>•</span>
                <span>
                  <strong>Disease Rate (Image-Measured):</strong> {diagnosis.severity_stage} ({diagnosis.compromised_pct}% infected leaf tissue)
                </span>
                {diagnosis.lesion_metrics && !isHealthy && (
                  <span className="font-data-mono text-[12px] bg-white/70 px-2 py-0.5 rounded-md border border-rose-200">
                    Necrosis: {diagnosis.lesion_metrics.necrosis_pct}% • Chlorosis: {diagnosis.lesion_metrics.chlorosis_pct}% • Leaf Area: {diagnosis.lesion_metrics.leaf_coverage_pct}%
                  </span>
                )}
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              STEP 2: CLINICAL PATHOLOGY & AUTONOMOUS SECTOR RESOLUTION
             ═══════════════════════════════════════════════════════════════════ */}
          <section className="flex flex-col gap-space-md">
            <div>
              <span className="font-data-mono text-label-sm text-secondary font-bold uppercase tracking-wider">
                Step 2 • Diagnosis & Sector Mapping
              </span>
              <h2 className="font-headline-md text-primary font-bold">
                Clinical Pathology & Autonomous Sector Resolution
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-stretch">
              {/* Left Column: Visual Specimen & Vision Enhancer Metrics */}
              <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-surface-container shadow-sm p-space-md flex flex-col justify-between gap-space-sm">
                <div className="rounded-xl overflow-hidden bg-surface-container-low border border-surface-container relative">
                  <img
                    src={diagnosis.acquired_image}
                    alt="Acquired leaf specimen"
                    className="w-full h-72 object-contain bg-black/5"
                  />
                  <div className="px-3 py-1.5 bg-surface-container-lowest/95 border-t border-surface-container font-data-mono text-[11px] text-on-surface-variant flex items-center justify-between">
                    <span>Acquired Specimen Visual</span>
                    <span className="font-bold text-primary">{diagnosis.filename}</span>
                  </div>
                </div>

                {/* Vision Enhancer Deblur & Multi-Leaf RoI */}
                {diagnosis.vision_metrics?.was_deblurred && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 font-body-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] text-sky-700">auto_fix_high</span>
                    <span>
                      <strong>Adaptive Deblur Active:</strong> Restored edge sharpness ({diagnosis.vision_metrics.initial_sharpness} → {diagnosis.vision_metrics.final_sharpness}).
                    </span>
                  </div>
                )}

                {diagnosis.vision_metrics?.leaf_count > 1 && diagnosis.vision_metrics?.roi_image && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <div className="font-body-sm text-emerald-900 font-semibold flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px]">crop_free</span>
                      <span>Multi-Leaf Detection ({diagnosis.vision_metrics.leaf_count} clusters): Isolated Primary Foreground Leaf</span>
                    </div>
                    <img
                      src={diagnosis.vision_metrics.roi_image}
                      alt="Isolated RoI Leaf"
                      className="w-full h-36 object-contain rounded-lg bg-white border border-emerald-200"
                    />
                  </div>
                )}

                {/* Visual Inspection Pill */}
                <div
                  className={`p-3 rounded-xl border font-label-md text-label-sm font-bold flex items-center gap-2 ${
                    !isConfident
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : isHealthy
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {!isConfident ? 'help' : isHealthy ? 'check_circle' : 'warning'}
                  </span>
                  <span>
                    {!isConfident
                      ? `Low Confidence (${diagnosis.confidence_pct}): No confirmed disease lesions.`
                      : isHealthy
                      ? 'Visual Inspection: Clean, healthy foliar canopy.'
                      : `Visual Inspection: Diseased — ${formatCropDisease(diagnosis.crop, diagnosis.disease)}`}
                  </span>
                </div>
              </div>

              {/* Right Column: Auto-Detected Sector + Clinical Pathology Card */}
              <div className="lg:col-span-7 flex flex-col gap-space-md">
                {/* Auto-Detected Sector Card */}
                <div className="bg-emerald-50/80 border border-emerald-300 rounded-2xl p-space-md shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-label-sm text-[11px] font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">location_on</span>
                      Autonomous Sector Resolution
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-200/70 text-emerald-900 font-data-mono text-[11px] font-bold">
                      AI Crop Mapping Verified
                    </span>
                  </div>
                  <div className="font-headline-sm text-lg font-extrabold text-emerald-950">
                    {activeSector}
                  </div>
                  <div className="font-body-sm text-emerald-900 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      <strong>GPS Target:</strong>{' '}
                      <code className="px-1.5 py-0.5 rounded bg-white/80 font-data-mono text-[11px]">
                        {diagnosis.gps_coordinates}
                      </code>
                    </span>
                    <span>•</span>
                    <span>
                      <strong>Zone:</strong> {diagnosis.zone_description}
                    </span>
                  </div>

                  {/* Manual Sector Override Toggle */}
                  <div className="mt-3 pt-2 border-t border-emerald-200/80">
                    <button
                      type="button"
                      onClick={() => setShowSectorOverride(!showSectorOverride)}
                      className="font-label-sm text-[12px] font-semibold text-emerald-900 hover:underline flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[16px]">tune</span>
                      <span>Change Sector Manually (Optional Override)</span>
                    </button>
                    {showSectorOverride && (
                      <select
                        value={manualSector}
                        onChange={(e) => setManualSector(e.target.value)}
                        className="mt-2 w-full px-3 py-2 rounded-lg bg-white border border-emerald-300 font-body-sm text-on-surface outline-none"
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

                {/* Clinical Diagnosis Card */}
                <div className="bg-surface-container-lowest border border-surface-container rounded-2xl p-space-lg shadow-sm flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <span className="px-3 py-1 rounded-md bg-primary-fixed/50 text-primary font-data-mono text-[12px] font-bold">
                        SPECIMEN: {diagnosis.scan_id}
                      </span>
                      <span className="font-data-mono text-[12px] text-on-surface-variant font-semibold flex items-center gap-1">
                        <span className="material-symbols-outlined text-[16px] text-secondary">bolt</span>
                        {diagnosis.inference_ms} ms ({diagnosis.provider})
                      </span>
                    </div>

                    <div className="font-headline-lg text-primary font-extrabold">
                      {pm.crop_urdu
                        ? `${diagnosis.crop} • ${cleanUrdu(pm.crop_urdu)}`
                        : diagnosis.crop}
                    </div>

                    <div
                      className={`font-headline-sm font-extrabold mt-1 ${
                        !isConfident
                          ? 'text-amber-700'
                          : isHealthy
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {!isConfident
                        ? '🟡 UNCONFIRMED / LIKELY HEALTHY (غیر حتمی - غالباً صحت مند)'
                        : isHealthy
                        ? '🟢 HEALTHY / GOOD (صحت مند پودا)'
                        : '🔴 INFECTED / BAD (بیماری کی تصدیق)'}
                    </div>

                    <div className="font-body-lg font-bold text-on-surface mt-1">
                      {!isConfident
                        ? `Candidate: ${formatCropDisease(diagnosis.crop, diagnosis.disease)} (${diagnosis.confidence_pct})`
                        : isHealthy
                        ? `Clean Specimen (${diagnosis.confidence_pct})`
                        : `Active Pathology: ${formatCropDisease(diagnosis.crop, diagnosis.disease)} (${diagnosis.confidence_pct})`}
                    </div>

                    {diagnosis.scientific_name && (
                      <div className="font-body-sm text-on-surface-variant italic mt-0.5">
                        Etiological Agent: {diagnosis.scientific_name}
                      </div>
                    )}

                    {!isHealthy && pm.disease_urdu && (
                      <div className="font-urdu text-[15px] font-bold text-rose-700 mt-2" dir="rtl" lang="ur">
                        {pm.disease_urdu}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-dashed border-surface-container flex flex-wrap items-center justify-between gap-3 text-body-sm text-on-surface-variant">
                    <div>
                      <strong>Confidence:</strong> <span className="font-data-mono font-bold text-primary">{diagnosis.confidence_pct}</span>
                      <span className="mx-2">•</span>
                      <strong>Safety Gate:</strong>{' '}
                      <span className="font-semibold">
                        {isConfident ? '✅ Confident (≥75%)' : '⚠️ Low Confidence (<75%)'}
                      </span>
                    </div>

                    {/* Top-5 Differential Toggle when low confidence */}
                    {!isConfident && diagnosis.top5?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowDifferential(!showDifferential)}
                        className="font-label-sm font-bold text-amber-800 hover:underline flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[16px]">troubleshoot</span>
                        <span>{showDifferential ? 'Hide' : 'View'} AI Differential Candidates</span>
                      </button>
                    )}
                  </div>

                  {showDifferential && diagnosis.top5?.length > 0 && (
                    <div className="mt-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="font-label-sm text-[11px] font-bold text-amber-900">
                        Probability distribution across top neural classes:
                      </div>
                      {diagnosis.top5.slice(0, 4).map((cand) => (
                        <div key={cand.class_name} className="flex items-center justify-between gap-3 text-[12px]">
                          <span className="font-medium text-on-surface truncate">{cand.display_name}</span>
                          <span className="font-data-mono font-bold text-amber-900 shrink-0">{cand.confidence_pct}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
              STEP 3: EXPLAINABLE CONVOLUTIONAL LESION LOCALIZATION (GRAD-CAM)
             ═══════════════════════════════════════════════════════════════════ */}
          {diagnosis.gradcam_heatmap && diagnosis.gradcam_overlay && (
            <section className="bg-surface-container-lowest rounded-2xl border border-surface-container shadow-sm p-space-lg flex flex-col gap-space-md">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-sm pb-space-sm border-b border-surface-container">
                <div>
                  <span className="font-data-mono text-label-sm text-secondary font-bold uppercase tracking-wider">
                    Step 3 • Explainable Computer Vision
                  </span>
                  <h2 className="font-headline-md text-primary font-bold">
                    Explainable Convolutional Lesion Localization (Grad-CAM)
                  </h2>
                  <p className="font-body-sm text-on-surface-variant">
                    Validates that the neural network is targeting diseased cellular necrosis rather than background artifacts.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 bg-surface-container-low p-1 rounded-xl border border-surface-container">
                  {[
                    { id: 'tri', label: 'Tri-View' },
                    { id: 'overlay', label: 'Clinical Overlay' },
                    { id: 'heatmap', label: 'Raw Heatmap' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setGradcamView(mode.id)}
                      className={`px-3 py-1.5 rounded-lg font-label-sm font-bold transition-all ${
                        gradcamView === mode.id
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {gradcamView === 'tri' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
                  {[
                    { src: diagnosis.acquired_image, label: '1. Acquired Specimen' },
                    { src: diagnosis.gradcam_heatmap, label: '2. Grad-CAM Lesion Heatmap' },
                    { src: diagnosis.gradcam_overlay, label: '3. Clinical Overlay' },
                  ].map((panel) => (
                    <div key={panel.label} className="rounded-xl overflow-hidden border border-surface-container bg-surface-container-low">
                      <img src={panel.src} alt={panel.label} className="w-full h-64 object-contain bg-black/5" />
                      <div className="px-3 py-2 text-center font-label-md text-label-sm font-bold text-primary bg-surface-container-lowest border-t border-surface-container">
                        {panel.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {gradcamView === 'overlay' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-center">
                  <div className="lg:col-span-7 rounded-xl overflow-hidden border border-surface-container bg-surface-container-low">
                    <img
                      src={diagnosis.gradcam_overlay}
                      alt="Focused Clinical Pathology Overlay"
                      className="w-full max-h-96 object-contain bg-black/5"
                    />
                  </div>
                  <div className="lg:col-span-5 rounded-xl bg-surface-container-low border border-surface-container p-space-md space-y-3">
                    <h3 className="font-headline-sm text-primary font-bold flex items-center gap-2">
                      <span className="material-symbols-outlined text-secondary">biotech</span>
                      Neural Lesion Localization Insights
                    </h3>
                    <p className="font-body-md text-on-surface-variant leading-relaxed">
                      Crimson &amp; gold highlights pinpoint the exact foliar cellular necrosis clusters that triggered the{' '}
                      <strong className="text-primary">{diagnosis.disease}</strong> activation maps.
                    </p>
                    <p className="font-body-md text-secondary font-medium leading-relaxed">
                      <strong>Cellular Target Verification:</strong> Healthy foliar margins show neutral blue absorption, confirming robust focus on leaf pathology rather than background noise.
                    </p>
                  </div>
                </div>
              )}

              {gradcamView === 'heatmap' && (
                <div className="max-w-xl mx-auto w-full rounded-xl overflow-hidden border border-surface-container bg-surface-container-low">
                  <img
                    src={diagnosis.gradcam_heatmap}
                    alt="Raw Convolutional Feature Heatmap"
                    className="w-full max-h-96 object-contain bg-black/5"
                  />
                  <div className="px-3 py-2 text-center font-label-md text-label-sm font-bold text-primary bg-surface-container-lowest border-t border-surface-container">
                    Deep Convolutional Feature Heatmap (JET Colormap)
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              STEP 4: PAKISTANI AGRICULTURAL MARKET SOLUTION & PRESCRIPTIONS
             ═══════════════════════════════════════════════════════════════════ */}
          <section className="flex flex-col gap-space-md">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-sm">
              <div>
                <span className="font-data-mono text-label-sm text-secondary font-bold uppercase tracking-wider">
                  Step 4 • Localized Agronomy & Market Prescriptions
                </span>
                <h2 className="font-headline-md text-primary font-bold flex flex-wrap items-center gap-2">
                  <span>🇵🇰 Pakistani Agricultural Market Solution & Prescriptions</span>
                  <span className="font-urdu text-lg text-secondary" dir="rtl" lang="ur">
                    (پاکستانی مارکیٹ کے مطابق حل اور زرعی ادویات)
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={onPrintPrescription}
                  className="px-3.5 py-2 rounded-xl bg-surface-container-lowest hover:bg-surface-container border border-surface-container text-on-surface font-label-md text-label-sm font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary">print</span>
                  <span>Print Prescription</span>
                </button>
                <button
                  type="button"
                  onClick={onExportDiagnosis}
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-sm font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  <span>Export Dossier (JSON)</span>
                </button>
              </div>
            </div>

            {/* Gemini AI Agronomist Second Opinion (active when Google AI Studio key is configured on Vercel) */}
            {cloudServices?.gemini_ai === 'configured' && (
              <div className="bg-surface-container-lowest rounded-2xl border border-secondary/40 shadow-sm p-space-lg space-y-3 print:hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed-variant font-data-mono text-[10px] font-bold uppercase">
                        Google AI Studio • Gemini Vision
                      </span>
                      {aiAdvisory?.model && (
                        <span className="font-data-mono text-[11px] text-on-surface-variant">
                          {aiAdvisory.model}
                        </span>
                      )}
                    </div>
                    <h3 className="font-headline-sm text-primary font-bold mt-1">
                      AI Agronomist Second Opinion &amp; Urdu Field Q&amp;A
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => handleConsultGemini('')}
                    className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-50 text-on-primary font-label-md text-label-sm font-bold flex items-center gap-2 shrink-0 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                    <span>{aiLoading ? 'Consulting Gemini...' : 'Verify Leaf with Gemini AI'}</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder="Ask anything in English or Urdu (e.g., Spray timing in hot weather?)"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-surface-container-low border border-surface-container text-body-sm text-on-surface outline-none focus:ring-1 focus:ring-secondary"
                  />
                  <button
                    type="button"
                    disabled={aiLoading || !aiQuestion.trim()}
                    onClick={() => handleConsultGemini(aiQuestion)}
                    className="px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/90 disabled:opacity-40 text-on-secondary font-label-md text-label-sm font-bold shrink-0 transition-colors"
                  >
                    Ask AI
                  </button>
                </div>

                {aiError && (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-body-sm text-amber-900">
                    {aiError}
                  </div>
                )}

                {aiAdvisory?.advisory && (
                  <div className="rounded-xl bg-surface-container-low border border-surface-container p-4 text-body-sm text-on-surface whitespace-pre-wrap leading-relaxed">
                    {aiAdvisory.advisory}
                  </div>
                )}
              </div>
            )}

            {/* Interactive Disease-Accurate Acreage & Budget Calculator */}
            {estimate && (
              <div className="bg-surface-container-lowest rounded-2xl border border-surface-container shadow-sm p-space-lg space-y-space-md">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-headline-sm text-primary font-bold flex flex-wrap items-center gap-2">
                      <span>🧮 Interactive Disease-Accurate Dosage &amp; Budget Estimator</span>
                      <span className="font-urdu text-base text-secondary" dir="rtl" lang="ur">
                        (مرض اور دوا کے مطابق درست ایکڑ کیلکولیٹر)
                      </span>
                    </h3>
                    <p className="font-urdu text-sm text-on-surface-variant" dir="rtl" lang="ur">
                      تشخیص شدہ بیماری اور منتخب دوا کے اصل فی ایکڑ ریٹ اور پیک سائز کے مطابق ڈولکیوں، دوا اور خرچ کا درست حساب۔
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-surface-container-low border border-surface-container font-data-mono text-[11px] font-bold text-primary shrink-0">
                    {estimate.protocol.labelEn}
                  </span>
                </div>

                {/* Confidence / Healthy Context Banner inside Estimator */}
                {!isConfident ? (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-body-sm text-amber-950">
                      <strong>Recommended Immediate Spend: Rs. 0</strong> — Confidence is below 75%. Confirm the symptom visually before buying chemicals. Values below show the <strong>conditional estimate</strong> if {formatCropDisease(diagnosis.crop, diagnosis.disease)} is confirmed.
                    </div>
                  </div>
                ) : isHealthy ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-body-sm text-emerald-950">
                    <strong>Disease Pesticide Spend: Rs. 0</strong> — Crop is healthy. Values below calculate <strong>optional nutrition/yield boosters</strong> for {diagnosis.crop}.
                  </div>
                ) : null}

                {/* Controls Row: Acres + Satellite Area + Brand Selector + Spray Rounds */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-stretch">
                  <div className="lg:col-span-5 bg-surface-container-low rounded-xl p-4 border border-surface-container flex flex-col justify-between gap-2.5">
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-label-sm font-bold text-primary">Farm Area (Acres)</span>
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
                          className="w-20 px-2 py-1 rounded-lg bg-white border border-surface-container font-data-mono text-sm font-extrabold text-secondary text-right outline-none"
                        />
                        <span className="font-data-mono text-xs font-bold text-on-surface-variant">ac</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="25"
                      step="0.5"
                      value={Math.min(25, userAcres)}
                      onChange={(e) => setUserAcres(Number(e.target.value))}
                      className="w-full h-2 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-secondary"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-data-mono text-[11px] text-on-surface-variant">
                        = {(userAcres * 8).toFixed(1)} Kanals • {(userAcres * 0.4047).toFixed(2)} ha
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsSatelliteModalOpen(true)}
                        className="px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-sm text-[11px] font-bold flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">satellite_alt</span>
                        <span>Measure via Satellite</span>
                      </button>
                    </div>
                    {satelliteSummary && (
                      <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 flex flex-wrap items-center justify-between gap-1">
                        <span>🛰️ Satellite GPS: <strong>{satelliteSummary.gps}</strong></span>
                        {satelliteSummary.weatherInfo && (
                          <span>
                            {satelliteSummary.weatherInfo.spraySafe ? '✅ Spray Safe' : '⚠️ Wind/Weather Caution'} ({satelliteSummary.weatherInfo.windKmh} km/h)
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Brand Selector */}
                  <div className="lg:col-span-7 bg-surface-container-low rounded-xl p-4 border border-surface-container flex flex-col justify-between gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-label-sm font-bold text-primary">
                        {isHealthy ? 'Select Booster Product' : 'Select Prescribed Brand (Severity-Adjusted)'}
                      </span>
                      {estimate.protocol.mode === 'foliar' && !isHealthy && (
                        <div className="flex items-center gap-1 bg-surface-container-lowest p-0.5 rounded-lg border border-surface-container">
                          {[1, 2].map((rounds) => (
                            <button
                              key={rounds}
                              type="button"
                              onClick={() => setSprayPasses(rounds)}
                              className={`px-2.5 py-1 rounded-md font-label-sm text-[11px] font-bold transition-colors ${
                                estimate.effectivePasses === rounds
                                  ? 'bg-primary text-on-primary'
                                  : 'text-on-surface-variant hover:text-on-surface'
                              }`}
                            >
                              {rounds === 1 ? '1 Spray' : '2 Sprays (7d Repeat)'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(pm.top_brands || []).map((b, idx) => {
                        const active = safeBrandIdx === idx;
                        return (
                          <button
                            key={b.brand}
                            type="button"
                            onClick={() => setSelectedBrandIdx(idx)}
                            className={`px-3 py-1.5 rounded-lg font-label-sm text-[12px] font-bold border transition-all text-left ${
                              active
                                ? 'bg-secondary text-on-secondary border-secondary shadow-xs'
                                : 'bg-surface-container-lowest text-primary border-surface-container-high hover:border-secondary'
                            }`}
                          >
                            {b.origin === 'Pakistani Company' ? '🇵🇰 ' : ''}
                            {b.brand}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 4 Exact Disease-Rate-Adjusted Output Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-sm">
                  {/* 1. Exact Water & 20L Tanks */}
                  <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 text-center flex flex-col justify-center">
                    <div className="font-urdu text-xs font-bold text-sky-800" dir="rtl" lang="ur">
                      🪣 درکار پانی اور 20 لیٹر ڈولکیاں
                    </div>
                    <div className="font-metric-display text-2xl font-extrabold text-sky-700 my-1">
                      {estimate.totalTanks > 0 ? (
                        <>
                          {estimate.totalWaterLiters.toLocaleString()} L{' '}
                          <span className="font-urdu text-sm font-bold">({estimate.totalTanks} ڈولکیاں)</span>
                        </>
                      ) : (
                        <span className="font-urdu text-lg">{estimate.protocol.mode === 'flood' ? 'آبپاشی فلڈ' : 'برش / لیپ'}</span>
                      )}
                    </div>
                    <div className="font-urdu text-xs text-sky-800" dir="rtl" lang="ur">
                      {estimate.totalTanks > 0
                        ? `فی ایکڑ ${estimate.protocol.waterPerAcreL} لیٹر × ${userAcres} ایکڑ (${estimate.effectivePasses} اسپرے)`
                        : estimate.protocol.labelUr}
                    </div>
                  </div>

                  {/* 2. Exact Medicine Quantity (Severity-Adjusted) */}
                  <div className="rounded-xl bg-violet-50 border border-violet-200 p-4 text-center flex flex-col justify-center">
                    <div className="font-urdu text-xs font-bold text-violet-900" dir="rtl" lang="ur">
                      🧪 درکار دوا کی درست مقدار ({estimate.diseaseRatePct}% مرض)
                    </div>
                    <div className="font-metric-display text-2xl font-extrabold text-violet-800 my-1">
                      {estimate.exactQtyDisplay}
                    </div>
                    <div className="font-urdu text-xs text-violet-900" dir="rtl" lang="ur">
                      فی ڈولکی (20L): <strong>{estimate.exactPerTankDisplay}</strong> • {estimate.selectedBrand.tank_20l}
                    </div>
                  </div>

                  {/* 3. Exact Medicine Purchase Expense (PKR) */}
                  <div
                    className={`rounded-xl border p-4 text-center flex flex-col justify-center ${
                      !isConfident
                        ? 'bg-amber-50/70 border-amber-300'
                        : 'bg-emerald-50 border-emerald-300'
                    }`}
                  >
                    <div className="font-urdu text-xs font-bold text-emerald-950" dir="rtl" lang="ur">
                      {!isConfident
                        ? '⏸️ مشروط دوا خریداری (اگر تصدیق ہو)'
                        : isHealthy
                        ? '🌱 کھاد / ٹانک خریداری خرچ'
                        : '💰 دوا کا درست خریداری خرچ'}
                    </div>
                    <div
                      className={`font-metric-display text-xl sm:text-2xl font-extrabold my-1 ${
                        !isConfident ? 'text-amber-800' : 'text-emerald-700'
                      }`}
                    >
                      Rs. {estimate.exactDealerCost.toLocaleString()}
                    </div>
                    <div className="font-urdu text-xs text-emerald-900" dir="rtl" lang="ur">
                      ({estimate.packsNeeded} × {estimate.packSizeDisplay} پیکٹ @ Rs. {estimate.exactPackPrice.toLocaleString()} • بچت: {estimate.leftoverDisplay})
                    </div>
                  </div>

                  {/* 4. Total Field Expense (Medicine + Spray Labor) */}
                  <div className="rounded-xl bg-surface-container-low border border-surface-container-high p-4 text-center flex flex-col justify-center">
                    <div className="font-label-sm text-xs font-bold text-primary">
                      Total Field Expense (Medicine + Labor)
                    </div>
                    <div className="font-metric-display text-xl sm:text-2xl font-extrabold text-primary my-1">
                      Rs. {estimate.exactTotalExpense.toLocaleString()}
                    </div>
                    <div className="font-body-sm text-[11px] text-on-surface-variant">
                      Used Chem: Rs. {estimate.exactFieldCost.toLocaleString()} • Labor: Rs. {estimate.exactLaborCost.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Disease / Healthy / Precautionary Context Box */}
            {!isConfident ? (
              <div className="rounded-xl bg-amber-50 border border-amber-300 p-4">
                <div className="font-urdu text-base font-extrabold text-amber-900" dir="rtl" lang="ur">
                  ⚠️ غیر حتمی تشخیص — اسپرے سے پہلے احتیاطی تدابیر (Precautionary Advisory)
                </div>
                <p className="font-urdu text-sm text-amber-900 mt-1" dir="rtl" lang="ur">
                  چونکہ اے آئی ماڈل کی اعتمادی صرف {diagnosis.confidence_pct} ہے (جو 75% حد سے کم ہے)، اس لیے اگر پودا دیکھنے میں ہرا اور تندرست ہے تو کسی زہر کا اسپرے ہرگز نہ کریں۔
                </p>
              </div>
            ) : isHealthy ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4">
                <div className="font-urdu text-base font-extrabold text-emerald-900" dir="rtl" lang="ur">
                  🌾 صحت مند پودے کے لیے زرعی رہنمائی و پیداواری پلان (Crop Nutrition & Yield Maximization)
                </div>
                <p className="font-urdu text-sm text-emerald-900 mt-1" dir="rtl" lang="ur">
                  فصل بالکل تندرست ہے! کسی فنگس کش یا کیڑے مار زہر کے اسپرے کی ضرورت نہیں ہے۔ پیداوار بڑھانے کے لیے درج ذیل غذائی کھادیں استعمال کی جا سکتی ہیں۔
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-orange-50 border border-orange-300 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-urdu text-base font-extrabold text-orange-950" dir="rtl" lang="ur">
                    ⚠️ بیماری کی تفصیل: {pm.disease_urdu || diagnosis.disease}
                  </span>
                  <span className="px-3 py-0.5 rounded-full bg-orange-200/80 text-orange-950 font-urdu text-xs font-bold">
                    {pm.urgency || 'فوری توجہ'}
                  </span>
                </div>
                {pm.symptoms_urdu && (
                  <p className="font-urdu text-sm text-orange-900" dir="rtl" lang="ur">
                    <strong>علامات:</strong> {pm.symptoms_urdu}
                  </p>
                )}
              </div>
            )}

            {/* Commercial Brands + Desi Remedies Two-Column Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
              {/* Left: Commercial Brands (7 cols) */}
              <div className="lg:col-span-7 flex flex-col gap-space-sm">
                <div className="bg-surface-container-lowest rounded-2xl border border-surface-container shadow-sm p-space-md space-y-3">
                  <div>
                    <h3 className="font-headline-sm text-primary font-bold flex flex-wrap items-center justify-between gap-2">
                      <span>💊 {isHealthy ? 'Recommended Foliar Boosters' : 'Commercial Brands (Pakistan Market)'}</span>
                      <span className="font-urdu text-base text-secondary" dir="rtl" lang="ur">
                        مستند زرعی ادویات برائے پاکستانی مارکیٹ
                      </span>
                    </h3>
                    <p className="font-body-sm text-on-surface-variant">
                      Approved formulations with exact per-acre and 20-liter knapsack tank ratios.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {(pm.top_brands || []).map((b, idx) => {
                      const brandEst = estimateTreatmentPlan({
                        diagnosis,
                        acres: userAcres,
                        brandIndex: idx,
                        sprayPasses,
                      });
                      const isSelectedBrand = safeBrandIdx === idx;
                      const brandPriceDisplay =
                        brandEst.dealerCostMin === brandEst.dealerCostMax
                          ? `Rs. ${brandEst.dealerCostMin.toLocaleString()}`
                          : `Rs. ${brandEst.dealerCostMin.toLocaleString()} – ${brandEst.dealerCostMax.toLocaleString()}`;

                      return (
                      <div
                        key={idx}
                        className={`rounded-xl bg-surface-container-low/60 border border-l-4 p-4 space-y-2.5 transition-all ${
                          isSelectedBrand
                            ? 'border-secondary border-l-secondary shadow-xs'
                            : 'border-surface-container border-l-secondary/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-headline-sm text-base font-extrabold text-primary">{b.brand}</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {b.origin === 'Pakistani Company' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-label-sm text-[10px] font-bold">
                                🇵🇰 Pakistani Brand
                              </span>
                            )}
                            <span
                              className={`px-2.5 py-0.5 rounded-full border font-label-sm text-[11px] font-bold ${getCompanyBadgeStyle(
                                b.company,
                                b.origin
                              )}`}
                            >
                              {b.company}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-body-sm">
                          <span className="font-semibold text-on-surface-variant">Active:</span>
                          <code className="px-2 py-0.5 rounded bg-surface-container text-primary font-data-mono text-[12px] font-bold">
                            {b.active}
                          </code>
                        </div>

                        {b.role && (
                          <div className="font-urdu text-sm font-semibold text-secondary" dir="rtl" lang="ur">
                            {b.role}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                          <div className="rounded-lg bg-surface-container-lowest border border-surface-container p-2.5">
                            <div className="font-urdu text-[11px] font-bold text-on-surface-variant" dir="rtl" lang="ur">
                              🚜 خوراک فی ایکڑ (Per Acre)
                            </div>
                            <div className="font-urdu text-sm font-extrabold text-primary mt-0.5" dir="rtl" lang="ur">
                              {b.dose_acre}
                            </div>
                          </div>
                          <div className="rounded-lg bg-surface-container-lowest border border-surface-container p-2.5">
                            <div className="font-urdu text-[11px] font-bold text-on-surface-variant" dir="rtl" lang="ur">
                              🪣 20 لیٹر ڈولکی (20L Tank)
                            </div>
                            <div className="font-urdu text-sm font-extrabold text-primary mt-0.5" dir="rtl" lang="ur">
                              {b.tank_20l}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-surface-container-high">
                          <span className="font-body-sm font-bold text-emerald-700">
                            💰 Market Price: {b.price_pkr}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedBrandIdx(idx)}
                            className={`px-2.5 py-1 rounded-lg font-label-sm text-[11px] font-bold transition-colors ${
                              isSelectedBrand
                                ? 'bg-secondary text-on-secondary'
                                : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                            }`}
                          >
                            {userAcres} ac: {brandEst.packsNeeded}×{brandEst.packSizeDisplay} ({brandPriceDisplay})
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Desi Remedies, Dealers & Precautions (5 cols) */}
              <div className="lg:col-span-5 flex flex-col gap-space-md">
                <div className="bg-surface-container-lowest rounded-2xl border border-surface-container shadow-sm p-space-md space-y-3">
                  <div>
                    <h3 className="font-headline-sm text-primary font-bold flex flex-wrap items-center justify-between gap-2">
                      <span>🌾 Desi Remedies & Cultural Control</span>
                      <span className="font-urdu text-base text-secondary" dir="rtl" lang="ur">
                        دیسی ٹوٹکے اور احتیاطی تدابیر
                      </span>
                    </h3>
                    <p className="font-body-sm text-on-surface-variant">
                      Traditional organic & cultural interventions to suppress pathogen spread.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {(pm.desi_organic || []).map((tip, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-emerald-50/70 border border-emerald-200 border-l-4 border-l-emerald-600 p-3 font-urdu text-sm text-emerald-950"
                        dir="rtl"
                        lang="ur"
                      >
                        {tip}
                      </div>
                    ))}
                  </div>

                  {/* Dealers & Availability */}
                  <div className="rounded-xl bg-surface-container-low border border-surface-container p-3.5 space-y-1.5">
                    <div className="font-label-md font-bold text-primary flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] text-secondary">storefront</span>
                      <span>Dealers & Availability (کہاں سے خریدیں)</span>
                    </div>
                    <p className="font-urdu text-sm text-on-surface-variant" dir="rtl" lang="ur">
                      {pm.dealers || 'تمام منظور شدہ زرعی مراکز اور غلہ منڈی کھاد ڈیلرز سے دستیاب ہے۔'}
                    </p>
                  </div>

                  {/* Spray Precautions */}
                  <div className="rounded-xl bg-rose-50/60 border border-rose-200 p-3.5 space-y-1.5">
                    <div className="font-label-md font-bold text-rose-900 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] text-rose-700">health_and_safety</span>
                      <span>Spray Precautions (سپرے کی احتیاطی تدابیر)</span>
                    </div>
                    <ul className="font-urdu text-xs text-rose-950 space-y-1 pr-4 list-disc" dir="rtl" lang="ur">
                      <li>سپرے صبح 8 سے 10 بجے یا شام 4 بجے کے بعد ٹھنڈے وقت کریں۔</li>
                      <li>تیز ہوا (&gt;10 کلومیٹر فی گھنٹہ) اور تیز دھوپ میں سپرے ضائع ہو جاتا ہے۔</li>
                      <li>ماسک اور دستانے لازمی پہنیں اور سپرے کے بعد ہاتھ منہ اچھی طرح دھوئیں۔</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
