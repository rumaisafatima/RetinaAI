import torch
from torch.optim import SGD
from tqdm import tqdm
from pathlib import Path

from ml.src.byol import byol_loss


# -------------------------------------------------------
# BYOL Training Loop (with checkpointing)
# -------------------------------------------------------

def train_byol(
    model,
    dataloader,
    device,
    epochs: int = 200,
    lr: float = 0.2,
    weight_decay: float = 1e-6,
    momentum: float = 0.9,
    checkpoint_dir: str = "/content/drive/MyDrive/dr_ssl_system/ml/models",
    checkpoint_freq: int = 10,
):
    """
    Train BYOL model using unlabeled data.

    Args:
        model: BYOL model
        dataloader: DataLoader yielding (view1, view2)
        device: torch.device
        epochs: number of training epochs
        lr: learning rate
        weight_decay: weight decay
        momentum: SGD momentum
        checkpoint_dir: directory to save encoder checkpoints
        checkpoint_freq: save checkpoint every N epochs
    """

    model.train()

    optimizer = SGD(
        model.parameters(),
        lr=lr,
        momentum=momentum,
        weight_decay=weight_decay,
    )

    # Create checkpoint directory
    checkpoint_dir = Path(checkpoint_dir)
    checkpoint_dir.mkdir(parents=True, exist_ok=True)

    for epoch in range(epochs):
        epoch_loss = 0.0

        progress = tqdm(
            dataloader,
            desc=f"[BYOL] Epoch {epoch+1}/{epochs}",
            leave=False,
        )

        for view1, view2 in progress:
            view1 = view1.to(device, non_blocking=True)
            view2 = view2.to(device, non_blocking=True)

            # Forward pass
            p1, p2, t1, t2 = model(view1, view2)

            # Symmetrized BYOL loss
            loss = (
                byol_loss(p1, t2.detach()) +
                byol_loss(p2, t1.detach())
            )

            optimizer.zero_grad()
            loss.backward()
            optimizer.step()

            # EMA update of target network
            model.update_target_network()

            epoch_loss += loss.item()
            progress.set_postfix(loss=f"{loss.item():.4f}")

        avg_loss = epoch_loss / len(dataloader)

        print(
            f"[BYOL] Epoch {epoch+1}/{epochs} "
            f"— Avg Loss: {avg_loss:.4f}"
        )

        # -------------------------------------------------
        # SAVE CHECKPOINT (ENCODER ONLY)
        # -------------------------------------------------
        if (epoch + 1) % checkpoint_freq == 0:
            save_path = checkpoint_dir / f"byol_encoder_epoch_{epoch+1}.pth"
            torch.save(
                model.online_encoder.state_dict(),
                save_path
            )
            print(f"💾 Saved BYOL encoder checkpoint: {save_path}")

    print("✅ BYOL pretraining completed successfully.")
