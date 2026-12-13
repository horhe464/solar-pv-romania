from __future__ import annotations

import os
import sys
from pathlib import Path


def _configure_gis_env() -> None:
    """Force PROJ and GDAL data paths to match the active Python environment (fixes stale system env vars)."""
    prefix = Path(sys.prefix)
    candidates_proj = [
        prefix / "Library" / "share" / "proj",
        prefix / "share" / "proj",
    ]
    candidates_gdal = [
        prefix / "Library" / "share" / "gdal",
        prefix / "share" / "gdal",
    ]

    for p in candidates_proj:
        if (p / "proj.db").exists():
            os.environ["PROJ_LIB"] = str(p)
            os.environ["PROJ_DATA"] = str(p)
            break

    for g in candidates_gdal:
        if g.exists():
            os.environ["GDAL_DATA"] = str(g)
            break


_configure_gis_env()
