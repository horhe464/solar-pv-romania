# ============================================================================
# Stage 1: Build React + TypeScript + MapLibre GL Frontend
# ============================================================================
FROM node:20-slim AS frontend-builder

WORKDIR /app/frontend
COPY frontend/package.json ./
RUN npm install --no-audit --no-fund

COPY frontend/ ./
RUN npm run build

# ============================================================================
# Stage 2: Production Python 3.12 + GDAL/Rasterio + FastAPI Runtime (Port 7860)
# Compatible out-of-the-box with Hugging Face Spaces Docker SDK (16 GB RAM)
# ============================================================================
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    LOW_MEMORY=1 \
    GDAL_CACHEMAX=16 \
    GDAL_DISABLE_READDIR_ON_OPEN=EMPTY_DIR \
    MALLOC_ARENA_MAX=2 \
    PORT=7860

RUN apt-get update && apt-get install -y --no-install-recommends \
    gdal-bin \
    libgdal-dev \
    libproj-dev \
    libgeos-dev \
    libspatialindex-dev \
    && rm -rf /var/lib/apt/lists/*

# Non-root user uid=1000 required by Hugging Face Spaces Docker runtime
RUN useradd -m -u 1000 appuser

WORKDIR /app

COPY requirements-prod.txt ./
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements-prod.txt

COPY pyproject.toml ./
COPY scoring/ ./scoring/
COPY backend/ ./backend/
COPY data/precomputed/ ./data/precomputed/
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

RUN chown -R appuser:appuser /app

USER appuser

EXPOSE 7860

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1"]
