"""Compatibility entry point for python3 scripts/agv_monitor.py."""

from pathlib import Path
import sys

if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from lcbt_app.server import main

    main()
