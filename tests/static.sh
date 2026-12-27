#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir "$1"
for file in .nojekyll LICENSE NOTICE.md index.html style.css app.mjs worker.mjs engine.mjs format.mjs examples.mjs;do cp "$file" "$1/";done
