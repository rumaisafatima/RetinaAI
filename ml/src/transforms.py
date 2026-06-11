"""
transforms.py

Image preprocessing and augmentation pipelines for fundus images.

Design principles:
- Clinically realistic (no pathological distortion)
- Leakage-free (on-the-fly only)
- Task-specific (supervised vs self-supervised)
- Reproducible and modular
"""

from torchvision import transforms

# -------------------------------------------------------
# ImageNet normalization (LOCKED)
# -------------------------------------------------------

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD  = [0.229, 0.224, 0.225]


# -------------------------------------------------------
# Deterministic preprocessing (ALL images)
# -------------------------------------------------------

def get_preprocess_transform():
    """
    Deterministic preprocessing applied to ALL images
    (train, val, test, unlabeled).

    No randomness.
    """
    return transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ])


# -------------------------------------------------------
# Supervised training augmentation (LABELED TRAIN SET ONLY)
# -------------------------------------------------------

def get_train_augmentation():
    """
    Improved augmentation:
    - Stronger generalization
    - Still clinically safe
    - Boosts performance on minority classes
    """
    return transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.8, 1.0)),  # 🔥 wider zoom
        transforms.RandomHorizontalFlip(p=0.5),

        transforms.RandomRotation(degrees=15),

        transforms.ColorJitter(
            brightness=0.2,   # 🔥 increased
            contrast=0.2,     # 🔥 increased
            saturation=0.1,   # 🔥 increased slightly
            hue=0.0           # keep 0 (medical safety)
        ),
    ])

# -------------------------------------------------------
# Self-supervised learning augmentation (BYOL)
# -------------------------------------------------------

def get_byol_augmentations():
    """
    Strong augmentations for BYOL self-supervised learning.

    Purpose:
    - Enforce invariance to scale, color, and blur
    - Encourage anatomical feature learning
    - Avoid pathological distortion

    Two independently augmented views are sampled per image.
    """
    return transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.2, 1.0)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.ColorJitter(
            brightness=0.4,
            contrast=0.4,
            saturation=0.2,
            hue=0.0
        ),
        transforms.GaussianBlur(kernel_size=23, sigma=(0.1, 2.0)),
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ])
