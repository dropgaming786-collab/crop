"""
AgroLens Edge - Model Architecture
Transfer-learned MobileNetV3-Small with differential parameter groups.
"""
from typing import Tuple, List, Dict
from pathlib import Path

import torch
import torch.nn as nn
import torchvision.models as models

from src.config import NUM_CLASSES, BACKBONE_LR, CLASSIFIER_LR


def build_model(num_classes: int = NUM_CLASSES, pretrained: bool = True) -> nn.Module:
    """
    Builds MobileNetV3-Small model with replaced classifier head.
    Pretrained ImageNet-1K weights are loaded once and cached locally.
    """
    weights = models.MobileNet_V3_Small_Weights.IMAGENET1K_V1 if pretrained else None
    model = models.mobilenet_v3_small(weights=weights)

    # In MobileNetV3-Small:
    # model.classifier is Sequential(
    #   [0] Linear(in_features, 1024),
    #   [1] Hardswish(),
    #   [2] Dropout(p=0.2),
    #   [3] Linear(1024, 1000)
    # )
    in_features = model.classifier[3].in_features
    model.classifier[3] = nn.Linear(in_features, num_classes)

    # Initialize new classifier weights
    nn.init.normal_(model.classifier[3].weight, 0, 0.01)
    nn.init.zeros_(model.classifier[3].bias)

    return model


def freeze_backbone(model: nn.Module) -> None:
    """
    Freezes convolutional backbone (model.features) for Phase 1 transfer learning.
    Only the classifier head remains trainable.
    """
    for param in model.features.parameters():
        param.requires_grad = False


def unfreeze_backbone(model: nn.Module) -> None:
    """
    Unfreezes all model parameters for Phase 2 fine-tuning.
    """
    for param in model.parameters():
        param.requires_grad = True


def get_param_groups(
    model: nn.Module,
    backbone_lr: float = BACKBONE_LR,
    classifier_lr: float = CLASSIFIER_LR
) -> List[Dict]:
    """
    Returns parameter groups with differential learning rates:
    - Backbone (features): lower LR (3e-5)
    - Classifier head: higher LR (3e-4)
    """
    backbone_params = [p for p in model.features.parameters() if p.requires_grad]
    classifier_params = [p for p in model.classifier.parameters() if p.requires_grad]

    groups = []
    if backbone_params:
        groups.append({"params": backbone_params, "lr": backbone_lr})
    if classifier_params:
        groups.append({"params": classifier_params, "lr": classifier_lr})

    return groups


def count_parameters(model: nn.Module) -> Tuple[int, int]:
    """
    Returns (total_params, trainable_params).
    """
    total = sum(p.numel() for p in model.parameters())
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    return total, trainable


def load_checkpoint(checkpoint_path: Path, num_classes: int = NUM_CLASSES, device=None) -> nn.Module:
    """
    Loads saved weights into MobileNetV3-Small and sets eval mode.
    """
    model = build_model(num_classes=num_classes, pretrained=False)
    state = torch.load(checkpoint_path, map_location="cpu", weights_only=False)
    if "model_state_dict" in state:
        model.load_state_dict(state["model_state_dict"])
    else:
        model.load_state_dict(state)

    if device is not None:
        model = model.to(device)

    model.eval()
    return model
