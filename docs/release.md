# Releasing Sigma

The regular build only produces local artifacts. CI does not publish releases or handle signing credentials.

## Validate the source

1. Review the version in `package.json` and the numeric build number in `macOS/Info.plist`. The short Mac version comes from the package version. Review the bundle identifier and document type before the first public build. Keep both stable for updates.
2. Review the MIT copyright line, dependency notices, branding, README and changelog. The application contains original code, the editor sample and third-party packages. Keep any analysis inputs, local evidence bundles and credentials outside the source distribution.
3. Run a clean install, tests and a preview build. Inspect both archives and their contents.

```sh
npm ci
npm audit
npm test
npm run build
npx playwright install chromium
npm run test:ui
npm run mac:test
npm run mac:release
(cd release && shasum -a 256 -c SHA256SUMS)
```

The local Mac app is `release/Sigma.app`. The DMG includes a shortcut to Applications. The preview has an ad hoc signature and a `-preview.dmg` filename. It is intended for local testing. The source ZIP and standalone HTML are independent of Mac signing.

## Check the Mac experience

- Start the app from Finder. Check About, Open Sample Design, New Design, the window menu and keyboard shortcuts. Open a local image and use multiple document windows.
- Save with Command S, change the same project, use Save As and verify that the first file is intact. Close with unsaved changes and exercise Cancel. Double-click a .sigma file and check Open Recent.
- Export a frame as PNG, JPG and SVG. Test canceling the save panel. Check the original project and exported files.
- Verify the minimum supported macOS version and both CPU architectures on real hardware before claiming compatibility. The build checks slices, not runtime compatibility on each machine.

## Prepare a public Mac download

Use an authorized **Developer ID Application** certificate and an Apple notary keychain profile on the signing Mac. Follow Apple's [Developer ID distribution](https://developer.apple.com/documentation/xcode/distributing-your-app-outside-the-mac-app-store) and [notarization instructions](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow). Store credentials in Keychain. The following submission sends the signed disk image to Apple. Run it only when authorized to distribute that build.

```sh
export SIGMA_SIGN_IDENTITY="Developer ID Application: YOUR NAME (TEAMID)"
npm run mac:release
cd release
version=$(node -p "require('../package.json').version")
base="Sigma-$version"
image="$base-macOS-universal.dmg"
codesign --verify --strict --verbose=2 Sigma.app
codesign --verify --verbose=2 "$image"
xcrun notarytool submit "$image" --keychain-profile "Sigma-Notary" --wait
```

After Apple reports **Accepted**, attach and validate the ticket, then regenerate the digest because the DMG bytes changed.

```sh
xcrun stapler staple "$image"
xcrun stapler validate "$image"
hdiutil verify "$image"
shasum -a 256 "$image" "$base-source.zip" "$base.html" > SHA256SUMS
shasum -a 256 -c SHA256SUMS
```

Test the downloaded DMG on a separate Mac. Confirm a normal Finder launch and verify that its signing identity matches the expected publisher. Publish only the exact files listed in the final checksum manifest and the manifest itself.

## Repository checklist

- Confirm the public repository owner, name and visibility. Check the source history for sensitive files, enable private vulnerability reporting and configure branch protection.
- Wait for the Checks workflow on the proposed revision. Confirm the source ZIP builds in a fresh directory.
- Date the changelog, tag the reviewed revision and draft release notes. Link the changelog, include known limitations and list the platforms actually tested. Obtain maintainer approval before publishing.
