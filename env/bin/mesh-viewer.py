#!/usr/bin/env python3
import importlib
import sys

utils = importlib.import_module("garnet-utils")

if __name__ == "__main__":
    # Resolve the executable from the checkout while keeping model paths relative to the caller.
    viewer = utils.get_root_folder() / "build/{variant}/bin/GNtool-mesh-viewer"
    sys.exit(
        utils.run_the_latest_binary(str(viewer), sys.argv[1:], check=False).returncode
    )
