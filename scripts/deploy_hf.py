"""Deploy Solar PV România (Docker Space) to Hugging Face Spaces via huggingface_hub API.

Avoids Git LFS binary restrictions on the 434 precomputed GeoTIFF/GeoPackage files.

Usage (local):
    set HF_TOKEN=hf_xxx
    python scripts/deploy_hf.py --space <hf_username>/solar-pv-romania

Usage (GitHub Actions):
    Configured automatically via repository secrets HF_TOKEN and HF_SPACE_ID.
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from huggingface_hub import HfApi

PROJECT_ROOT = Path(__file__).resolve().parent.parent

HF_FRONTMATTER = """---
title: Solar PV Romania — MCDA & RAA
emoji: ☀️
colorFrom: green
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

"""

IGNORE_PATTERNS = [
    ".git/**",
    ".github/**",
    ".vscode/**",
    "Archive/**",
    "raw_data/**",
    "cache/**",
    "data/scores/**",
    "**/__pycache__/**",
    "**/*.pyc",
    "*.egg-info/**",
    "frontend/node_modules/**",
    "frontend/dist/**",
    "*.ipynb",
    ".ipynb_checkpoints/**",
    ".env",
]


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync repository to Hugging Face Docker Space.")
    parser.add_argument(
        "--space",
        default=os.environ.get("HF_SPACE_ID", "").strip(),
        help="Target Hugging Face Space ID, e.g. 'horhe464/solar-pv-romania'",
    )
    parser.add_argument(
        "--token",
        default=os.environ.get("HF_TOKEN", "").strip(),
        help="Hugging Face Write Access Token (or set HF_TOKEN env var)",
    )
    parser.add_argument(
        "--create",
        action="store_true",
        help="Create the Docker Space automatically if it does not exist yet.",
    )
    args = parser.parse_args()

    if not args.space:
        print("ERROR: Missing Space ID. Pass --space <user>/<space> or set HF_SPACE_ID.", file=sys.stderr)
        return 1
    if not args.token:
        print("ERROR: Missing token. Pass --token hf_... or set HF_TOKEN.", file=sys.stderr)
        return 1

    api = HfApi(token=args.token)

    if args.create:
        print(f"Ensuring Hugging Face Docker Space '{args.space}' exists...")
        api.create_repo(
            repo_id=args.space,
            repo_type="space",
            space_sdk="docker",
            exist_ok=True,
            private=False,
        )

    print(f"Uploading project files + data/precomputed/ to Space '{args.space}'...")
    api.upload_folder(
        repo_id=args.space,
        repo_type="space",
        folder_path=str(PROJECT_ROOT),
        ignore_patterns=IGNORE_PATTERNS,
        commit_message="Deploy Solar PV Romania FastAPI + React + MapLibre platform",
    )

    readme_path = PROJECT_ROOT / "README.md"
    readme_body = readme_path.read_text(encoding="utf-8") if readme_path.exists() else ""
    if not readme_body.lstrip().startswith("---"):
        hf_readme = (HF_FRONTMATTER + readme_body).encode("utf-8")
        api.upload_file(
            path_or_fileobj=hf_readme,
            path_in_repo="README.md",
            repo_id=args.space,
            repo_type="space",
            commit_message="Update Hugging Face Space metadata header",
        )

    slug = args.space.replace("/", "-").lower()
    print("\nDeployment uploaded! Hugging Face Spaces is now building the Docker container.")
    print(f"  Space dashboard : https://huggingface.co/spaces/{args.space}")
    print(f"  Direct live URL : https://{slug}.hf.space")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
