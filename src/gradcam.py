"""
AgroLens Edge - Grad-CAM Explainability Module
Generates visual explanation heatmaps highlighting diseased leaf lesions (PRD Section 6.2).
"""
from typing import Optional, Tuple
from pathlib import Path

import numpy as np
import cv2
import matplotlib.pyplot as plt
from PIL import Image
import torch
import torch.nn as nn
import torch.nn.functional as F

from src.config import IMAGENET_MEAN, IMAGENET_STD, IMAGE_SIZE, GRADCAM_DIR


class GradCAM:
    """
    Gradient-weighted Class Activation Mapping for MobileNetV3-Small.
    Target layer defaults to model.features[-1] (the final inverted residual block).
    """
    def __init__(self, model: nn.Module, target_layer: Optional[nn.Module] = None):
        self.model = model
        self.model.eval()
        self.target_layer = target_layer or self.model.features[-1]

        self.activations: Optional[torch.Tensor] = None
        self.gradients: Optional[torch.Tensor] = None

        # Register forward and backward hooks
        self._forward_hook = self.target_layer.register_forward_hook(self._save_activations)
        self._backward_hook = self.target_layer.register_full_backward_hook(self._save_gradients)

    def _save_activations(self, module, input, output):
        self.activations = output.detach()

    def _save_gradients(self, module, grad_input, grad_output):
        self.gradients = grad_output[0].detach()

    def generate(self, input_tensor: torch.Tensor, target_class: Optional[int] = None) -> Tuple[np.ndarray, int, float]:
        """
        Computes Grad-CAM heatmap for a single input image tensor (1, 3, 224, 224).
        Runs on CPU for reliable gradient hook extraction.

        Returns:
            (cam_heatmap [224, 224], predicted_class_idx, confidence_prob)
        """
        # Ensure model & tensor are on CPU for Grad-CAM
        original_device = next(self.model.parameters()).device
        self.model.cpu()
        x = input_tensor.cpu().clone().requires_grad_(True)

        logits = self.model(x)
        probs = F.softmax(logits, dim=1)
        pred_class = logits.argmax(dim=1).item()
        confidence = probs[0, pred_class].item()

        if target_class is None:
            target_class = pred_class

        self.model.zero_grad()
        # Backward pass on the score of the target class
        score = logits[0, target_class]
        score.backward()

        # Global average pooling of gradients: weights alpha_k
        # gradients: [1, C, H, W], activations: [1, C, H, W]
        weights = torch.mean(self.gradients, dim=(2, 3), keepdim=True)  # [1, C, 1, 1]
        cam = torch.sum(weights * self.activations, dim=1, keepdim=True)  # [1, 1, H, W]

        # Apply ReLU to retain features that have a positive influence on the target class
        cam = F.relu(cam)

        # Upsample to input image size
        cam = F.interpolate(cam, size=(IMAGE_SIZE, IMAGE_SIZE), mode="bilinear", align_corners=False)
        cam = cam.squeeze().numpy()

        # Normalize to [0, 1]
        cam_min, cam_max = cam.min(), cam.max()
        if cam_max - cam_min > 1e-8:
            cam = (cam - cam_min) / (cam_max - cam_min)
        else:
            cam = np.zeros_like(cam)

        # Restore model to original device
        if str(original_device) != "cpu":
            self.model.to(original_device)

        return cam, pred_class, confidence

    def remove_hooks(self):
        """Clean up hooks when done."""
        self._forward_hook.remove()
        self._backward_hook.remove()


def overlay_cam_on_image(
    image: Image.Image,
    cam_heatmap: np.ndarray,
    alpha: float = 0.45,
    colormap: int = cv2.COLORMAP_JET
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Overlays normalized [0, 1] cam_heatmap onto PIL image.
    Returns (heatmap_rgb, overlay_rgb) as uint8 numpy arrays.
    """
    img_rgb = np.array(image.convert("RGB"))
    h, w, _ = img_rgb.shape

    # Resize heatmap to match original image dimensions
    heatmap_resized = cv2.resize(cam_heatmap, (w, h))
    heatmap_uint8 = np.uint8(255 * heatmap_resized)

    # Colorize with JET colormap (blue = cold, red = hot lesion focus)
    heatmap_bgr = cv2.applyColorMap(heatmap_uint8, colormap)
    heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)

    # Blend
    overlay = np.uint8(alpha * heatmap_rgb + (1.0 - alpha) * img_rgb)
    return heatmap_rgb, overlay


def visualize_gradcam(
    image_path: Path,
    cam_heatmap: np.ndarray,
    prediction_name: str,
    confidence: float,
    save_path: Optional[Path] = None
) -> plt.Figure:
    """
    Creates a 3-panel explanation figure:
    [Original Leaf] | [Grad-CAM Lesion Heatmap] | [Diagnostic Overlay]
    """
    image = Image.open(image_path).convert("RGB")
    heatmap_rgb, overlay_rgb = overlay_cam_on_image(image, cam_heatmap)

    fig, axes = plt.subplots(1, 3, figsize=(15, 5))
    axes[0].imshow(image)
    axes[0].set_title("Input Leaf Image", fontsize=12, fontweight="bold")
    axes[0].axis("off")

    axes[1].imshow(heatmap_rgb)
    axes[1].set_title("Grad-CAM Lesion Activation", fontsize=12, fontweight="bold")
    axes[1].axis("off")

    axes[2].imshow(overlay_rgb)
    axes[2].set_title("Diagnostic Overlay", fontsize=12, fontweight="bold")
    axes[2].axis("off")

    status = "CONFIDENT" if confidence >= 0.75 else "UNCERTAIN"
    fig.suptitle(
        f"AgroLens Diagnosis: {prediction_name} | Confidence: {confidence:.1%} [{status}]",
        fontsize=14,
        fontweight="bold",
        y=1.02
    )
    plt.tight_layout()

    if save_path:
        save_path = Path(save_path)
        save_path.parent.mkdir(parents=True, exist_ok=True)
        fig.savefig(save_path, bbox_inches="tight", dpi=150)
        plt.close(fig)

    return fig
