import React, { useEffect, useRef, useState } from 'react';
import Header from './components/Header';
import CameraModal from './components/CameraModal';
import FieldScanner from './pages/FieldScanner';
import ScanHistory from './pages/ScanHistory';
import { downloadJsonFile } from './utils/exportHelpers';
import {
  CALIBRATION_SAMPLES,
  fetchCloudStatus,
  getOnnxSession,
  runBrowserDiagnosis,
} from './utils/edgeInference';

export default function App() {
  const [currentView, setCurrentView] = useState('field-scanner'); // 'field-scanner' | 'scan-history'
  const [searchQuery, setSearchQuery] = useState('');
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isSatelliteModalOpen, setIsSatelliteModalOpen] = useState(false);
  const [satelliteSummary, setSatelliteSummary] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [cloudServices, setCloudServices] = useState(null);
  const globalUploadInputRef = useRef(null);

  // Client-side ONNX Runtime Web engine state
  const [engineStatus, setEngineStatus] = useState({
    status: 'loading',
    provider: 'Initializing WASM...',
    model_path: 'mobilenetv3_web_gradcam.onnx',
    gradcam_ready: true,
  });
  const [diagnosis, setDiagnosis] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  // Preload ONNX WebAssembly model in the browser on mount
  useEffect(() => {
    let mounted = true;
    fetchCloudStatus().then((services) => {
      if (mounted && services) setCloudServices(services);
    });
    getOnnxSession()
      .then(() => {
        if (mounted) {
          setEngineStatus({
            status: 'ok',
            provider: 'ONNX WebAssembly (Edge)',
            model_path: 'mobilenetv3_web_gradcam.onnx',
            gradcam_ready: true,
          });
        }
      })
      .catch((err) => {
        if (mounted) {
          setEngineStatus({
            status: 'error',
            provider: err?.message || 'WASM init error',
            model_path: 'mobilenetv3_web_gradcam.onnx',
            gradcam_ready: false,
          });
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const executeDiagnosis = async (imageSource, filename) => {
    setIsAnalyzing(true);
    setErrorMessage(null);
    setCurrentView('field-scanner');
    try {
      const data = await runBrowserDiagnosis(imageSource, filename);
      setEngineStatus({
        status: 'ok',
        provider: data.provider,
        model_path: 'mobilenetv3_web_gradcam.onnx',
        gradcam_ready: true,
      });
      setDiagnosis(data);
      showToast(`${data.crop} — ${data.disease} (${data.confidence_pct}) • ${data.inference_ms} ms`);
    } catch (err) {
      setErrorMessage(`Edge AI inference failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDiagnoseFile = (file) => {
    executeDiagnosis(file, file.name || 'uploaded_leaf.jpg');
  };

  const handleDiagnoseSample = (sampleFilename) => {
    const sample = CALIBRATION_SAMPLES.find((s) => s.filename === sampleFilename);
    executeDiagnosis(sample ? sample.url : `./sample_leaves/${sampleFilename}`, sampleFilename);
  };

  const handleCaptureFromCamera = (file) => {
    setIsCameraModalOpen(false);
    executeDiagnosis(file, file.name || 'camera_capture.jpg');
  };

  const handleExportDiagnosis = () => {
    if (!diagnosis) return;
    const exportPayload = {
      scan_id: diagnosis.scan_id,
      timestamp: new Date().toISOString(),
      crop: diagnosis.crop,
      disease: diagnosis.disease,
      scientific_name: diagnosis.scientific_name,
      confidence: diagnosis.confidence,
      confidence_pct: diagnosis.confidence_pct,
      inference_ms: diagnosis.inference_ms,
      provider: diagnosis.provider,
      severity_stage: diagnosis.severity_stage,
      compromised_pct: diagnosis.compromised_pct,
      lesion_metrics: diagnosis.lesion_metrics,
      sector: diagnosis.detected_sector,
      gps_coordinates: diagnosis.gps_coordinates,
      satellite_field: satelliteSummary,
      pakistan_market: diagnosis.pakistan_market,
    };
    downloadJsonFile(`AgriVision_Diagnosis_${diagnosis.scan_id}.json`, exportPayload);
    showToast(`Exported diagnosis & prescription: AgriVision_Diagnosis_${diagnosis.scan_id}.json`);
  };

  const handlePrintPrescription = () => {
    window.print();
  };

  return (
    <div className="relative min-h-screen bg-[#090f0d] font-body-md text-emerald-50 antialiased flex flex-col">
      {/* Lush Crop Fields Background Image + Atmospheric Vignette */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-cover bg-center bg-no-repeat print:hidden"
        style={{ backgroundImage: "url('./crop-fields-bg.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-gradient-to-b from-[#07110d]/65 via-[#090f0d]/58 to-[#060d0a]/78 print:hidden"
      />
      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-[#111c18] text-emerald-50 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 z-[70] border border-emerald-400/40 max-w-sm print:hidden">
          <span className="material-symbols-outlined text-emerald-400 text-[22px]">check_circle</span>
          <div>
            <div className="font-label-md font-bold text-white">AgriVision AI</div>
            <div className="font-body-sm text-[12px] text-emerald-200/80">{toastMessage}</div>
          </div>
        </div>
      )}

      {/* Hidden quick-upload input triggered from top HUD bar */}
      <input
        ref={globalUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onClick={(e) => {
          e.target.value = '';
        }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleDiagnoseFile(f);
        }}
      />

      {/* Real Webcam Camera Reticle Modal */}
      <CameraModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={handleCaptureFromCamera}
      />

      {/* Full-Width Slim Top Telemetry Command Bar (Design 2 Enhanced) */}
      <Header
        currentView={currentView}
        setCurrentView={setCurrentView}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        engineStatus={engineStatus}
        diagnosis={diagnosis}
        satelliteSummary={satelliteSummary}
        onTriggerUpload={() => {
          setCurrentView('field-scanner');
          globalUploadInputRef.current?.click();
        }}
        onOpenCamera={() => {
          setCurrentView('field-scanner');
          setIsCameraModalOpen(true);
        }}
        onOpenSatellite={() => {
          setCurrentView('field-scanner');
          setIsSatelliteModalOpen(true);
        }}
        onExportDiagnosis={handleExportDiagnosis}
        onPrintPrescription={handlePrintPrescription}
      />

      {/* Full-Width Bento HUD Workspace */}
      <main className="relative z-10 w-full pt-16 print:pt-0 px-3 sm:px-6 flex-1 max-w-[1600px] mx-auto">
        {currentView === 'field-scanner' ? (
          <FieldScanner
            samples={CALIBRATION_SAMPLES}
            diagnosis={diagnosis}
            isAnalyzing={isAnalyzing}
            errorMessage={errorMessage}
            engineStatus={engineStatus}
            cloudServices={cloudServices}
            isSatelliteModalOpen={isSatelliteModalOpen}
            setIsSatelliteModalOpen={setIsSatelliteModalOpen}
            satelliteSummary={satelliteSummary}
            setSatelliteSummary={setSatelliteSummary}
            onDiagnoseFile={handleDiagnoseFile}
            onDiagnoseSample={handleDiagnoseSample}
            onOpenCamera={() => setIsCameraModalOpen(true)}
            onExportDiagnosis={handleExportDiagnosis}
            onPrintPrescription={handlePrintPrescription}
            onInvalidFile={(msg) => setErrorMessage(msg)}
          />
        ) : (
          <ScanHistory
            searchQuery={searchQuery}
            showToast={showToast}
            cloudServices={cloudServices}
            onOpenScanner={() => setCurrentView('field-scanner')}
          />
        )}
      </main>
    </div>
  );
}
