# ── Stage 1: builder ──────────────────────────────────────────────────────
FROM python:3.11-slim AS builder

WORKDIR /build
COPY requirements.txt .

# Use CPU-only PyTorch index so we don't pull 1.7 GB of CUDA libraries.
# The --extra-index-url in requirements.txt is honoured by pip install -r,
# but we also pass it explicitly here as a safeguard.
RUN pip install --upgrade pip && \
    pip install --no-cache-dir \
        --extra-index-url https://download.pytorch.org/whl/cpu \
        --prefix=/install \
        -r requirements.txt


# ── Stage 2: runtime ──────────────────────────────────────────────────────
FROM python:3.11-slim

WORKDIR /app

# System deps required by OpenCV headless and Pillow
RUN apt-get update && apt-get install -y --no-install-recommends \
        libglib2.0-0 libsm6 libxext6 libxrender-dev libgl1 \
    && rm -rf /var/lib/apt/lists/*

# Copy installed Python packages from builder stage
COPY --from=builder /install /usr/local

# Copy application source
COPY . .

# Ensure upload and model directories exist.
# The models/dr_classifier_ssl folder must be committed to the repo
# so it is available inside the image at /app/models/dr_classifier_ssl.
RUN mkdir -p uploads/heatmaps

# Non-root user for security
RUN useradd -m appuser && chown -R appuser /app
USER appuser

EXPOSE 8000

# Single worker — ResNet-50 is loaded once into memory.
# Multiple workers would each load a separate copy of the model,
# quickly exhausting RAM on Render's standard tier.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
