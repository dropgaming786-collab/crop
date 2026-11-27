import React from 'react';

export default function ModelDetailsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-inverse-surface/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-surface-container-lowest rounded-2xl shadow-2xl p-space-lg flex flex-col justify-between border border-surface-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-center justify-between pb-space-sm border-b border-surface-container">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[24px]">memory</span>
              <div>
                <h3 className="font-headline-sm text-headline-sm text-primary font-bold">
                  AgriVision Edge Inference Architecture
                </h3>
                <p className="font-body-sm text-[11px] text-on-surface-variant">
                  Quantized Edge Checkpoint • Offline Browser WASM / ONNX Runtime
                </p>
              </div>
            </div>
            <button
              className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              onClick={onClose}
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>

          <div className="mt-space-md space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container">
                <span className="text-[11px] font-label-sm text-on-surface-variant block uppercase font-medium">Model Checkpoint</span>
                <span className="font-data-mono font-bold text-headline-sm text-primary">v4.2.1 INT8</span>
                <span className="text-[10px] text-on-surface-variant block mt-0.5 font-mono">1.73 MB (ONNX Static)</span>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container">
                <span className="text-[11px] font-label-sm text-on-surface-variant block uppercase font-medium">Top-1 Accuracy</span>
                <span className="font-data-mono font-bold text-headline-sm text-secondary">98.4%</span>
                <span className="text-[10px] text-on-surface-variant block mt-0.5">38 Pathology Classes</span>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container">
                <span className="text-[11px] font-label-sm text-on-surface-variant block uppercase font-medium">Inference Latency</span>
                <span className="font-data-mono font-bold text-headline-sm text-on-surface">42 ms</span>
                <span className="text-[10px] text-secondary font-semibold block mt-0.5">WebGPU / Metal</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container">
              <span className="font-label-sm text-label-sm font-bold text-on-surface block mb-1">
                Local Checkpoints in Repository:
              </span>
              <ul className="space-y-1 font-body-sm text-[12px] text-on-surface-variant">
                <li className="flex items-center justify-between font-mono">
                  <span>models/mobilenetv3_int8.onnx</span>
                  <span className="font-bold text-secondary">1.73 MB (Active Runtime)</span>
                </li>
                <li className="flex items-center justify-between font-mono">
                  <span>models/mobilenetv3_fp32.onnx</span>
                  <span className="text-on-surface-variant">6.24 MB (Full Precision)</span>
                </li>
                <li className="flex items-center justify-between font-mono">
                  <span>models/mobilenetv3_best.pth</span>
                  <span className="text-on-surface-variant">6.37 MB (PyTorch Checkpoint)</span>
                </li>
              </ul>
            </div>

            <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm text-[12px] text-on-surface-variant">
              <span className="font-label-sm font-bold text-on-surface block mb-0.5">Zero-Telemetry Privacy Guarantee:</span>
              Leaf imagery never leaves your physical device hardware buffer. Pre-processing, multi-spectral contrast normalization, tensor inference, and damage bounding are executed 100% on the local device.
            </div>
          </div>
        </div>

        <div className="pt-space-md border-t border-surface-container flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-primary-container text-on-primary font-label-md font-bold hover:bg-primary transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
