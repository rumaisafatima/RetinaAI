"""
gradcam.py

Grad-CAM implementation for model interpretability.

Design principles:
- Model-agnostic (works with CNN encoders)
- No training required
- Safe for medical interpretation
- Robust to size mismatches
"""

import torch
import torch.nn.functional as F
import cv2
import numpy as np


class GradCAM:
    def __init__(self, model, target_layer):
        """
        Args:
            model: trained model (DRClassifier)
            target_layer: layer to visualize (e.g., encoder.layer3[-1])
        """
        self.model = model
        self.target_layer = target_layer

        self.gradients = None
        self.activations = None

        self._register_hooks()

    def _register_hooks(self):
        def forward_hook(module, input, output):
            self.activations = output.detach()

        def backward_hook(module, grad_input, grad_output):
            self.gradients = grad_output[0].detach()

        self.target_layer.register_forward_hook(forward_hook)
        self.target_layer.register_full_backward_hook(backward_hook)  # ✅ FIXED

    def generate(self, input_tensor, class_idx=None):
        """
        Generate Grad-CAM heatmap
        """
        self.model.eval()

        output = self.model(input_tensor)

        if class_idx is None:
            class_idx = torch.argmax(output, dim=1).item()

        self.model.zero_grad()
        output[:, class_idx].backward()

        gradients = self.gradients
        activations = self.activations

        # Global average pooling
        weights = gradients.mean(dim=(2, 3), keepdim=True)

        # Weighted combination
        cam = (weights * activations).sum(dim=1, keepdim=True)

        # ReLU
        cam = F.relu(cam)

        cam = cam.squeeze().cpu().numpy()

        # Normalize BEFORE resize (better stability)
        cam = cam - cam.min()
        cam = cam / (cam.max() + 1e-8)

        # Resize to input size dynamically
        h, w = input_tensor.shape[2], input_tensor.shape[3]
        cam = cv2.resize(cam, (w, h))

        # Optional smoothing (improves visualization)
        cam = cv2.GaussianBlur(cam, (15, 15), 0)

        return cam


def overlay_heatmap(image, cam, alpha=0.4):
    """
    Overlay Grad-CAM heatmap on image

    Args:
        image: numpy image (H, W, 3) in range [0,1]
        cam: heatmap (H, W) normalized [0,1]
    """

    # Convert cam to 0-255
    cam = np.uint8(255 * cam)

    # Apply colormap
    heatmap = cv2.applyColorMap(cam, cv2.COLORMAP_JET)

    # Ensure image is uint8
    image = np.uint8(255 * image)

    # Resize heatmap if needed (FIX for your error)
    if heatmap.shape[:2] != image.shape[:2]:
        heatmap = cv2.resize(heatmap, (image.shape[1], image.shape[0]))

    # Final safety check
    if heatmap.shape != image.shape:
        raise ValueError(
            f"Shape mismatch: image {image.shape}, heatmap {heatmap.shape}"
        )

    # Blend
    overlay = cv2.addWeighted(image, 1 - alpha, heatmap, alpha, 0)

    return overlay