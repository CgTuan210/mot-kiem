#!/usr/bin/env bash
set -euo pipefail

app_path=${1:?Usage: package-ios.sh path/to/App.app path/to/output.ipa}
output_path=${2:?Usage: package-ios.sh path/to/App.app path/to/output.ipa}

if [[ ! -d "$app_path" ]]; then
  echo "ERROR: Built app not found at $app_path" >&2
  exit 1
fi

echo "DTSDKName: $(plutil -extract DTSDKName raw -o - "$app_path/Info.plist" 2>/dev/null || echo unknown)"
if ! plutil -extract UIApplicationSceneManifest xml1 -o - "$app_path/Info.plist" >/dev/null; then
  echo "ERROR: Missing UIApplicationSceneManifest in built Info.plist" >&2
  exit 1
fi
for resource in public/index.html capacitor.config.json Frameworks/Capacitor.framework; do
  if [[ ! -e "$app_path/$resource" ]]; then
    echo "ERROR: Missing required bundle resource: $app_path/$resource" >&2
    exit 1
  fi
done

output_dir=$(dirname "$output_path")
mkdir -p "$output_dir"
output_dir=$(cd "$output_dir" && pwd -P)
output_file="$output_dir/$(basename "$output_path")"
stage_dir=$(mktemp -d "$output_dir/.ipa-stage.XXXXXX")
trap 'rm -rf "$stage_dir"' EXIT

mkdir "$stage_dir/Payload"
staged_app="$stage_dir/Payload/App.app"
cp -R "$app_path" "$staged_app"
for framework in "$staged_app/Frameworks/"*.framework "$staged_app/Frameworks/"*.dylib; do
  if [[ -e "$framework" ]]; then
    codesign --force --sign - "$framework"
  fi
done
codesign --force --sign - "$staged_app"

(cd "$stage_dir" && zip -qry output.ipa Payload)
mv -f "$stage_dir/output.ipa" "$output_file"
ls -lh "$output_file"
