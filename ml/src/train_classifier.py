"""
train_classifier.py

Supervised fine-tuning of a pretrained encoder for
Diabetic Retinopathy classification.

Improved Version:
- Freeze → Unfreeze strategy (prevents destroying BYOL features)
- Differential learning rates (encoder vs classifier)
- Cosine LR scheduler
- Label smoothing
- Stable training for class imbalance
"""

import torch
import torch.nn as nn
from torch.optim import Adam
from torch.optim.lr_scheduler import CosineAnnealingLR
from tqdm import tqdm

from ml.src.eval_metrics import compute_metrics


# =========================================================
# =============== CLASSIFIER MODEL ========================
# =========================================================

class DRClassifier(nn.Module):
    def __init__(self, encoder, num_classes: int = 5):
        super().__init__()
        self.encoder = encoder
        self.classifier = nn.Linear(2048, num_classes)

    def forward(self, x):
        features = self.encoder(x)
        logits = self.classifier(features)
        return logits


# =========================================================
# =============== TRAINING FUNCTION =======================
# =========================================================

def train_classifier(
    model,
    train_loader,
    val_loader,
    device,
    class_weights,
    epochs: int = 40,   # 🔥 increased epochs
    lr: float = 1e-4,
):
    """
    Improved fine-tuning loop.

    Key Improvements:
    - Freeze encoder first
    - Gradual unfreezing
    - Lower LR for encoder
    - Scheduler
    """

    # ✅ Label smoothing improves generalization
    criterion = nn.CrossEntropyLoss(
        weight=class_weights,
        label_smoothing=0.1
    )

    # 🔥 DIFFERENTIAL LR (VERY IMPORTANT)
    optimizer = Adam([
        {"params": model.classifier.parameters(), "lr": 1e-4},
        {"params": model.encoder.parameters(), "lr": 1e-5}
    ])

    # 🔥 LR scheduler
    scheduler = CosineAnnealingLR(optimizer, T_max=epochs)

    # 🔥 FREEZE encoder initially
    for param in model.encoder.parameters():
        param.requires_grad = False

    best_qwk = -1.0
    best_state = None
    history = []

    for epoch in range(epochs):

        # 🔓 UNFREEZE after few epochs
        if epoch == 5:
            print("🔓 Unfreezing encoder...")
            for param in model.encoder.parameters():
                param.requires_grad = True

        # -----------------------
        # Training
        # -----------------------
        model.train()
        train_loss = 0.0

        for images, labels in tqdm(
            train_loader,
            desc=f"[Train] Epoch {epoch+1}/{epochs}",
            leave=False
        ):
            images = images.to(device)
            labels = labels.to(device)

            optimizer.zero_grad()

            logits = model(images)
            loss = criterion(logits, labels)

            loss.backward()
            optimizer.step()

            train_loss += loss.item()

        train_loss /= len(train_loader)

        # -----------------------
        # Validation
        # -----------------------
        model.eval()
        val_preds = []
        val_labels = []

        with torch.no_grad():
            for images, labels in val_loader:
                images = images.to(device)
                labels = labels.to(device)

                logits = model(images)
                preds = torch.argmax(logits, dim=1)

                val_preds.extend(preds.cpu().numpy())
                val_labels.extend(labels.cpu().numpy())

        metrics = compute_metrics(val_labels, val_preds)

        history.append({
            "epoch": epoch + 1,
            "train_loss": train_loss,
            **metrics
        })

        print(
            f"[Epoch {epoch+1}] "
            f"Loss: {train_loss:.4f} | "
            f"Val QWK: {metrics['qwk']:.4f} | "
            f"Val Acc: {metrics.get('accuracy', 0):.4f}"
        )

        # -----------------------
        # Save best model
        # -----------------------
        if metrics["qwk"] > best_qwk:
            best_qwk = metrics["qwk"]
            best_state = model.state_dict()

        # 🔥 STEP LR
        scheduler.step()

    print("✅ Supervised fine-tuning completed.")
    return best_state, history