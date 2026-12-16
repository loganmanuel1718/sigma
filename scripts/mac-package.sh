#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p "require('./package.json').version")
base="Sigma-$version"
app="$PWD/release/Sigma.app"
label="$base-macOS-universal"
stage=$(mktemp -d "${TMPDIR:-/tmp}/sigma-package.XXXXXX")
image="$stage/image"
mkdir -p "$image"
codesign --verify --strict --verbose=2 "$app"
slices=$(xcrun lipo -archs "$app/Contents/MacOS/Sigma")
[[ " $slices " == *" arm64 "* && " $slices " == *" x86_64 "* ]] || { echo "Missing Mach-O architecture in $slices" >&2; exit 1; }
[[ $(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist") == "$version" ]]
# Read the full report. With pipefail, an early grep exit can make codesign fail with SIGPIPE.
signature=$(codesign -dv "$app" 2>&1)
if [[ "$signature" == *"Signature=adhoc"* ]]; then
  label="$label-preview"
  echo "Packaging a local, ad hoc signed preview."
elif [[ -z "${SIGMA_SIGN_IDENTITY:-}" ]]; then
  echo "Set SIGMA_SIGN_IDENTITY to the Developer ID used to sign this app." >&2
  exit 1
fi
ditto --noextattr --noqtn "$app" "$image/Sigma.app"
ln -s /Applications "$image/Applications"
hdiutil create -quiet -volname "Sigma" -srcfolder "$image" -format UDZO -fs HFS+ "$stage/$label.dmg"
if [[ "$label" != *-preview ]]; then
  codesign --sign "$SIGMA_SIGN_IDENTITY" --timestamp "$stage/$label.dmg"
fi
hdiutil verify -quiet "$stage/$label.dmg"
mv -f "$stage/$label.dmg" "release/$label.dmg"
cp dist/Sigma.html "release/$base.html"
node scripts/source-archive.mjs
cd release
shasum -a 256 "$label.dmg" "$base-source.zip" "$base.html" > SHA256SUMS
shasum -a 256 -c SHA256SUMS
