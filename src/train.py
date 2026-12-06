"""
AgroLens Edge - Model Training Pipeline
Two-phase transfer learning on MobileNetV3-Small with DirectML GPU acceleration,
class-weighted loss, cosine annealing, and validation Macro F1 early stopping.
"""
import sys
import json
import argparse
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import torch
import torch.nn as nn
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR
from sklearn.metrics import f1_score
from tqdm import tqdm
import matplotlib.pyplot as plt

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import (
    BEST_MODEL_PATH,
    CLASS_NAMES_PATH,
    RESULTS_DIR,
    MODELS_DIR,
    CLASS_NAMES,
    NUM_CLASSES,
    EPOCHS,
    BATCH_SIZE,
    BACKBONE_LR,
    CLASSIFIER_LR,
    FREEZE_EPOCHS,
    EARLY_STOP_PATIENCE,
    get_device
)
from src.dataset import build_dataloaders
from src.model import (
    build_model,
    freeze_backbone,
    unfreeze_backbone,
    get_param_groups,
    count_parameters
)


def train_one_epoch(
    model: nn.Module,
    dataloader: torch.utils.data.DataLoader,
    criterion: nn.Module,
    optimizer: torch.optim.Optimizer,
    device: torch.device
) -> Tuple[float, float]:
    """
    Runs one training epoch. Returns (avg_loss, accuracy).
    """
    model.train()
    running_loss = 0.0
    correct = 0
    total = 0

    pbar = tqdm(dataloader, desc="Training", leave=False)
    for images, labels in pbar:
        images = images.to(device)
        labels = labels.to(device)

        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()

        running_loss += loss.item() * images.size(0)
        _, preds = outputs.max(1)
        correct += preds.eq(labels).sum().item()
        total += labels.size(0)

        pbar.set_postfix({"loss": f"{loss.item():.4f}", "acc": f"{correct/total:.3f}"})

    epoch_loss = running_loss / max(total, 1)
    epoch_acc = correct / max(total, 1)
    return epoch_loss, epoch_acc


def validate(
    model: nn.Module,
    dataloader: torch.utils.data.DataLoader,
    criterion: nn.Module,
    device: torch.device
) -> Tuple[float, float, float]:
    """
    Evaluates validation set. Returns (avg_loss, accuracy, macro_f1).
    """
    model.eval()
    running_loss = 0.0
    all_preds = []
    all_labels = []

    with torch.no_grad():
        for images, labels in tqdm(dataloader, desc="Validating", leave=False):
            images = images.to(device)
            labels = labels.to(device)

            outputs = model(images)
            loss = criterion(outputs, labels)

            running_loss += loss.item() * images.size(0)
            _, preds = outputs.max(1)

            all_preds.extend(preds.cpu().numpy())
            all_labels.extend(labels.cpu().numpy())

    total = len(all_labels)
    val_loss = running_loss / max(total, 1)
    val_acc = np.mean(np.array(all_preds) == np.array(all_labels))
    macro_f1 = f1_score(all_labels, all_preds, average="macro", zero_division=0)

    return val_loss, val_acc, float(macro_f1)


def plot_curves(history: Dict[str, List[float]], save_path: Path):
    """
    Plots training and validation loss, accuracy, and Macro F1 curves.
    """
    epochs_range = range(1, len(history["train_loss"]) + 1)
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 5))

    # Loss plot
    ax1.plot(epochs_range, history["train_loss"], "b-o", label="Train Loss", linewidth=2)
    ax1.plot(epochs_range, history["val_loss"], "r--s", label="Val Loss", linewidth=2)
    ax1.set_title("Cross-Entropy Loss", fontsize=12, fontweight="bold")
    ax1.set_xlabel("Epoch")
    ax1.set_ylabel("Loss")
    ax1.grid(True, alpha=0.3)
    ax1.legend()

    # Accuracy & Macro F1 plot
    ax2.plot(epochs_range, history["train_acc"], "b-o", label="Train Acc", linewidth=2)
    ax2.plot(epochs_range, history["val_acc"], "g--s", label="Val Acc", linewidth=2)
    ax2.plot(epochs_range, history["val_f1"], "m-^", label="Val Macro F1", linewidth=2)
    ax2.axhline(y=0.96, color="gold", linestyle=":", label="PRD Target (96% F1)")
    ax2.set_title("Accuracy & Macro F1-Score", fontsize=12, fontweight="bold")
    ax2.set_xlabel("Epoch")
    ax2.set_ylabel("Score")
    ax2.grid(True, alpha=0.3)
    ax2.legend()

    plt.tight_layout()
    save_path.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(save_path, dpi=150)
    plt.close()


def init_from_checkpoint(model: nn.Module, ckpt_path: Path):
    """Transfers matching backbone & partial classifier weights when expanding num_classes."""
    if not ckpt_path or not ckpt_path.exists():
        return
    state = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    src = state.get("model_state_dict", state) if isinstance(state, dict) else state
    dst = model.state_dict()
    copied = 0
    for k, v in src.items():
        if k in dst:
            if dst[k].shape == v.shape:
                dst[k].copy_(v)
                copied += 1
            elif len(v.shape) >= 1 and len(dst[k].shape) == len(v.shape) and dst[k].shape[1:] == v.shape[1:]:
                n = min(dst[k].shape[0], v.shape[0])
                dst[k][:n].copy_(v[:n])
                copied += 1
    model.load_state_dict(dst)
    print(f"🔄 Initialized {copied} tensors from {ckpt_path.name} (preserving prior crop knowledge)")


def train(
    epochs: int = EPOCHS,
    batch_size: int = BATCH_SIZE,
    classifier_lr: float = CLASSIFIER_LR,
    backbone_lr: float = BACKBONE_LR,
    freeze_epochs: int = FREEZE_EPOCHS,
    patience: int = EARLY_STOP_PATIENCE,
    force_cpu: bool = False,
    subset: int = None,
    init_checkpoint: Path = None
):
    """
    Main training routine.
    """
    device = torch.device("cpu") if force_cpu else get_device()
    print(f"🚀 AgroLens Edge Training starting on device: {device}")

    # Build dataloaders
    print("📦 Loading datasets...")
    data_bundle = build_dataloaders(batch_size=batch_size)
    train_loader = data_bundle.get("train_loader")
    val_loader = data_bundle.get("val_loader")

    if train_loader is None or val_loader is None:
        print("❌ Cannot proceed without datasets. Please run data/download_datasets.py first.")
        return

    # Class-weighted loss with label smoothing to reduce overconfidence & improve generalization
    class_weights = data_bundle["class_weights"].to(device)
    criterion = nn.CrossEntropyLoss(weight=class_weights, label_smoothing=0.05)

    # Build model
    model = build_model(num_classes=NUM_CLASSES, pretrained=True)
    if init_checkpoint:
        init_from_checkpoint(model, init_checkpoint)
    total_p, trainable_p = count_parameters(model)
    print(f"🧠 MobileNetV3-Small built: {total_p:,} total parameters ({trainable_p:,} trainable)")

    # Phase 1: Freeze backbone
    freeze_backbone(model)
    print(f"🔒 Phase 1: Freezing backbone for first {freeze_epochs} epochs. Training classifier only.")
    model.to(device)

    # Optimizer & Scheduler
    optimizer = AdamW(
        model.classifier.parameters(),
        lr=classifier_lr,
        weight_decay=1e-4
    )
    scheduler = CosineAnnealingLR(optimizer, T_max=epochs, eta_min=1e-6)

    # Save class_names.json mapping
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    with open(CLASS_NAMES_PATH, "w") as f:
        json.dump(CLASS_NAMES, f, indent=2)

    history = {
        "train_loss": [],
        "val_loss": [],
        "train_acc": [],
        "val_acc": [],
        "val_f1": []
    }

    best_macro_f1 = 0.0
    patience_counter = 0

    for epoch in range(1, epochs + 1):
        print(f"\n{'='*20} Epoch {epoch}/{epochs} {'='*20}")

        # Phase 2 transition: Unfreeze backbone
        if epoch == freeze_epochs + 1:
            print("🔓 Phase 2: Unfreezing entire model with differential learning rates!")
            unfreeze_backbone(model)
            param_groups = get_param_groups(model, backbone_lr=backbone_lr, classifier_lr=classifier_lr)
            optimizer = AdamW(param_groups, weight_decay=1e-4)
            scheduler = CosineAnnealingLR(optimizer, T_max=epochs - freeze_epochs, eta_min=1e-6)

        # Train & Validate
        train_loss, train_acc = train_one_epoch(model, train_loader, criterion, optimizer, device)
        val_loss, val_acc, val_f1 = validate(model, val_loader, criterion, device)
        scheduler.step()

        history["train_loss"].append(train_loss)
        history["val_loss"].append(val_loss)
        history["train_acc"].append(train_acc)
        history["val_acc"].append(val_acc)
        history["val_f1"].append(val_f1)

        print(
            f"Epoch {epoch:02d} Summary: "
            f"Train Loss={train_loss:.4f}, Train Acc={train_acc:.2%} | "
            f"Val Loss={val_loss:.4f}, Val Acc={val_acc:.2%}, Val Macro F1={val_f1:.2%}"
        )

        # Checkpointing (save best model)
        if val_f1 > best_macro_f1:
            best_macro_f1 = val_f1
            patience_counter = 0
            print(f"⭐ New Best Model! Macro F1: {val_f1:.2%} -> Saving to {BEST_MODEL_PATH}")
            # Save state dict cleanly
            torch.save({
                "epoch": int(epoch),
                "model_state_dict": model.cpu().state_dict(),
                "val_macro_f1": float(val_f1),
                "val_acc": float(val_acc),
                "val_loss": float(val_loss),
                "num_classes": int(NUM_CLASSES)
            }, BEST_MODEL_PATH)
            model.to(device)
        else:
            patience_counter += 1
            if patience_counter >= patience and epoch > freeze_epochs:
                print(f"🛑 Early stopping triggered after {patience} epochs without F1 improvement.")
                break

    # Save training curves
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    plot_curves(history, RESULTS_DIR / "training_curves.png")
    print(f"\n✅ Training complete! Best Validation Macro F1: {best_macro_f1:.2%}")
    print(f"📈 Curves saved to: {RESULTS_DIR / 'training_curves.png'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="AgroLens Edge Model Training")
    parser.add_argument("--epochs", type=int, default=EPOCHS, help="Number of training epochs")
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE, help="Batch size")
    parser.add_argument("--lr", type=float, default=CLASSIFIER_LR, help="Classifier learning rate")
    parser.add_argument("--freeze-epochs", type=int, default=FREEZE_EPOCHS, help="Frozen backbone epochs")
    parser.add_argument("--init-checkpoint", type=Path, default=None, help="Optional checkpoint for backbone/class transfer")
    parser.add_argument("--cpu", action="store_true", help="Force CPU training")
    parser.add_argument("--subset", type=int, default=None, help="Quick test with subset of data")
    args = parser.parse_args()

    train(
        epochs=args.epochs,
        batch_size=args.batch_size,
        classifier_lr=args.lr,
        freeze_epochs=args.freeze_epochs,
        force_cpu=args.cpu,
        subset=args.subset,
        init_checkpoint=args.init_checkpoint
    )
