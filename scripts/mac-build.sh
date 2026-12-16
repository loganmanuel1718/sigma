#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(uname -s) == Darwin ]] || { echo "Building Sigma.app requires macOS and Xcode." >&2; exit 1; }
version=$(node -p "require('./package.json').version")
minimum=$(plutil -extract LSMinimumSystemVersion raw macOS/Info.plist)
work="$PWD/.build"
mkdir -p "$work/swift-modules" "$work/AppIcon.iconset" release
stage=$(mktemp -d "${TMPDIR:-/tmp}/sigma-build.XXXXXX")
app="$stage/Sigma.app"
contents="$app/Contents"
resources="$contents/Resources"
mkdir -p "$contents/MacOS" "$resources"
cp macOS/Info.plist "$contents/"
plutil -replace CFBundleShortVersionString -string "$version" "$contents/Info.plist"
cp dist/Sigma.html dist/THIRD-PARTY-NOTICES.txt LICENSE "$resources/"
export CLANG_MODULE_CACHE_PATH="$work/swift-modules"
xcrun swift -module-cache-path "$CLANG_MODULE_CACHE_PATH" scripts/icon.swift "$work/AppIcon.iconset"
iconutil -c icns "$work/AppIcon.iconset" -o "$resources/AppIcon.icns"
plutil -lint "$contents/Info.plist"
compile() {
  local arch="$1"; shift
  xcrun swiftc -module-name Sigma -swift-version 5 -O -whole-module-optimization \
    -target "${arch}-apple-macosx$minimum" -module-cache-path "$CLANG_MODULE_CACHE_PATH" \
    -sdk "$(xcrun --sdk macosx --show-sdk-path)" "$@" macOS/*.swift -o "$stage/Sigma-$arch"
}
if [[ "${1:-}" == "--smoke" ]]; then
  arch=$(uname -m)
  compile "$arch" -D SMOKE
  mv "$stage/Sigma-$arch" "$contents/MacOS/Sigma"
  plutil -replace CFBundleIdentifier -string org.sigmaeditor.Sigma.Smoke "$contents/Info.plist"
  plutil -replace CFBundleDocumentTypes.0.LSHandlerRank -string Alternate "$contents/Info.plist"
  codesign --force --sign - --options runtime "$app"
  # Use Launch Services just like a Finder launch so WebKit gets a normal application session.
  touch "$stage/output.log" "$stage/error.log"
  open -F -n -W --stdout "$stage/output.log" --stderr "$stage/error.log" "$app"
  cat "$stage/output.log"
  if ! grep -q 'PASS Native smoke suite' "$stage/output.log"; then
    tail -20 "$stage/error.log" >&2
    exit 1
  fi
  cp "$stage/preview.png" "$work/preview.png"
  exit 0
fi
compile arm64
compile x86_64
xcrun lipo -create "$stage/Sigma-arm64" "$stage/Sigma-x86_64" -output "$contents/MacOS/Sigma"
slices=$(xcrun lipo -archs "$contents/MacOS/Sigma")
[[ " $slices " == *" arm64 "* && " $slices " == *" x86_64 "* ]] || { echo "Missing Mach-O architecture in $slices" >&2; exit 1; }
identity="${SIGMA_SIGN_IDENTITY:--}"
if [[ "$identity" == "-" ]]; then
  codesign --force --sign - --options runtime "$app"
else
  codesign --force --sign "$identity" --timestamp --options runtime "$app"
fi
codesign --verify --strict --verbose=2 "$app"
# Replace only a prior generated bundle. Keep old outputs out of the new archive.
if [[ -e release/Sigma.app ]]; then mv release/Sigma.app "$stage/previous.app"; fi
mv "$app" release/Sigma.app
echo "Built release/Sigma.app ($version, arm64 + x86_64)"
