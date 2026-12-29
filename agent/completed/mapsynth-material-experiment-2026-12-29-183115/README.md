# MapSynth experiment

This is an offline integration experiment on Garnet's existing DamagedHelmet PBR asset. The original maps and model are unchanged. Generated glTF variants reuse the original geometry and the channels the upstream recipe cannot represent. The adapter calls upstream code, without porting or modifying its algorithms.

## Reproduce on Windows

Run from the Garnet root. Rust 1.95+ and the Vulkan validation layer are required. This checkout uses an isolated Rust installation under `build/mapsynth-rust/`; a normal Rust installation also works.

```powershell
git clone https://github.com/xirtus/Mapsynth.git build/mapsynth-review
git -C build/mapsynth-review checkout 8b407c5f54c63415d3c180255ff3d35b8b10f9b9
. env/garnet.ps1
python.exe env/bin/build.py -C d --target GNtool-mesh-viewer
python.exe agent/workspace/mapsynth-material-experiment/experiment.py prepare

# For the isolated installation used in this experiment:
$env:RUSTUP_HOME = "$PWD/build/mapsynth-rust/rustup"
$env:CARGO_HOME = "$PWD/build/mapsynth-rust/cargo"
$env:CARGO_TARGET_DIR = "$PWD/build/mapsynth-target"
$env:VK_INSTANCE_LAYERS = 'VK_LAYER_KHRONOS_validation'
$env:MAPSYNTH_BACKEND = 'dx12'
$env:PATH = 'C:/VulkanSDK/1.4.363.1/Bin;' + $env:PATH
$cargo = "$PWD/build/mapsynth-rust/cargo/bin/cargo.exe"
& $cargo build --release --locked --manifest-path agent/workspace/mapsynth-material-experiment/adapter/Cargo.toml

& build/mapsynth-target/release/garnet-mapsynth-experiment.exe build/mapsynth-experiment/scans control build/mapsynth-experiment/control 1024
& build/mapsynth-target/release/garnet-mapsynth-experiment.exe build/mapsynth-experiment/scans helmet build/mapsynth-experiment/helmet 2048
python.exe agent/workspace/mapsynth-material-experiment/experiment.py decode

$viewer = "$PWD/build/windows.vc.d/bin/Debug/GNtool-mesh-viewer.exe"
& $viewer --hide-bounds --hide-axes --snapshot build/mapsynth-experiment/helmet-original.png media/asset-foundry/model/DamagedHelmet/DamagedHelmet.gltf
& $viewer --hide-bounds --hide-axes --snapshot build/mapsynth-experiment/helmet-plain.png build/mapsynth-experiment/helmet/plain/helmet.gltf
& $viewer --hide-bounds --hide-axes --snapshot build/mapsynth-experiment/helmet-bc.png build/mapsynth-experiment/helmet/bc/helmet.gltf
& $viewer --hide-bounds --hide-axes --snapshot build/mapsynth-experiment/helmet-downscale-128.png build/mapsynth-experiment/downscale-128/helmet.gltf
& $viewer --hide-bounds --hide-axes --snapshot build/mapsynth-experiment/helmet-downscale-256.png build/mapsynth-experiment/downscale-256/helmet.gltf
python.exe agent/workspace/mapsynth-material-experiment/experiment.py compare
```

Check every command's exit status and preserve stdout/stderr. GPU runs must complete without validation warnings/errors. Default viewer settings use a fixed three-quarter camera, 1280x720 raster rendering, exposure 0.002 and the same sunset environment. No interactive camera alignment is involved.

## What is measured

- Original 2K color and normal maps are bilinearly enlarged to the hard-coded upstream 4K scan input. Roughness is extracted from glTF's green channel.
- Missing displacement is approximated by periodic least-squares integration of the normal map. This is explicitly an **out-of-domain transfer experiment**, with an assumed 1 m tile width. UV island boundaries and nonuniform physical scale violate upstream assumptions.
- A separate generated 7x7 laid-stone control has actual coherent height and normal maps. It checks that the tracing/baking pipeline works on an input of the intended type.
- `trace(scan, 128)` produces a recipe. The saved recipe is reloaded before both uncompressed and BC3/BC5/BC1 GPU baking. The program records wall-clock tracing and GPU-bake-plus-wait times, excluding scan load, pipeline construction, image export and disk I/O. These are single-run observations, not runtime frame benchmarks.
- BC5 right/down normals are converted back to glTF's OpenGL convention, including positive-Z reconstruction. Recipe edge distance is discarded from color alpha because the helmet is opaque.
- Original metallic, AO and emissive information remains in separate original files. Roughness replaces only green in metallic/roughness. Mesh geometry, lights, camera and original AO are shared.
- Exported PNGs allow the existing C++ viewer to consume the results. They do **not** implement runtime Rust recipe decoding in Garnet, nor preserve the upstream BC GPU memory layout. Upstream `maps.bytes` describes its own BC bake, not the PNG variant's actual memory use in Garnet.
- Size accounting reports both the sample's five JPEG files and the actual glTF's image dependencies (which include a larger ARM PNG). Shared geometry, decoder code and common environment textures are excluded equally. Recipe plus retained channels is a hypothetical package requiring decode at load; exported PNG package sizes are separate.
- Screenshot PSNR/MAE is evaluated on display-encoded RGB. The full image includes an unchanged background; the fixed model crop is more representative. Neither metric is a perceptual-quality guarantee. Texture normal differences also report mean angular error.
- The 128/256 ordinary-image baselines filter albedo in linear color, average/normalize normals, and retain original remaining maps. They are simple alternatives rather than rate-optimized codecs.

All generated scans, recipes, maps, logs and screenshots are ignored under `build/mapsynth-experiment/`. `inventory.json` records the original input hashes and explicit assumptions; `metrics.json` and `comparison.json` contain measurements. The adapter's Cargo.lock pins the dependency resolution used by this checkout.
