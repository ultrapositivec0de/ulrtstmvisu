# Stage 8 Audit Note — CI/CD, Packaging, Linux XDG & Android/TWA

Date: 2026-12-02  
App Version Checked: `4.8.17` (`npm run check:tauri` -> PASS)

## 1. Audited `.github/workflows/` Files (Kept Untouched & Working)
1. `release.yml` (`v*` tags / manual dispatch):
   - Runs `npm run check:tauri`, `cargo metadata`, `npm run lint`, `npm run build`.
   - Builds `ubuntu-26.04` (`.deb`, `.AppImage`) and `windows-latest` with `TAURI_SIGNING_PRIVATE_KEY` support (`tauri-apps/tauri-action@v1`, `releaseDraft: true`).
2. `desktop-linux.yml`: Builds Linux packages on `ubuntu-26.04` with WebKitGTK / AppImage dependencies + signing env vars.
3. `desktop-windows.yml`: Builds Windows binaries cleanly with `check:tauri` + `lint` + `build`.
4. `android-release.yml` & `Android_SING_release.yaml`:
   - Enforce least-privilege SAF Android permissions (stripping `*EXTERNAL_STORAGE*` / `*READ_MEDIA_*`).
   - Support release keystore secrets (`ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) with clean debug-signing fallback when secrets are absent.
   - Build `--apk --split-per-abi` and `--aab`, appending `-v${VERSION}` consistently.
5. `multibuild.yml`: Manual combined Desktop + Android pipeline.
6. `neutralino.yml` & `2_test_neutralino.yml`: Neutralino build with `org.ultraeditor.neutralino` and versioned `.zip` artifact.
7. `deploy-pages.yml` & `web-release.yml`: Web SPA & GitHub Pages deployment.
8. `sync_to_ulrtstmvisu.yml`: Mirrors `main` to public org repo `ultrapositivec0de/ulrtstmvisu`.

**Decision**: All existing workflows, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/src/lib.rs`, and `neutralino-build/neutralino.config.json` are already consistent and aligned (`4.8.17`). No breaking workflow/Rust rewrites were introduced.

## 2. Non-Intrusive Additions Implemented
- **`src/services/updateCheckService.ts`**:
  - SemVer comparator (`compareSemverVersions`) and safe on-demand update checker in Settings -> About.
  - Detects native Tauri updater command when/if compiled, falling back cleanly to GitHub Releases API (`ultrapositivec0de/ulrtstmvisu` or user-configured repo slug in Advanced Settings).
  - Never blocks startup or polls automatically in background.
- **`src/components/modals/settings/SettingsAboutTab.tsx`**:
  - Updated version fallback from `v4.8.11` to `v4.8.17` (`getCurrentAppVersion()`).
  - Added compact "Check for Updates" panel with direct external link to GitHub release page.
- **`public/.well-known/assetlinks.json`**:
  - Added standard TWA Digital Asset Links template referencing `com.ultraeditor.desktop` (placeholder SHA-256 fingerprint ready for Play/keystore verification).
