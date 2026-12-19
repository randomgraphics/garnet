# Garnet Texture Viewer contributor guide

## Build and verify

From this directory, use Node 24 or newer, npm, stable Rust, Git and Git LFS. The browser test uses Edge on Windows or Chrome elsewhere. Set CHROMIUM_PATH for a specific Chromium executable.

```sh
rustup target add wasm32-unknown-unknown
npm ci
npm run package
```

The package script builds both locked release decoders, collects Rust licenses, runs regression tests and creates the VSIX. Use `npm run build` followed by `npm test` for development. Only runtime files and notices are included. See LICENSE and the packaged third-party.txt.

Garnet CIT also invokes this suite when node_modules is present. Use python.exe env/bin/cit.py --texture-viewer from the repository root to require it explicitly. CI runs it as a separate job. The extension and its generated tests need no Garnet libraries or media.

To measure Explorer preview switching without the texture decoder, run `node test/white-switch.js PATH_TO_VSCODE`. This optional test opens an isolated profile with a white-only editor and reports sampled dark intervals. VS Code can briefly hide the editor when switching files. For local BMP, PNG, JPEG, WebP, GIF and AVIF images up to 256 KiB, the viewer embeds a browser preview in the initial page while the decoder starts.

The standalone Arm decoder in astc.wasm is bundled for reproducibility. To regenerate, extract Arm astc-encoder tag 5.3.0 (codeload tarball SHA-256 6bd248f460b90576f90a5499c0f6b8d785b3af3837bcab82607d9a3b5bba77e2) and run node build-astc.js PATH_TO_EXTRACTED_SOURCE with Zig 0.14.1. The script removes scheduler locks from an isolated copy for single-threaded WASI. The SDK inventory can be refreshed with python inventory.py SDK_SHARED_DIR VK_XML GL_XML OBJC2_METAL_PIXELFORMAT_RS.

## Spatial analysis benchmark

Run `node test/benchmark-scopes.js path/to/image.exr` with a local HDR image. The benchmark measures the worker analysis functions without decoding, message transfer or drawing. It uses native EXR resolution and derives 3840×2160 and 7680×4320 byte previews by tiling or cropping. Each reported median uses three uncached runs after warm-up.

## CPU acceleration

The VSIX ships scalar and SIMD128 WebAssembly decoders. A runtime probe selects one module without checking OS or CPU names. The desktop host reads single local PNGs of at least 32 MiB in 4 MiB chunks. Static, non-interlaced RGBA16 images can decode while the host reads the next chunk. Virtual files, web hosts and comparisons use the workspace filesystem. PNG16 samples stay in 16-bit storage, including the low bits and hidden RGB. Browser-decoded images such as JPEG and WebP use the same raster inspection path without instantiating the Rust decoder.

Single raster images of at least 4,194,304 pixels use up to six row workers, bounded by logical CPU count and image height. Each owns a contiguous strip and returns display buffers by transfer. The viewer draws the strips directly and returns the buffers on the next update. Comparisons and GPU containers use the document worker. A failed nested worker startup falls back to the original surface. No shared memory, native add-on or GPU is required.

Run `node --test test/cpu.test.js test/scopes.test.js` after building to compare portable and parallel rendering, inspection, format switches, display curves and spatial bins. The browser test forces two logical cores to exercise an uneven strip boundary.

## CPU performance comparison, 1.5.0 and 1.6.0

The same 7680 by 4320 RGBA16 fixture and VS Code 1.151.0 on a Windows x64 Core i9-13900 were used for both versions. The installed extension ran in an isolated profile with six row workers in 1.6.0. A local cache may have served the file. Results apply to this test, and other CPU families have yet to be timed.

| Operation | 1.5.0 | 1.6.0 |
| --- | ---: | ---: |
| VS Code launch to full-size canvas (one run) | 13.64 s | 6.07 s |
| Reload including file transfer (median of 3) | 9.25 s | 2.18 s |
| Exposure update (median of 4) | 5.07 s | 60.8 ms |
| First histogram | 2.99 s | 184 ms |
| First RGB Parade | 3.15 s | 204 ms |
| Idle texel round trip (two observations) | 0.6 to 1.1 ms | 0.7 to 1.1 ms |
| Sampled peak sum of VS Code working sets | 8,185 MiB | 4,340 MiB |

The reload and control timings end two animation callbacks after the response. Peak working sets include VS Code and can double-count shared memory. The worker's decode timer now includes overlapping IPC, so compare complete reload times across versions. In a separate 4 MiB chunk test, the SIMD and scalar decoders took 1.56 s and 2.38 s respectively with 259 MiB of WebAssembly linear memory. Both produced all 132,710,400 samples exactly as decoded by OpenCV. The PNG SHA-256 is 27c720ea7b7b3de4e10a18347b81598c616a8e8b4efeca09ee0fe9caaf582b8a.
