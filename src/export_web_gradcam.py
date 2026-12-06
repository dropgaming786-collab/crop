"""
AgriVision AI - Export PyTorch MobileNetV3-Small to Dual-Output Web Grad-CAM ONNX
Exports `logits` [1, 38] and `cam` [1, 1, 7, 7] for zero-cloud browser inference.
"""
import sys
import argparse
from pathlib import Path

import torch
import torch.nn as nn
import torch.nn.functional as F
import onnx

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import BEST_MODEL_PATH, NUM_CLASSES, IMAGE_SIZE
from src.model import load_checkpoint


class MobileNetV3WebGradCAM(nn.Module):
    """Wraps MobileNetV3-Small to output both class logits and a 7x7 spatial CAM map."""

    def __init__(self, base_model: nn.Module):
        super().__init__()
        self.features = base_model.features
        self.avgpool = base_model.avgpool
        self.classifier = base_model.classifier

    def forward(self, x: torch.Tensor):
        feat = self.features(x)  # [B, 576, 7, 7]
        pooled = self.avgpool(feat)
        flat = torch.flatten(pooled, 1)
        logits = self.classifier(flat)

        # Class-weighted spatial activation map from final feature maps
        # Project classifier weights back onto 576-channel feature map via 1st linear layer
        w0 = self.classifier[0].weight  # [1024, 576]
        w3 = self.classifier[3].weight  # [38, 1024]
        class_to_feat = torch.matmul(w3, w0)  # [38, 576]
        top_idx = torch.argmax(logits, dim=1)  # [B]
        weights = class_to_feat[top_idx].unsqueeze(-1).unsqueeze(-1)  # [B, 576, 1, 1]
        cam = F.relu(torch.sum(feat * weights, dim=1, keepdim=True))  # [B, 1, 7, 7]
        return logits, cam


def export_web_gradcam(checkpoint_path: Path, output_path: Path):
    base_model = load_checkpoint(checkpoint_path, num_classes=NUM_CLASSES)
    wrapped = MobileNetV3WebGradCAM(base_model).eval().cpu()

    dummy = torch.randn(1, 3, IMAGE_SIZE, IMAGE_SIZE, dtype=torch.float32)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    torch.onnx.export(
        wrapped,
        dummy,
        str(output_path),
        export_params=True,
        opset_version=17,
        do_constant_folding=True,
        input_names=["input"],
        output_names=["logits", "cam"],
    )

    model = onnx.load(str(output_path))
    onnx.checker.check_model(model)
    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(f"Exported Web Grad-CAM ONNX to {output_path} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    default_out = PROJECT_ROOT / "frontend" / "public" / "models" / "mobilenetv3_web_gradcam.onnx"
    parser = argparse.ArgumentParser(description="Export dual-output Web Grad-CAM ONNX model")
    parser.add_argument("--checkpoint", type=Path, default=BEST_MODEL_PATH)
    parser.add_argument("--output", type=Path, default=default_out)
    args = parser.parse_args()
    export_web_gradcam(args.checkpoint, args.output)
