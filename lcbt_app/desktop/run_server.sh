#!/usr/bin/env bash
# A user service starts outside the interactive shell.
set -e
cd -- "$(dirname -- "$0")/../.."
if [[ -f /opt/ros/jazzy/setup.bash ]]; then
    source /opt/ros/jazzy/setup.bash
fi
if [[ -f install/local_setup.bash ]]; then
    source install/local_setup.bash
fi
exec /usr/bin/python3 -m lcbt_app.server
