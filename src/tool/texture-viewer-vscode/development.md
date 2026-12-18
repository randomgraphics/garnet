# Garnet Texture Viewer contributor guide

## Build and verify

From this directory, use Node 24 or newer, npm, stable Rust, Git and Git LFS. The browser test uses Edge on Windows or Chrome elsewhere. Set CHROMIUM_PATH for a specific Chromium executable.

```sh
rustup target add wasm32-unknown-unknown
npm ci
npm run package
```

The package script builds the locked release decoder, collects Rust licenses, runs regression tests and creates the VSIX. Use `npm run build` followed by `npm test` for development. Only runtime files and notices are included. See LICENSE and the packaged third-party.txt.

Garnet CIT also invokes this suite when node_modules is present. Use python.exe env/bin/cit.py --texture-viewer from the repository root to require it explicitly. CI runs it as a separate job. The extension and its generated tests need no Garnet libraries or media.

To measure Explorer preview switching without the texture decoder, run `node test/white-switch.js PATH_TO_VSCODE`. This optional test opens an isolated profile with a white-only editor and reports sampled dark intervals. VS Code can briefly hide the editor when switching files. For local BMP, PNG, JPEG, WebP, GIF and AVIF images up to 256 KiB, the viewer embeds a browser preview in the initial page while the decoder starts.

The standalone Arm decoder in astc.wasm is bundled for reproducibility. To regenerate, extract Arm astc-encoder tag 5.3.0 (codeload tarball SHA-256 6bd248f460b90576f90a5499c0f6b8d785b3af3837bcab82607d9a3b5bba77e2) and run node build-astc.js PATH_TO_EXTRACTED_SOURCE with Zig 0.14.1. The script removes scheduler locks from an isolated copy for single-threaded WASI. The SDK inventory can be refreshed with python inventory.py SDK_SHARED_DIR VK_XML GL_XML OBJC2_METAL_PIXELFORMAT_RS.

## Spatial analysis benchmark

Run `node test/benchmark-scopes.js path/to/image.exr` with a local HDR image. The benchmark measures the worker analysis functions without decoding, message transfer or drawing. It uses native EXR resolution and derives 3840×2160 and 7680×4320 byte previews by tiling or cropping. Each reported median uses three uncached runs after warm-up.
