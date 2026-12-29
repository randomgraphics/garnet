# Task: MapSynth material compression experiment

## Overview
- Branch: `wip/mapsynth-material-experiment`, from clean master `32061daea`.
- Status: adapter implemented; compiling upstream dependencies. No compression quality claim yet.
- Upstream pinned to `8b407c5f54c63415d3c180255ff3d35b8b10f9b9`; tracing source and GPU bake inspected.
- Located 2K DamagedHelmet. The female-head asset referenced by FX2 RT is missing locally.
- Remaining: run compression/control, render reconstructed assets, measure storage and quality, report limitations.
- Environment: isolated Rust installed under ignored build directory; mesh viewer rebuilt successfully. Original helmet snapshot captured with Vulkan validation enabled, no runtime warnings/errors. Existing third-party Assimp build emits /W4 vs /w override warnings.
- SHAPE files referenced by repo guidance are absent in this checkout; using the focused assignment skill's format.
- Scope is offline asset preparation and existing viewer validation; no gpu2/RDG implementation changes. The documented RDG staging branch does not exist locally or in cached remote refs.

## Goals
Evaluate whether MapSynth can compress existing Garnet PBR test assets while preserving their appearance. Retain original assets and make all comparisons reproducible. Also assess the upstream claims and limitations requested in the original review.

## Design
Use upstream algorithms, pin their revision, and bake reconstructed maps into separate glTF variants for the existing mesh viewer. Distinguish procedural substitution from compression. Do not invent displacement maps silently: DamagedHelmet supplies no displacement, while upstream trace expects square tileable colour/normal/roughness/displacement scans and models stones in a bed. Account for retained metallic, AO and emissive channels in storage totals.

--- PROGRESS (resume from "Last completed" / "In progress") ---
Last completed: Task 1.1 source/input audit; original validated viewer snapshot and experimental input preparation.
In progress: Task 2.1 compiling and executing upstream adapter.
Phase 1: complete; upstream revision pinned, actual asset availability checked.
--- END PROGRESS ---

--- REFERENCE ---
- https://github.com/xirtus/Mapsynth
- `src/sample/fx2/simple-pbr.cpp`
- `src/sample/fx2/simple-rt.cpp`
- `src/tool/mesh-viewer/README.md`

--- BUILD / CI ---
Initialize `. env/garnet.ps1`; use `python.exe env/bin/build.py` for Garnet builds. Vulkan runs require validation enabled and diagnostic-free output. Source images and output captures belong under ignored `build/mapsynth-experiment/`.

--- WORKFLOW / CONVENTIONS ---
Preserve original assets. No commit/push requested. Keep task active pending user sign-off.

--- TASK BREAKDOWN ---
Phase 1: Establish algorithm and assets
  Task 1.1: Inspect upstream source and test inputs, record exact applicability and revision.
    Verify: source inspection and asset inventory.
    Commit: planned boundary only; not authorized.
Phase 2: Execute comparison
  Task 2.1: Implement a reproducible offline adapter and run upstream compression on test assets, recording unsupported assumptions.
    Verify: packed recipe reload and reconstructed texture output; channel and storage accounting.
    Commit: planned boundary only; not authorized.
  Task 2.2: Render original and reconstructed models with the same viewer settings and quantify differences.
    Verify: validation-enabled viewer snapshots, visual inspection, image/storage/timing metrics.
    Commit: planned boundary only; not authorized.
Phase 3: Report
  Task 3.1: Explain measured results, upstream evidence, and production limitations.
    Verify: reproducible commands, linked captures, explicit gaps.
    Commit: planned boundary only; not authorized.

--- SUMMARY OF FILES TO TOUCH ---
- This task workspace: experiment adapter, review and evidence.
- Ignored build directories: upstream checkout/toolchain, recipes, reconstructed assets, captures.

## Final status
Completed offline experiment and report; awaiting user sign-off. Tasks 2.1, 2.2 and 3.1 complete with the Vulkan upstream failure and skipped CPU unit tests explicitly recorded in REPORT.md. D3D12 bake and Garnet validated viewer captures succeeded. No core engine changes, commits or pushes.


User signed off testing and requested cleanup. Archived task records; temporary downloads, isolated Rust toolchain and generated build/mapsynth* artifacts removed. Test branch deleted; no commits/pushes made. Historical output links refer to cleaned temporary files.

