import copy
import torch
import torch.nn as nn
import torch.nn.functional as F
import torchvision.models as models


# -------------------------------------------------------
# Helper functions
# -------------------------------------------------------

def _get_backbone(name: str):
    """
    Returns a ResNet backbone without the classification head.
    """
    if name == "resnet18":
        backbone = models.resnet18(weights=None)
        feature_dim = 512
    elif name == "resnet50":
        backbone = models.resnet50(weights=None)
        feature_dim = 2048
    else:
        raise ValueError(f"Unsupported backbone: {name}")

    # Remove FC layer
    backbone.fc = nn.Identity()
    return backbone, feature_dim


def _update_moving_average(target, online, decay):
    """
    EMA update of target network parameters.
    """
    for param_t, param_o in zip(target.parameters(), online.parameters()):
        param_t.data = param_t.data * decay + param_o.data * (1.0 - decay)


def _normalize(x):
    return F.normalize(x, dim=1)


# -------------------------------------------------------
# MLP blocks
# -------------------------------------------------------

class MLP(nn.Module):
    """
    Generic MLP used for projector and predictor.
    """
    def __init__(self, in_dim, hidden_dim, out_dim):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, hidden_dim),
            nn.BatchNorm1d(hidden_dim),
            nn.ReLU(inplace=True),
            nn.Linear(hidden_dim, out_dim)
        )

    def forward(self, x):
        return self.net(x)


# -------------------------------------------------------
# BYOL Model
# -------------------------------------------------------

class BYOL(nn.Module):
    """
    Bootstrap Your Own Latent (BYOL)
    """

    def __init__(
        self,
        backbone: str = "resnet50",
        projection_dim: int = 256,
        hidden_dim: int = 4096,
        moving_average_decay: float = 0.996,
    ):
        super().__init__()

        self.moving_average_decay = moving_average_decay

        # Online network
        self.online_encoder, feature_dim = _get_backbone(backbone)
        self.online_projector = MLP(feature_dim, hidden_dim, projection_dim)
        self.online_predictor = MLP(projection_dim, hidden_dim, projection_dim)

        # Target network (EMA copy)
        self.target_encoder = copy.deepcopy(self.online_encoder)
        self.target_projector = copy.deepcopy(self.online_projector)

        # Freeze target network
        for p in self.target_encoder.parameters():
            p.requires_grad = False
        for p in self.target_projector.parameters():
            p.requires_grad = False

    @torch.no_grad()
    def update_target_network(self):
        """
        Update target encoder & projector using EMA.
        """
        _update_moving_average(
            self.target_encoder,
            self.online_encoder,
            self.moving_average_decay,
        )
        _update_moving_average(
            self.target_projector,
            self.online_projector,
            self.moving_average_decay,
        )

    def forward(self, view1, view2):
        """
        Forward pass with two augmented views.
        """

        # -----------------------
        # Online network
        # -----------------------
        o1 = self.online_encoder(view1)
        o1 = self.online_projector(o1)
        p1 = self.online_predictor(o1)

        o2 = self.online_encoder(view2)
        o2 = self.online_projector(o2)
        p2 = self.online_predictor(o2)

        # -----------------------
        # Target network
        # -----------------------
        with torch.no_grad():
            t1 = self.target_encoder(view1)
            t1 = self.target_projector(t1)

            t2 = self.target_encoder(view2)
            t2 = self.target_projector(t2)

        return p1, p2, t1, t2


# -------------------------------------------------------
# BYOL Loss
# -------------------------------------------------------

def byol_loss(p, z):
    """
    Cosine similarity loss (negative).
    Stop-gradient is applied externally.
    """
    p = _normalize(p)
    z = _normalize(z)
    return 2 - 2 * (p * z).sum(dim=1).mean()
