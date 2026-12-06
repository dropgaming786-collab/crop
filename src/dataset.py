"""
AgroLens Edge - Dataset Pipeline
Leaf-group aware splitting, class imbalance weighting, and multi-dataset integration.
"""
import os
import re
import hashlib
from pathlib import Path
from typing import List, Tuple, Dict, Optional

import numpy as np
import torch
from torch.utils.data import Dataset, DataLoader
from PIL import Image

from src.config import (
    CLASS_NAMES,
    PLANTVILLAGE_DIR,
    PLANTDOC_DIR,
    PAK_CROPS_DIR,
    FIELDPLANT_DIR,
    BATCH_SIZE,
    NUM_WORKERS,
    PIN_MEMORY
)
from src.augmentations import get_train_transform, get_val_transform


CLASS_TO_IDX = {name: idx for idx, name in enumerate(CLASS_NAMES)}
IDX_TO_CLASS = {idx: name for idx, name in enumerate(CLASS_NAMES)}
VALID_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".JPG", ".JPEG", ".PNG"}


class PlantDiseaseDataset(Dataset):
    """
    Dataset wrapper supporting albumentations transforms and PIL images.
    """
    def __init__(self, samples: List[Tuple[str, int]], transform=None):
        """
        Args:
            samples: List of (image_path, label_idx)
            transform: Albumentations composition
        """
        self.samples = samples
        self.transform = transform

    def __len__(self) -> int:
        return self.samples.__len__()

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, int]:
        img_path, label = self.samples[idx]
        image = Image.open(img_path).convert("RGB")
        image_np = np.array(image)

        if self.transform is not None:
            augmented = self.transform(image=image_np)
            image_tensor = augmented["image"]
        else:
            # Fallback tensor conversion
            image_np = image_np.transpose((2, 0, 1)).astype(np.float32) / 255.0
            image_tensor = torch.from_numpy(image_np)

        return image_tensor, label


def extract_leaf_id(filename: str) -> str:
    """
    Extracts leaf identifier from filename to prevent physical leaf data leakage.
    e.g. 'image (123).JPG' -> '123'
    e.g. '00a12b..._leaf_42.jpg' -> 'leaf_42'
    Fallback: hash the base name prefix.
    """
    stem = Path(filename).stem
    # Match patterns like (123) or _123 or leaf123
    match = re.search(r"\(([0-9]+)\)", stem)
    if match:
        return match.group(1)
    match = re.search(r"[-_]([0-9]+)$", stem)
    if match:
        return match.group(1)
    
    # Hash first 8 chars of filename as grouping key
    return hashlib.md5(stem[:8].encode("utf-8")).hexdigest()[:6]


def scan_directory(root_dir: Path, allowed_classes: Optional[Dict[str, int]] = None) -> List[Tuple[str, int]]:
    """
    Scans root_dir/<ClassName>/*.* and maps each to an integer class index.
    """
    if not root_dir.exists():
        return []

    if allowed_classes is None:
        allowed_classes = CLASS_TO_IDX

    samples = []
    for class_folder in root_dir.iterdir():
        if not class_folder.is_dir():
            continue
        class_name = class_folder.name
        # Match class name or normalized name
        matched_idx = None
        if class_name in allowed_classes:
            matched_idx = allowed_classes[class_name]
        else:
            # Try fuzzy matching underscores vs spaces
            norm = class_name.replace(" ", "_")
            for c_name, c_idx in allowed_classes.items():
                if norm == c_name.replace(" ", "_"):
                    matched_idx = c_idx
                    break

        if matched_idx is None:
            continue

        for file_path in class_folder.iterdir():
            if file_path.suffix in VALID_EXTS:
                samples.append((str(file_path), matched_idx))

    return samples


def leaf_group_split(
    samples: List[Tuple[str, int]],
    train_ratio: float = 0.85,
    seed: int = 42
) -> Tuple[List[Tuple[str, int]], List[Tuple[str, int]]]:
    """
    Splits samples into train and validation sets while strictly grouping by leaf_id
    so multiple photos of the same leaf never leak across splits (PRD Section 6.2).
    """
    rng = np.random.RandomState(seed)

    # Group sample indices by (class_id, leaf_id)
    class_groups: Dict[int, Dict[str, List[int]]] = {}
    for idx, (path, label) in enumerate(samples):
        lid = extract_leaf_id(path)
        class_groups.setdefault(label, {}).setdefault(lid, []).append(idx)

    train_indices = []
    val_indices = []

    for label, groups in class_groups.items():
        unique_lids = list(groups.keys())
        rng.shuffle(unique_lids)
        split_point = int(len(unique_lids) * train_ratio)
        if split_point == 0 and len(unique_lids) > 0:
            split_point = 1

        train_lids = set(unique_lids[:split_point])
        for lid, indices in groups.items():
            if lid in train_lids:
                train_indices.extend(indices)
            else:
                val_indices.extend(indices)

    train_samples = [samples[i] for i in train_indices]
    val_samples = [samples[i] for i in val_indices]
    return train_samples, val_samples


def compute_class_weights(samples: List[Tuple[str, int]], num_classes: int = len(CLASS_NAMES)) -> torch.FloatTensor:
    """
    Computes inverse-frequency class weights for CrossEntropyLoss (PRD Section 6.2).
    """
    counts = np.zeros(num_classes, dtype=np.float32)
    for _, label in samples:
        if 0 <= label < num_classes:
            counts[label] += 1.0

    # Avoid zero division
    counts = np.maximum(counts, 1.0)
    weights = 1.0 / counts
    # Normalize weights so mean is 1.0
    weights = weights / np.sum(weights) * num_classes
    return torch.FloatTensor(weights)


def build_datasets(
    pv_dir: Path = PLANTVILLAGE_DIR,
    pd_dir: Optional[Path] = PLANTDOC_DIR,
    pak_dir: Optional[Path] = PAK_CROPS_DIR,
    fp_dir: Optional[Path] = FIELDPLANT_DIR,
    train_ratio: float = 0.85
) -> Dict:
    """
    Builds training, validation, and held-out cross-domain test datasets.
    """
    pv_samples = scan_directory(pv_dir)
    pak_samples = scan_directory(pak_dir) if pak_dir and pak_dir.exists() else []
    pd_samples = scan_directory(pd_dir) if pd_dir and pd_dir.exists() else []

    if not pv_samples and not pak_samples:
        print(f"⚠️  No images found in PlantVillage or PakCrops directories.")
        print("    Run `python data/prepare_all_datasets.py` to fetch datasets.")
        return {
            "train_dataset": None,
            "val_dataset": None,
            "field_test_dataset": None,
            "class_weights": torch.ones(len(CLASS_NAMES)),
            "class_to_idx": CLASS_TO_IDX,
            "class_names": CLASS_NAMES,
        }

    # 1. Leaf-group split PlantVillage into train & val
    pv_train, pv_val = leaf_group_split(pv_samples, train_ratio=train_ratio) if pv_samples else ([], [])
    print(f"📊 PlantVillage samples: {len(pv_samples)} total -> {len(pv_train)} train, {len(pv_val)} val")

    # 2. Split Pakistani Crops (Wheat, Rice, Cotton) cleanly into train & val
    pak_train, pak_val = leaf_group_split(pak_samples, train_ratio=train_ratio) if pak_samples else ([], [])
    if pak_samples:
        print(f"🇵🇰 Pakistani Crops (Wheat/Rice/Cotton): {len(pak_samples)} total -> {len(pak_train)} train, {len(pak_val)} val")

    # 3. Bridge Domain: Split PlantDoc + BCDD field images 85/15 into train + val
    pd_train, pd_val = leaf_group_split(pd_samples, train_ratio=train_ratio) if pd_samples else ([], [])
    if pd_samples:
        print(f"🌿 PlantDoc/Field Bridge images: {len(pd_samples)} total -> {len(pd_train)} train, {len(pd_val)} val")

    train_samples = list(pv_train) + list(pak_train) + list(pd_train)
    val_samples = list(pv_val) + list(pak_val) + list(pd_val)

    # 4. Held-out Cross-Domain Test: FieldPlant (NEVER in training)
    fp_samples = []
    if fp_dir and fp_dir.exists():
        fp_samples = scan_directory(fp_dir)
        if fp_samples:
            print(f"🌾 Held-out FieldPlant cross-domain test: {len(fp_samples)} images.")

    # Compute class weights
    class_weights = compute_class_weights(train_samples, len(CLASS_NAMES))

    train_ds = PlantDiseaseDataset(train_samples, transform=get_train_transform())
    val_ds = PlantDiseaseDataset(val_samples, transform=get_val_transform())
    fp_test_ds = PlantDiseaseDataset(fp_samples, transform=get_val_transform()) if fp_samples else None

    return {
        "train_dataset": train_ds,
        "val_dataset": val_ds,
        "field_test_dataset": fp_test_ds,
        "class_weights": class_weights,
        "class_to_idx": CLASS_TO_IDX,
        "class_names": CLASS_NAMES,
    }


def build_dataloaders(
    batch_size: int = BATCH_SIZE,
    num_workers: int = NUM_WORKERS,
    pin_memory: bool = PIN_MEMORY
) -> Dict:
    """
    Builds PyTorch DataLoaders for train, val, and field-test.
    """
    datasets = build_datasets()
    if datasets["train_dataset"] is None:
        return datasets

    use_persist = num_workers > 0
    train_loader = DataLoader(
        datasets["train_dataset"],
        batch_size=batch_size,
        shuffle=True,
        num_workers=num_workers,
        pin_memory=False,
        persistent_workers=use_persist,
        drop_last=True
    )

    val_loader = DataLoader(
        datasets["val_dataset"],
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
        pin_memory=False,
        persistent_workers=use_persist
    )

    fp_loader = None
    if datasets["field_test_dataset"] is not None:
        fp_loader = DataLoader(
            datasets["field_test_dataset"],
            batch_size=batch_size,
            shuffle=False,
            num_workers=num_workers,
            pin_memory=pin_memory
        )

    return {
        "train_loader": train_loader,
        "val_loader": val_loader,
        "field_test_loader": fp_loader,
        "class_weights": datasets["class_weights"],
        "class_to_idx": datasets["class_to_idx"],
        "class_names": datasets["class_names"],
    }
