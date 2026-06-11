"""
eval_metrics.py

Evaluation metrics for Diabetic Retinopathy (DR) classification.

Design principles:
- Honest evaluation (no leakage)
- Class-wise analysis (important for medical data)
- Primary metric: Quadratic Weighted Kappa (QWK)
"""

import numpy as np
from sklearn.metrics import (
    precision_recall_fscore_support,
    cohen_kappa_score,
    accuracy_score,
    f1_score
)


def compute_metrics(y_true, y_pred):
    """
    Compute evaluation metrics for multi-class classification.

    Args:
        y_true (list or np.ndarray): ground-truth labels
        y_pred (list or np.ndarray): predicted labels

    Returns:
        dict with:
            - accuracy
            - precision_per_class
            - recall_per_class
            - f1_per_class
            - macro_f1
            - qwk
    """

    y_true = np.asarray(y_true)
    y_pred = np.asarray(y_pred)

    # Per-class metrics
    precision, recall, f1, _ = precision_recall_fscore_support(
        y_true,
        y_pred,
        average=None,
        zero_division=0
    )

    # Accuracy (secondary metric)
    accuracy = accuracy_score(y_true, y_pred)

    # Macro F1 (important for imbalance)
    macro_f1 = f1_score(
        y_true,
        y_pred,
        average="macro",
        zero_division=0
    )

    # Quadratic Weighted Kappa (PRIMARY)
    qwk = cohen_kappa_score(
        y_true,
        y_pred,
        weights="quadratic"
    )

    return {
        "accuracy": float(accuracy),
        "precision_per_class": precision.tolist(),
        "recall_per_class": recall.tolist(),
        "f1_per_class": f1.tolist(),
        "macro_f1": float(macro_f1),
        "qwk": float(qwk)
    }