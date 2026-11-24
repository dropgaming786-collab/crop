"""
AgroLens Edge - Model Evaluation & KPI Verification
Measures Macro F1, High-Confidence Precision, ECE, and cross-domain performance against PRD Section 07 KPIs.
"""
import sys
import json
import argparse
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import torch
import torch.nn.functional as F
from sklearn.metrics import classification_report, confusion_matrix, f1_score, precision_score
import matplotlib.pyplot as plt
import seaborn as sns

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import (
    BEST_MODEL_PATH,
    RESULTS_DIR,
    METRICS_PATH,
    CLASS_NAMES,
    DISPLAY_NAMES,
    NUM_CLASSES,
    CONFIDENCE_THRESHOLD,
    get_device
)
from src.dataset import build_dataloaders
from src.model import load_checkpoint


def compute_ece(probs: np.ndarray, labels: np.ndarray, n_bins: int = 15) -> float:
    """
    Computes Expected Calibration Error (ECE).
    Measures how well predicted confidence matches empirical accuracy.
    Target: ECE < 0.05 (PRD Section 07).
    """
    confidences = np.max(probs, axis=1)
    predictions = np.argmax(probs, axis=1)
    accuracies = predictions == labels

    bin_boundaries = np.linspace(0, 1, n_bins + 1)
    ece = 0.0

    for i in range(n_bins):
        in_bin = (confidences > bin_boundaries[i]) & (confidences <= bin_boundaries[i + 1])
        prop_in_bin = np.mean(in_bin)
        if prop_in_bin > 0:
            accuracy_in_bin = np.mean(accuracies[in_bin])
            avg_confidence_in_bin = np.mean(confidences[in_bin])
            ece += np.abs(avg_confidence_in_bin - accuracy_in_bin) * prop_in_bin

    return float(ece)


def evaluate_loader(
    model: torch.nn.Module,
    dataloader: torch.utils.data.DataLoader,
    device: torch.device
) -> Dict:
    """
    Runs full inference on dataloader and aggregates all evaluation metrics.
    """
    model.eval()
    all_preds = []
    all_labels = []
    all_probs = []

    with torch.no_grad():
        for images, labels in dataloader:
            images = images.to(device)
            logits = model(images)
            probs = F.softmax(logits, dim=1).cpu().numpy()
            preds = np.argmax(probs, axis=1)

            all_probs.append(probs)
            all_preds.extend(preds)
            all_labels.extend(labels.numpy())

    all_probs = np.vstack(all_probs)
    all_preds = np.array(all_preds)
    all_labels = np.array(all_labels)

    # Core metrics
    accuracy = float(np.mean(all_preds == all_labels))
    macro_f1 = float(f1_score(all_labels, all_preds, average="macro", zero_division=0))
    weighted_f1 = float(f1_score(all_labels, all_preds, average="weighted", zero_division=0))

    # High-confidence precision (confidence >= 75%)
    confidences = np.max(all_probs, axis=1)
    high_conf_mask = confidences >= CONFIDENCE_THRESHOLD
    if np.sum(high_conf_mask) > 0:
        high_conf_precision = float(np.mean(all_preds[high_conf_mask] == all_labels[high_conf_mask]))
        high_conf_coverage = float(np.mean(high_conf_mask))
    else:
        high_conf_precision = 0.0
        high_conf_coverage = 0.0

    # Calibration error
    ece = compute_ece(all_probs, all_labels)

    # Confusion matrix
    cm = confusion_matrix(all_labels, all_preds, labels=list(range(len(CLASS_NAMES))))

    # Detailed report
    report = classification_report(
        all_labels,
        all_preds,
        labels=list(range(len(CLASS_NAMES))),
        target_names=CLASS_NAMES,
        output_dict=True,
        zero_division=0
    )

    return {
        "accuracy": accuracy,
        "macro_f1": macro_f1,
        "weighted_f1": weighted_f1,
        "high_conf_precision": high_conf_precision,
        "high_conf_coverage": high_conf_coverage,
        "ece": ece,
        "confusion_matrix": cm,
        "classification_report": report,
        "probs": all_probs,
        "labels": all_labels,
        "preds": all_preds
    }


def plot_confusion_matrix(cm: np.ndarray, save_path: Path):
    """
    Plots a readable 38-class confusion matrix heatmap.
    """
    fig, ax = plt.subplots(figsize=(22, 18))
    # Normalize by row (recall)
    row_sums = cm.sum(axis=1, keepdims=True)
    cm_norm = np.divide(cm.astype("float"), row_sums, where=row_sums != 0)

    # Abbreviate class names for labels
    short_names = [name.replace("___", ": ").replace("_", " ")[:24] for name in CLASS_NAMES]

    sns.heatmap(
        cm_norm,
        ax=ax,
        cmap="Blues",
        xticklabels=short_names,
        yticklabels=short_names,
        cbar_kws={"label": "Normalized Rate"}
    )
    ax.set_title("AgroLens Edge - 38-Class Normalized Confusion Matrix", fontsize=16, fontweight="bold", pad=20)
    ax.set_xlabel("Predicted Class", fontsize=12)
    ax.set_ylabel("Ground Truth Class", fontsize=12)
    plt.xticks(rotation=90, fontsize=8)
    plt.yticks(rotation=0, fontsize=8)
    plt.tight_layout()

    save_path.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(save_path, dpi=200)
    plt.close()


def plot_reliability_diagram(probs: np.ndarray, labels: np.ndarray, save_path: Path, n_bins: int = 10):
    """
    Plots model calibration reliability diagram.
    """
    confidences = np.max(probs, axis=1)
    predictions = np.argmax(probs, axis=1)
    accuracies = predictions == labels

    bin_boundaries = np.linspace(0, 1, n_bins + 1)
    bin_centers = (bin_boundaries[:-1] + bin_boundaries[1:]) / 2.0
    bin_accs = []
    bin_confs = []

    for i in range(n_bins):
        in_bin = (confidences > bin_boundaries[i]) & (confidences <= bin_boundaries[i + 1])
        if np.sum(in_bin) > 0:
            bin_accs.append(np.mean(accuracies[in_bin]))
            bin_confs.append(np.mean(confidences[in_bin]))
        else:
            bin_accs.append(0.0)
            bin_confs.append(bin_centers[i])

    fig, ax = plt.subplots(figsize=(7, 7))
    ax.plot([0, 1], [0, 1], "k--", label="Perfect Calibration")
    ax.bar(bin_centers, bin_accs, width=1.0/n_bins, alpha=0.6, color="royalblue", edgecolor="black", label="Empirical Accuracy")
    ax.plot(bin_centers, bin_confs, "r-o", label="Mean Confidence")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.set_xlabel("Confidence", fontsize=12)
    ax.set_ylabel("Accuracy", fontsize=12)
    ax.set_title("Reliability Calibration Curve", fontsize=14, fontweight="bold")
    ax.legend(loc="upper left")
    ax.grid(True, alpha=0.3)
    plt.tight_layout()

    save_path.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(save_path, dpi=150)
    plt.close()


def run_evaluation(checkpoint_path: Path = BEST_MODEL_PATH):
    """
    Evaluates checkpoint and saves full results.
    """
    if not checkpoint_path.exists():
        print(f"❌ Checkpoint not found: {checkpoint_path}")
        print("   Please train the model first with `python src/train.py`.")
        return

    device = get_device()
    print(f"🔬 Evaluating checkpoint: {checkpoint_path} on {device}")
    model = load_checkpoint(checkpoint_path, device=device)

    data_bundle = build_dataloaders(batch_size=64)
    val_loader = data_bundle.get("val_loader")
    fp_loader = data_bundle.get("field_test_loader")

    if val_loader is None:
        print("❌ Validation dataloader unavailable.")
        return

    # Controlled evaluation (PlantVillage Holdout)
    print("\n🔍 Evaluating on Controlled Test Set (PlantVillage Holdout)...")
    val_metrics = evaluate_loader(model, val_loader, device)

    # Plot confusion matrix and calibration curve
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    plot_confusion_matrix(val_metrics["confusion_matrix"], RESULTS_DIR / "confusion_matrix.png")
    plot_reliability_diagram(val_metrics["probs"], val_metrics["labels"], RESULTS_DIR / "calibration_curve.png")

    # Cross-domain evaluation if FieldPlant exists
    fp_metrics = None
    if fp_loader is not None:
        print("\n🌾 Evaluating on Unseen Field Domain (FieldPlant)...")
        fp_metrics = evaluate_loader(model, fp_loader, device)

    # Format KPI Table per PRD Table 15
    print("\n" + "=" * 70)
    print(" 📊 AGROLENS EDGE - ACCEPTANCE CRITERIA VERIFICATION (PRD Table 15)")
    print("=" * 70)

    pv_f1 = val_metrics["macro_f1"]
    pv_target = 0.96
    pv_pass = pv_f1 >= pv_target

    prec_75 = val_metrics["high_conf_precision"]
    prec_target = 0.92
    prec_pass = prec_75 >= prec_target

    ece = val_metrics["ece"]
    ece_target = 0.05
    ece_pass = ece < ece_target

    print(f"1. Controlled Macro F1-Score:    {pv_f1:.2%} (Target >= {pv_target:.0%}) -> {'✅ PASS' if pv_pass else '⚠️ FAIL'}")
    print(f"2. High-Confidence Precision:    {prec_75:.2%} (Target >= {prec_target:.0%}) -> {'✅ PASS' if prec_pass else '⚠️ FAIL'}")
    print(f"3. Expected Calibration Error:   {ece:.4f} (Target < {ece_target:.2f}) -> {'✅ PASS' if ece_pass else '⚠️ FAIL'}")

    if fp_metrics is not None:
        fp_f1 = fp_metrics["macro_f1"]
        fp_target = 0.82
        fp_pass = fp_f1 >= fp_target
        print(f"4. Cross-Domain Field Macro F1:  {fp_f1:.2%} (Target >= {fp_target:.0%}) -> {'✅ PASS' if fp_pass else '⚠️ FAIL'}")

    print("=" * 70)

    # Save summary JSON report
    report_data = {
        "controlled": {
            "accuracy": val_metrics["accuracy"],
            "macro_f1": val_metrics["macro_f1"],
            "high_conf_precision": val_metrics["high_conf_precision"],
            "high_conf_coverage": val_metrics["high_conf_coverage"],
            "ece": val_metrics["ece"],
        },
        "kpi_pass": {
            "controlled_macro_f1": bool(pv_pass),
            "high_conf_precision": bool(prec_pass),
            "ece": bool(ece_pass),
        }
    }
    if fp_metrics is not None:
        report_data["cross_domain"] = {
            "accuracy": fp_metrics["accuracy"],
            "macro_f1": fp_metrics["macro_f1"],
            "high_conf_precision": fp_metrics["high_conf_precision"],
            "ece": fp_metrics["ece"],
        }
        report_data["kpi_pass"]["cross_domain_macro_f1"] = bool(fp_f1 >= 0.82)

    with open(METRICS_PATH, "w") as f:
        json.dump(report_data, f, indent=2)

    print(f"💾 Full KPI report saved to: {METRICS_PATH}")
    print(f"🖼️ Confusion matrix saved to: {RESULTS_DIR / 'confusion_matrix.png'}")
    print(f"📉 Calibration curve saved to: {RESULTS_DIR / 'calibration_curve.png'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate AgroLens Edge Model")
    parser.add_argument("--checkpoint", type=Path, default=BEST_MODEL_PATH, help="Path to checkpoint .pth")
    args = parser.parse_args()
    run_evaluation(checkpoint_path=args.checkpoint)
