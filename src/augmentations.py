"""
AgroLens Edge - Image Augmentations
Field-simulation augmentations to bridge the lab-to-field domain shift.
"""
import albumentations as A
from albumentations.pytorch import ToTensorV2

from src.config import IMAGE_SIZE, IMAGENET_MEAN, IMAGENET_STD


def get_train_transform():
    """
    Returns the training transformation pipeline with field-simulation augmentations
    as specified in PRD Section 6.2.
    """
    return A.Compose([
        A.RandomResizedCrop(
            size=(IMAGE_SIZE, IMAGE_SIZE),
            scale=(0.7, 1.0),
            p=1.0
        ),
        A.HorizontalFlip(p=0.5),
        A.VerticalFlip(p=0.3),
        A.ShiftScaleRotate(
            shift_limit=0.1,
            scale_limit=0.15,
            rotate_limit=30,
            p=0.5
        ),
        # Field-simulation augmentations
        A.RandomSunFlare(
            flare_roi=(0, 0, 1, 0.5),
            angle_range=(0, 1),
            num_flare_circles_range=(1, 3),
            p=0.15
        ),
        A.RandomShadow(
            shadow_roi=(0, 0.5, 1, 1),
            num_shadows_range=(1, 2),
            shadow_dimension=5,
            p=0.20
        ),
        A.GaussianBlur(blur_limit=(3, 7), p=0.20),
        A.GaussNoise(var_limit=(10.0, 50.0), p=0.20),
        A.ColorJitter(
            brightness=0.3,
            contrast=0.3,
            saturation=0.3,
            hue=0.1,
            p=0.40
        ),
        A.CoarseDropout(
            max_holes=6,
            max_height=20,
            max_width=20,
            p=0.20
        ),
        A.Normalize(
            mean=IMAGENET_MEAN,
            std=IMAGENET_STD
        ),
        ToTensorV2(),
    ])


def get_val_transform():
    """
    Validation / Test transformation pipeline (no stochastic distortion).
    """
    return A.Compose([
        A.Resize(height=IMAGE_SIZE, width=IMAGE_SIZE),
        A.Normalize(
            mean=IMAGENET_MEAN,
            std=IMAGENET_STD
        ),
        ToTensorV2(),
    ])
