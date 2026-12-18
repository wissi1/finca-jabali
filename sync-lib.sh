#!/bin/sh
# Copies the object library (the committed lib/ of ../finca-jabali-three) into ./lib, which the walkthrough loads for the
# Realistic style and the Detailed builds. Run it after the library changes, then commit lib/ here.
set -e
here="$(cd "$(dirname "$0")" && pwd)"
src="${1:-$here/../finca-jabali-three}"
rm -rf "$here/lib"
git -C "$src" archive HEAD lib | tar -x -C "$here"
git -C "$src" rev-parse --short HEAD > "$here/lib/VERSION"
echo "lib/ is the library at $(cat "$here/lib/VERSION")"
