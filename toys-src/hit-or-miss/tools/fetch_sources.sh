#!/bin/sh
# Downloads what build_map.py reads (about 500 MB) into tools/sources/, which git ignores:
# Natural Earth's vector layers, Mapzen's terrain tiles, from AWS Open Data, OS Open Built Up Areas and GeoNames' cities.
set -e
cd "$(dirname "$0")" && mkdir -p sources/ne && cd sources
for f in 10m_land 10m_admin_0_map_units 10m_admin_0_boundary_lines_land 10m_admin_1_states_provinces 10m_rivers_lake_centerlines \
  10m_rivers_europe 10m_lakes 10m_lakes_europe 10m_urban_areas 10m_populated_places_simple \
  50m_land 50m_lakes 50m_rivers_lake_centerlines 50m_admin_0_boundary_lines_land 50m_admin_1_states_provinces_lines; do
  curl -fsSL -o "ne/$f.geojson" "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_$f.geojson"
done
# heights: the whole world at zoom 5, and the UK at zoom 7
mkdir -p height && { for x in $(seq 0 31); do for y in $(seq 0 31); do echo 5/$x/$y; done; done; for x in $(seq 59 65); do for y in $(seq 33 43); do echo 7/$x/$y; done; done; } |
  xargs -P 24 -I @ sh -c 'f=height/$(echo @ | tr / -).png; [ -s $f ] || curl -fsSL --retry 4 -o $f https://s3.amazonaws.com/elevation-tiles-prod/terrarium/@.png'
curl -fsSL -o bua.zip "https://api.os.uk/downloads/v1/products/BuiltUpAreas/downloads?area=GB&format=GeoPackage&redirect" && unzip -qo bua.zip os_open_built_up_areas.gpkg
curl -fsSL -o cities.zip "https://download.geonames.org/export/dump/cities15000.zip" && unzip -qo cities.zip
rm -f bua.zip cities.zip
