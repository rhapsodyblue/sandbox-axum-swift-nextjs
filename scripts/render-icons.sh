#!/bin/sh
# Renders the app icons from their SVG sources (run from anywhere on a Mac; needs Xcode's swift):
# the iOS app icon (1024px, opaque) and the web app's apple-icon (180px, opaque) from ios/AppIcon.svg,
# and the web app's PNG favicon (32px) from web/app/icon.svg.
set -eu
cd "$(dirname "$0")/.."
render() { xcrun swift scripts/render-icon.swift "$@"; }
render ios/AppIcon.svg ios/TaskManager/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png 1024 opaque
render ios/AppIcon.svg web/app/apple-icon.png 180 opaque
render web/app/icon.svg web/app/icon1.png 32
