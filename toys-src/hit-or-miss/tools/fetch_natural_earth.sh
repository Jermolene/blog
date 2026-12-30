#!/bin/sh
# Downloads the Natural Earth 1:10m layers that build_map.py reads (about 50 MB) into tools/ne/.
set -e
cd "$(dirname "$0")" && mkdir -p ne && cd ne
for f in ne_10m_land ne_10m_admin_0_map_units ne_10m_rivers_lake_centerlines ne_10m_rivers_europe ne_10m_lakes ne_10m_lakes_europe; do
  curl -fsSL -o "$f.geojson" "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/$f.geojson"
done
