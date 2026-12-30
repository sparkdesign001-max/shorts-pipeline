#!/usr/bin/env bash
# Installs what the realistic renderer needs into the current Python (3.13): Blender as a Python module, the system
# libraries it links to, and MakeHuman's people (data under AGPL, so it is fetched here and never kept in this repo; what is
# made with it is CC0). MH, or ~/.cache/makehuman, is where the people go.
set -euo pipefail
python -c "import sys; sys.exit(sys.version_info[:2] != (3, 13))" || { echo "Python 3.13 is needed"; exit 1; }
pip install -q bpy==5.3.1 numpy pillow
S=""; [ "$(id -u)" = 0 ] || S=sudo
$S apt-get update -qq || true
$S apt-get install -y -qq libxkbcommon0 libsm6 libxi6 libxxf86vm1 libxfixes3 libxrender1 libgl1 libegl1 \
  xvfb libgl1-mesa-dri libegl-mesa0 mesa-vulkan-drivers fonts-noto-color-emoji libfribidi0 > /dev/null   # this line: data races (race.py) draw with a software graphics card, and fly emoji flags
D="${MH_CACHE:-$HOME/.cache/makehuman}"
if [ ! -f "$D/data/targets.npz" ]; then
  T=$(mktemp -d)
  curl -sSfL --retry 5 -o "$T/mh.deb" https://old-releases.ubuntu.com/ubuntu/pool/universe/m/makehuman/makehuman-data_1.1.1-1.2_all.deb
  echo "f53eb54ab7604a480e79f0c92ffd3f32d67ab20a6810b78e745ea1fe1097bfde  $T/mh.deb" | sha256sum -c - > /dev/null
  dpkg-deb -x "$T/mh.deb" "$T/x"
  mkdir -p "$D" && rm -rf "$D/data" && cp -r "$T/x/usr/share/makehuman/data" "$D/data" && rm -rf "$T"
fi
echo "Blender and people ready"
