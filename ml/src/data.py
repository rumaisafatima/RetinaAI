"""
data.py

Dataset definitions and safe image loading utilities.
Designed to be robust to corrupted and truncated images
commonly found in large-scale medical datasets.

Compatible with:
- Supervised learning
- BYOL self-supervised learning
- Pseudo-labeling
"""

from pathlib import Path
from PIL import Image, ImageFile
from torch.utils.data import Dataset

# ---------------------------------------------------------
# PIL SAFETY FIX (CRITICAL)
# ---------------------------------------------------------
# Prevent PIL from hanging on truncated or partially
# corrupted medical images.
ImageFile.LOAD_TRUNCATED_IMAGES = True


def safe_load_image(path: Path):
    """
    Safely load an image.

    Corrupted or unreadable images are skipped
    instead of crashing or stalling training.
    """
    try:
        return Image.open(path).convert("RGB")
    except Exception:
        return None


# =========================================================
# =============== LABELED DATASET =========================
# =========================================================

class FundusLabeledDataset(Dataset):
    """
    Dataset for labeled fundus images.

    Used for:
    - Supervised fine-tuning
    - Validation
    - Final evaluation
    """

    def __init__(self, samples, preprocess=None, augment=None):
        """
        Args:
            samples (list): list of (image_path, label)
            preprocess (callable): deterministic preprocessing transform
            augment (callable): optional augmentation (TRAIN ONLY)
        """
        self.samples = samples
        self.preprocess = preprocess
        self.augment = augment

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        img_path, label = self.samples[idx]

        img = safe_load_image(img_path)
        if img is None:
            # Skip corrupted image safely
            return self.__getitem__((idx + 1) % len(self.samples))

        # Augmentation ONLY for training
        if self.augment is not None:
            img = self.augment(img)

        # Deterministic preprocessing
        if self.preprocess is not None:
            img = self.preprocess(img)

        return img, label


# =========================================================
# ============== UNLABELED DATASET (BYOL) =================
# =========================================================

class FundusUnlabeledDataset(Dataset):
    """
    Dataset for unlabeled fundus images.

    Returns TWO independently augmented views
    of the same image for BYOL.

    Used for:
    - BYOL self-supervised pretraining
    - Pseudo-label generation (later)
    """

    def __init__(self, image_paths, preprocess=None, augment=None):
        """
        Args:
            image_paths (list): list of image paths
            preprocess (callable): deterministic preprocessing transform
            augment (callable): strong augmentation (SSL)
        """
        self.image_paths = image_paths
        self.preprocess = preprocess
        self.augment = augment

        if self.augment is None:
            raise ValueError(
                "FundusUnlabeledDataset requires an augmentation function "
                "to generate multiple views for BYOL."
            )

    def __len__(self):
        return len(self.image_paths)

    def __getitem__(self, idx):
        img_path = self.image_paths[idx]

        img = safe_load_image(img_path)
        if img is None:
            return self.__getitem__((idx + 1) % len(self.image_paths))

        # ==================================================
        # BYOL: TWO DIFFERENT AUGMENTED VIEWS
        # ==================================================
        view1 = self.augment(img)
        view2 = self.augment(img)

        # Optional deterministic preprocessing
        if self.preprocess is not None:
            view1 = self.preprocess(view1)
            view2 = self.preprocess(view2)

        return view1, view2
