import React, { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [cloudServices, setCloudServices] = useState(null);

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
      sector: diagnosis.detected_sector,
      gps_coordinates: diagnosis.gps_coordinates,
      pakistan_market: diagnosis.pakistan_market,
    };
    downloadJsonFile(`AgriVision_Diagnosis_${diagnosis.scan_id}.json`, exportPayload);
    showToast(`Exported diagnosis & prescription: AgriVision_Diagnosis_${diagnosis.scan_id}.json`);
  };

  const handlePrintPrescription = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-surface font-body-md text-on-surface antialiased flex flex-col">
      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-primary text-on-primary px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 z-[70] border border-secondary-fixed/30 max-w-sm print:hidden">
          <span className="material-symbols-outlined text-secondary-fixed text-[22px]">check_circle</span>
          <div>
            <div className="font-label-md font-bold text-white">AgriVision AI</div>
            <div className="font-body-sm text-[12px] opacity-95 text-on-primary-container">{toastMessage}</div>
          </div>
        </div>
      )}

      {/* Real Webcam Camera Reticle Modal */}
      <CameraModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={handleCaptureFromCamera}
      />

      {/* Focused Sidebar (Only Working Modules) */}
      <Sidebar
        currentView={currentView}
        setCurrentView={setCurrentView}
        engineStatus={engineStatus}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="lg:pl-72 print:pl-0 flex-1 flex flex-col">
        <Header
          currentView={currentView}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          engineStatus={engineStatus}
          hasDiagnosis={!!diagnosis}
          onExportDiagnosis={handleExportDiagnosis}
          onPrintPrescription={handlePrintPrescription}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <main className="w-full pt-16 print:pt-0 bg-surface px-3 sm:px-gutter-desktop flex-1">
          {currentView === 'field-scanner' ? (
            <FieldScanner
              samples={CALIBRATION_SAMPLES}
              diagnosis={diagnosis}
              isAnalyzing={isAnalyzing}
              errorMessage={errorMessage}
              engineStatus={engineStatus}
              cloudServices={cloudServices}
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
    </div>
  );
}
