import React, { useEffect, useRef, useState } from 'react';

export default function CameraModal({ isOpen, onClose, onCapture }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const nativeCameraInputRef = useRef(null);

  const [facingMode, setFacingMode] = useState('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [isIframeBlocked, setIsIframeBlocked] = useState(false);
  const [resolutionText, setResolutionText] = useState('Initializing optical feed...');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      setCameraError(null);
      setIsIframeBlocked(false);
      setCameraReady(false);
      setResolutionText('Initializing optical feed...');
      stopCamera();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Live webcam stream is unavailable in this browser context (requires HTTPS or standalone tab). You can still capture directly using Native Device Camera below.'
        );
        return;
      }

      const acquireStream = async () => {
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch (primaryErr) {
          if (primaryErr?.name === 'OverconstrainedError' || primaryErr?.name === 'ConstraintNotSatisfiedError') {
            return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          }
          throw primaryErr;
        }
      };

      try {
        const stream = await acquireStream();

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const videoEl = videoRef.current;
        if (videoEl) {
          const markReady = () => {
            if (cancelled || !videoRef.current) return;
            const vw = videoRef.current.videoWidth;
            const vh = videoRef.current.videoHeight;
            if (vw > 0 && vh > 0) {
              setResolutionText(`${vw}×${vh}`);
              setCameraReady(true);
            }
          };

          videoEl.onloadedmetadata = () => {
            if (!videoRef.current) return;
            videoRef.current.play().then(markReady).catch(markReady);
          };
          videoEl.oncanplay = markReady;
          videoEl.srcObject = stream;

          if (videoEl.readyState >= 2) {
            videoEl.play().then(markReady).catch(markReady);
          }
        }
      } catch (err) {
        if (!cancelled) {
          const inIframe = (() => {
            try {
              return window.self !== window.top;
            } catch {
              return true;
            }
          })();

          if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
            setIsIframeBlocked(inIframe);
            setCameraError(
              inIframe
                ? 'Live webcam access is blocked inside the embedded Hugging Face preview frame. Open the standalone app link or use Native Device Camera below.'
                : 'Camera permission denied. Allow camera access in your browser address bar, or use Native Device Camera below.'
            );
          } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
            setCameraError(
              'No live webcam detected on this device. You can still upload a photo from your device or launch your phone camera below.'
            );
          } else if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
            setCameraError(
              'Your camera is currently in use by another application. Close the other app or upload an image file instead.'
            );
          } else {
            setCameraError(`Could not start live camera: ${err?.message || 'Unknown error'}`);
          }
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, facingMode]);

  if (!isOpen) return null;

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraReady) return;

    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, w, h);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera_capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
        stopCamera();
        onCapture(file);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleNativeCameraChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      stopCamera();
      onCapture(file);
    }
  };

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-6 bg-inverse-surface/80 backdrop-blur-md transition-opacity duration-300"
      onClick={() => {
        stopCamera();
        onClose();
      }}
      role="dialog"
    >
      <div
        className="relative w-full max-w-4xl bg-inverse-surface rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-outline-variant/30 max-h-[95vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hidden Canvas & Native Mobile Camera Input */}
        <canvas ref={canvasRef} className="hidden" />
        <input
          ref={nativeCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onClick={(e) => {
            e.target.value = '';
          }}
          onChange={handleNativeCameraChange}
        />

        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-space-md py-3 bg-inverse-surface border-b border-white/10">
          <div className="flex items-center gap-space-sm">
            <div className="flex items-center gap-2 bg-primary-container px-3 py-1.5 rounded-lg text-white font-label-md border border-white/10">
              <span className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-white/10 text-secondary-fixed font-data-mono text-[10px] font-bold uppercase tracking-wider">
                <span className={`w-1.5 h-1.5 rounded-full ${cameraReady ? 'bg-secondary-fixed animate-ping' : 'bg-amber-400'}`}></span>
                {cameraReady ? 'Live Feed' : cameraError ? 'Fallback' : 'Connecting'}
              </span>
              <span className="material-symbols-outlined text-[16px] text-secondary-fixed">photo_camera</span>
              <span className="text-label-sm font-semibold">Optical Reticle Camera</span>
            </div>
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">
              <span className="font-data-mono text-label-sm text-secondary-fixed font-bold">{resolutionText}</span>
            </div>
          </div>

          <div className="flex items-center gap-space-sm">
            <button
              type="button"
              onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-label-sm text-[12px] flex items-center gap-1.5 border border-white/10 transition-colors"
              title="Switch Front / Rear Camera"
            >
              <span className="material-symbols-outlined text-[16px]">cameraswitch</span>
              <span className="hidden sm:inline">Flip Camera</span>
            </button>
            <button
              type="button"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              title="Close Camera Reticle"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </div>

        {/* Live Video Reticle Viewport */}
        <div className="relative w-full aspect-video bg-black overflow-hidden flex items-center justify-center select-none">
          {cameraError ? (
            <div className="p-6 sm:p-8 text-center max-w-lg flex flex-col items-center gap-4 overflow-y-auto max-h-full">
              <div className="w-14 h-14 rounded-full bg-error/20 flex items-center justify-center text-error-container shrink-0">
                <span className="material-symbols-outlined text-[32px]">videocam_off</span>
              </div>
              <div>
                <h3 className="font-headline-sm text-white font-bold mb-1">Live Webcam Stream Unavailable</h3>
                <p className="font-body-sm text-white/75 leading-relaxed">{cameraError}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-lg bg-secondary text-white font-label-md font-bold hover:bg-secondary/90 transition-colors flex items-center gap-2 shadow-lg"
                >
                  <span className="material-symbols-outlined text-[18px]">add_a_photo</span>
                  <span>Take Photo / Pick Camera Image</span>
                </button>
                {isIframeBlocked && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-lg bg-primary-container text-secondary-fixed font-label-md font-bold hover:bg-primary transition-colors flex items-center gap-2 border border-secondary-fixed/30"
                  >
                    <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                    <span>Open Standalone App</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-lg bg-white/10 text-white font-label-md font-semibold hover:bg-white/20 transition-colors"
                >
                  Return to File Upload
                </button>
              </div>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />

              {/* Alignment Reticle Overlay */}
              <div className="absolute inset-0 pointer-events-none p-4 sm:p-8 flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 border-t-2 border-l-2 border-secondary-fixed/90 rounded-tl"></div>
                  <div className="flex items-center gap-2 bg-inverse-surface/85 backdrop-blur-md px-3 py-1 rounded-full border border-secondary-fixed/40 shadow-lg">
                    <span className="material-symbols-outlined text-secondary-fixed text-[16px] animate-pulse">center_focus_strong</span>
                    <span className="font-label-md text-white font-bold tracking-tight text-[11px] sm:text-[12px]">
                      Align leaf specimen inside reticle
                    </span>
                  </div>
                  <div className="w-8 h-8 sm:w-10 sm:h-10 border-t-2 border-r-2 border-secondary-fixed/90 rounded-tr"></div>
                </div>

                {/* Target Alignment Oval */}
                <div className="self-center relative flex items-center justify-center">
                  <div className="w-48 sm:w-88 h-32 sm:h-56 border-2 border-dashed border-secondary-fixed/80 rounded-[50%] flex items-center justify-center relative shadow-[0_0_25px_rgba(111,251,190,0.2)]">
                    <div className="w-8 h-px bg-secondary-fixed/80 absolute -left-4"></div>
                    <div className="w-8 h-px bg-secondary-fixed/80 absolute -right-4"></div>
                    <div className="h-8 w-px bg-secondary-fixed/80 absolute -top-4"></div>
                    <div className="h-8 w-px bg-secondary-fixed/80 absolute -bottom-4"></div>
                  </div>
                </div>

                <div className="flex justify-between items-end">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 border-b-2 border-l-2 border-secondary-fixed/90 rounded-bl"></div>
                  <div className="bg-inverse-surface/80 backdrop-blur px-3 py-1 rounded-full text-white/90 font-body-sm text-[10px] sm:text-[11px] border border-white/10">
                    Capture a single leaf clearly for highest AI confidence
                  </div>
                  <div className="w-8 h-8 sm:w-10 sm:h-10 border-b-2 border-r-2 border-secondary-fixed/90 rounded-br"></div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Shutter Bar */}
        <div className="px-space-md sm:px-space-lg py-3.5 bg-inverse-surface flex flex-wrap items-center justify-between gap-2 sm:gap-space-md border-t border-white/10">
          <div className="hidden sm:flex flex-col">
            <span className="font-label-sm text-white font-semibold">Live ONNX Diagnosis</span>
            <span className="font-data-mono text-[11px] text-white/60">Auto-runs inference + Grad-CAM</span>
          </div>

          <div className="flex items-center gap-2 mx-auto sm:mx-0">
            <button
              type="button"
              disabled={!cameraReady || !!cameraError}
              className="group relative flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-full bg-secondary hover:bg-secondary/90 disabled:opacity-40 disabled:cursor-not-allowed text-white font-label-md font-bold shadow-lg hover:scale-105 active:scale-95 transition-all"
              onClick={handleCaptureFrame}
            >
              <span className="material-symbols-outlined text-[20px]">photo_camera</span>
              <span>Capture &amp; Diagnose</span>
            </button>
            <button
              type="button"
              onClick={() => nativeCameraInputRef.current?.click()}
              className="px-3.5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-label-sm font-semibold transition-colors flex items-center gap-1.5 border border-white/15"
              title="Open phone / native OS camera app"
            >
              <span className="material-symbols-outlined text-[18px]">add_a_photo</span>
              <span className="hidden md:inline">Phone Camera</span>
            </button>
          </div>

          <button
            type="button"
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-label-md text-label-md transition-colors"
            onClick={() => {
              stopCamera();
              onClose();
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
