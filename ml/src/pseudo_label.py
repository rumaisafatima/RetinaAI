"""
pseudo_label.py

Utilities for semi-supervised learning using pseudo-labeling.

Design principles:
- High-confidence filtering only
- No test/validation contamination
- No label noise amplification
- Safe for medical imaging
"""

from pathlib import Path
import torch
import torch.nn.functional as F
from torch.utils.data import DataLoader

from ml.src.data import FundusLabeledDataset


@torch.no_grad()
def generate_pseudo_labels(
    model,
    unlabeled_image_paths,
    preprocess,
    device,
    confidence_threshold: float = 0.9,
    batch_size: int = 64,
):
    """
    Generate pseudo-labeled samples from unlabeled data.

    Returns:
        list of (image_path, pseudo_label)
    """

    model.eval()

    dataset = FundusLabeledDataset(
        samples=[(p, -1) for p in unlabeled_image_paths],
        preprocess=preprocess,
        augment=None
    )

    loader = DataLoader(
        dataset,
        batch_size=batch_size,
        shuffle=False,
        num_workers=2
    )

    pseudo_samples = []

    start_idx = 0  # 🔑 keeps batch-to-path alignment correct

    for images, _ in loader:
        images = images.to(device)

        logits = model(images)
        probs = F.softmax(logits, dim=1)

        confidences, preds = torch.max(probs, dim=1)

        batch_paths = unlabeled_image_paths[
            start_idx : start_idx + len(images)
        ]

        for img_path, conf, pred in zip(
            batch_paths,
            confidences.cpu(),
            preds.cpu()
        ):
            if conf >= confidence_threshold:
                pseudo_samples.append((Path(img_path), int(pred)))

        start_idx += len(images)

    return pseudo_samples
