#!/bin/sh
# Fetches the official MakeHuman system assets (CC0) as build input. Usage: fetch.sh <new folder>; then export MH_111=<folder>/data
set -e
SUM=b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107
mkdir -p "$1/data"
curl -fsSL https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip -o "$1/pack.zip"
echo "$SUM  $1/pack.zip" | sha256sum -c -
unzip -q -o "$1/pack.zip" -d "$1/data"
rm "$1/pack.zip"
