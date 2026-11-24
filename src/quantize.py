"""
AgroLens Edge - ONNX Export & INT8 Quantization Engine
Converts PyTorch checkpoint into a sub-5 MB INT8 quantized ONNX artifact with sub-100 ms edge latency.
"""
import sys
import time
import argparse
from pathlib import Path
from typing import Dict, Tuple

import numpy as np
import torch
import onnx
from onnxruntime.quantization import quantize_dynamic, QuantType
import onnxruntime as ort

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import (
    BEST_MODEL_PATH,
    ONNX_FP32_PATH,
    ONNX_INT8_PATH,
    MODELS_DIR,
    NUM_CLASSES,
    IMAGE_SIZE
)
from src.model import load_checkpoint, build_model


def export_to_onnx(
    checkpoint_path: Path = BEST_MODEL_PATH,
    output_path: Path = ONNX_FP32_PATH,
    num_classes: int = NUM_CLASSES
) -> Path:
    """
    Exports MobileNetV3-Small from PyTorch checkpoint to ONNX FP32 format.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    print(f"📦 Loading PyTorch checkpoint: {checkpoint_path}")

    if checkpoint_path.exists():
        model = load_checkpoint(checkpoint_path, num_classes=num_classes)
    else:
        print("⚠️ Checkpoint not found, building un-trained model architecture for export validation.")
        model = build_model(num_classes=num_classes, pretrained=True)

    model.eval()
    model.cpu()

    dummy_input = torch.randn(1, 3, IMAGE_SIZE, IMAGE_SIZE, dtype=torch.float32)

    print(f"🔄 Exporting to ONNX FP32 at: {output_path}")
    torch.onnx.export(
        model,
        dummy_input,
        str(output_path),
        export_params=True,
        opset_version=17,
        do_constant_folding=True,
        input_names=["leaf_image"],
        output_names=["disease_prediction"],
        dynamic_axes={
            "leaf_image": {0: "batch_size"},
            "disease_prediction": {0: "batch_size"}
        }
    )

    # Validate ONNX structure
    onnx_model = onnx.load(str(output_path))
    onnx.checker.check_model(onnx_model)
    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(f"✅ ONNX FP32 model verified! File size: {size_mb:.2f} MB")
    return output_path


def quantize_int8(
    input_path: Path = ONNX_FP32_PATH,
    output_path: Path = ONNX_INT8_PATH
) -> Tuple[Path, float]:
    """
    Applies INT8 Post-Training Dynamic Quantization via ONNX Runtime.
    Compresses model to meet PRD requirement: < 5 MB footprint.
    """
    print(f"⚡ Applying INT8 Dynamic Quantization to: {input_path}")
    output_path.parent.mkdir(parents=True, exist_ok=True)

    quantize_dynamic(
        model_input=str(input_path),
        model_output=str(output_path),
        weight_type=QuantType.QInt8
    )

    size_mb = output_path.stat().st_size / (1024 * 1024)
    status = "✅ PASS (< 5 MB)" if size_mb < 5.0 else "⚠️ WARNING"
    print(f"🎉 INT8 Quantization Complete! Artifact: {output_path}")
    print(f"   Size: {size_mb:.2f} MB [{status}]")
    return output_path, size_mb


def benchmark_model(onnx_path: Path, num_warmup: int = 10, num_runs: int = 100) -> Dict:
    """
    Benchmarks ONNX inference latency across available providers (DirectML GPU or CPU).
    Target: < 100 ms median latency (PRD Table 14).
    """
    available_providers = ort.get_available_providers()
    providers = []
    if "DmlExecutionProvider" in available_providers:
        providers.append("DmlExecutionProvider")
    providers.append("CPUExecutionProvider")

    session = ort.InferenceSession(str(onnx_path), providers=providers)
    active_provider = session.get_providers()[0]
    input_name = session.get_inputs()[0].name

    dummy_input = np.random.randn(1, 3, IMAGE_SIZE, IMAGE_SIZE).astype(np.float32)

    # Warmup
    for _ in range(num_warmup):
        session.run(None, {input_name: dummy_input})

    # Benchmark loop
    latencies = []
    for _ in range(num_runs):
        start = time.perf_counter()
        session.run(None, {input_name: dummy_input})
        latencies.append((time.perf_counter() - start) * 1000.0)

    latencies = np.array(latencies)
    median_ms = float(np.median(latencies))
    mean_ms = float(np.mean(latencies))
    p95_ms = float(np.percentile(latencies, 95))
    min_ms = float(np.min(latencies))

    return {
        "provider": active_provider,
        "median_ms": median_ms,
        "mean_ms": mean_ms,
        "p95_ms": p95_ms,
        "min_ms": min_ms,
        "size_mb": onnx_path.stat().st_size / (1024 * 1024)
    }


def run_quantization_pipeline(checkpoint_path: Path = BEST_MODEL_PATH):
    """
    Executes full pipeline: PyTorch -> ONNX FP32 -> ONNX INT8 -> Benchmark & Verification.
    """
    print("\n" + "=" * 65)
    print(" 🛠️ AGROLENS EDGE - MODEL EXPORT & INT8 QUANTIZATION PIPELINE")
    print("=" * 65)

    # 1. Export FP32
    fp32_path = export_to_onnx(checkpoint_path=checkpoint_path, output_path=ONNX_FP32_PATH)

    # 2. Quantize INT8
    int8_path, int8_size = quantize_int8(input_path=fp32_path, output_path=ONNX_INT8_PATH)

    # 3. Benchmark both
    print("\n⏱️ Benchmarking FP32 vs INT8 models (100 runs each)...")
    fp32_stats = benchmark_model(fp32_path)
    int8_stats = benchmark_model(int8_path)

    print("\n" + "=" * 65)
    print(" 📊 PERFORMANCE & QUANTIZATION COMPARISON")
    print("=" * 65)
    print(f"{'Metric':<25} | {'FP32 ONNX':<15} | {'INT8 Quantized':<15}")
    print("-" * 65)
    print(f"{'Active Provider':<25} | {fp32_stats['provider']:<15} | {int8_stats['provider']:<15}")
    print(f"{'Model File Size':<25} | {fp32_stats['size_mb']:.2f} MB{'':<7} | {int8_stats['size_mb']:.2f} MB (Target < 5 MB)")
    print(f"{'Median Latency':<25} | {fp32_stats['median_ms']:.2f} ms{'':<7} | {int8_stats['median_ms']:.2f} ms (Target < 100 ms)")
    print(f"{'95th Percentile Latency':<25} | {fp32_stats['p95_ms']:.2f} ms{'':<7} | {int8_stats['p95_ms']:.2f} ms")
    print(f"{'Throughput (FPS)':<25} | {1000.0/fp32_stats['median_ms']:.1f} FPS{'':<7} | {1000.0/int8_stats['median_ms']:.1f} FPS")
    print("=" * 65)

    is_kpi_met = int8_stats["size_mb"] < 5.0 and int8_stats["median_ms"] < 100.0
    print(f"🏁 Acceptance Verdict: {'✅ ALL EDGE KPIs MET' if is_kpi_met else '⚠️ REVIEW REQUIRED'}\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export & Quantize AgroLens Edge Model")
    parser.add_argument("--checkpoint", type=Path, default=BEST_MODEL_PATH, help="Path to best PyTorch checkpoint")
    args = parser.parse_args()
    run_quantization_pipeline(checkpoint_path=args.checkpoint)
