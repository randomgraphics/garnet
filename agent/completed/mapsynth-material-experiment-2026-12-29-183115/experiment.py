"""Reproduce the MapSynth transfer experiment without changing source assets.

The helmet is an out-of-domain input: the generated height is a periodic
least-squares normal integration, not measured displacement. All retained PBR
channels must be counted alongside the recipe when discussing package size.
"""

import argparse
import hashlib
import json
import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "build/mapsynth-experiment"
SOURCE = ROOT / "media/asset-foundry/model/DamagedHelmet"


def rgb(path):
    return np.asarray(Image.open(path).convert("RGB"))


def uri(path, directory):
    # Assimp's glTF importer resolves buffer URIs relative to the model even
    # when given a Windows drive path, so use spec-compatible relative URIs.
    return Path(os.path.relpath(path, directory)).as_posix()


def save_scan(array, path):
    image = Image.fromarray(np.uint8(np.clip(array, 0, 255)))
    image = image.resize((4096, 4096), Image.Resampling.BILINEAR)
    image.convert("RGB").save(path, quality=100, subsampling=0)


def prepare():
    scans = OUT / "scans"
    scans.mkdir(parents=True, exist_ok=True)
    color = rgb(SOURCE / "baseColor_1.jpg")
    normal = rgb(SOURCE / "normal_1-gl.jpg")
    mr = rgb(SOURCE / "metallicRoughness_1.jpg")
    n = normal.astype(np.float64) / 127.5 - 1
    # Match upstream trace's right/down height-slope convention. Periodicity is
    # an upstream assumption and deliberately remains visible in this trial.
    sx = -n[:, :, 0] / np.maximum(n[:, :, 2], 0.15)
    sy = n[:, :, 1] / np.maximum(n[:, :, 2], 0.15)
    size = color.shape[0]
    ky, kx = np.meshgrid(
        np.fft.fftfreq(size) * 2 * math.pi,
        np.fft.fftfreq(size) * 2 * math.pi,
        indexing="ij",
    )
    denominator = kx * kx + ky * ky
    denominator[0, 0] = 1
    height_fft = (-1j * kx * np.fft.fft2(sx) - 1j * ky * np.fft.fft2(sy)) / denominator
    height_fft[0, 0] = 0
    height = np.fft.ifft2(height_fft).real
    height = (height - height.min()) / max(float(np.ptp(height)), 1e-10)
    for name, data in [
        ("diff", color),
        ("nor_gl", normal),
        ("rough", mr[:, :, 1]),
        ("disp", height * 255),
    ]:
        save_scan(data, scans / f"helmet_{name}_4k.jpg")
    inventory = {
        "upstream_revision": "8b407c5f54c63415d3c180255ff3d35b8b10f9b9",
        "input": "DamagedHelmet: square UV atlas, not tileable stone scan",
        "assumptions": [
            "2K inputs bilinearly enlarged to upstream's hard-coded 4K input size",
            "Missing displacement approximated by periodic normal integration",
            "Tile width assumed to be 1 metre; a UV atlas has no uniform physical scale",
            "Metallic, AO and emissive retained separately; not encoded by TRACE1",
        ],
        "files": {
            p.name: {
                "bytes": p.stat().st_size,
                "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
            }
            for p in SOURCE.iterdir()
            if p.suffix in [".jpg", ".png", ".gltf", ".bin"]
        },
    }
    (OUT / "inventory.json").write_text(json.dumps(inventory, indent=2) + "\n")
    for resolution in [128, 256]:
        destination = OUT / f"downscale-{resolution}"
        destination.mkdir(exist_ok=True)
        factor = size // resolution
        for name, source in [("baseColor.png", color), ("normal.png", normal)]:
            value = source.astype(np.float64) / 255
            if name == "baseColor.png":
                value = np.where(
                    value <= 0.04045, value / 12.92, ((value + 0.055) / 1.055) ** 2.4
                )
            else:
                value = value * 2 - 1
                value /= np.maximum(np.linalg.norm(value, axis=-1, keepdims=True), 1e-8)
            value = value.reshape(resolution, factor, resolution, factor, 3).mean(
                axis=(1, 3)
            )
            if name == "baseColor.png":
                value = np.where(
                    value <= 0.0031308,
                    value * 12.92,
                    1.055 * value ** (1 / 2.4) - 0.055,
                )
            else:
                value /= np.maximum(np.linalg.norm(value, axis=-1, keepdims=True), 1e-8)
                value = value * 0.5 + 0.5
            Image.fromarray(np.uint8(np.clip(value * 255 + 0.5, 0, 255))).save(
                destination / name
            )
        model = json.loads((SOURCE / "DamagedHelmet.gltf").read_text())
        for buffer in model["buffers"]:
            buffer["uri"] = uri(SOURCE / buffer["uri"], destination)
        replacements = {
            "baseColor_1.jpg": "baseColor.png",
            "normal_1-gl.jpg": "normal.png",
        }
        for image in model["images"]:
            image["uri"] = (
                replacements[image["uri"]]
                if image["uri"] in replacements
                else uri(SOURCE / image["uri"], destination)
            )
        (destination / "helmet.gltf").write_text(json.dumps(model, indent=2) + "\n")
    # A deterministic, in-domain control: 7x7 raised laid stones. No downloaded
    # scan and no missing displacement; useful for separating tool failures.
    y, x = np.mgrid[:1024, :1024].astype(np.float32) / 1024
    u, v = (x * 7) % 1 - 0.5, (y * 7) % 1 - 0.5
    edge = (
        np.minimum(
            0.40 - np.maximum(abs(u), abs(v)), (0.70 - abs(u) - abs(v)) / np.sqrt(2)
        )
        / 7
    )
    height = np.clip((edge + 0.002) / 0.004, 0, 1) * 0.012
    sy, sx = np.gradient(height, 1 / 1024)
    normal = np.stack([-sx, sy, np.ones_like(sx)], axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    stone = edge > 0
    rng = np.random.default_rng(7)
    grain = rng.uniform(-10, 10, (1024, 1024, 1))
    color = np.where(stone[:, :, None], [160, 150, 140], [90, 70, 50]) + grain
    for name, data in [
        ("diff", color),
        ("nor_gl", (normal + 1) * 127.5),
        ("rough", np.where(stone, 140, 205)),
        ("disp", height / 0.025 * 255 + 51),
    ]:
        save_scan(data, scans / f"control_{name}_4k.jpg")
    print("Prepared scans:", scans)


def decode():
    import texture2ddecoder

    for stem in ["helmet", "control"]:
        directory = OUT / stem
        metrics = json.loads((directory / "metrics.json").read_text())
        size = metrics["size"]
        for mode in ["plain", "bc"]:
            arrays = []
            for i in range(3):
                data = (directory / f"{mode}-{i}.raw").read_bytes()
                if mode == "bc":
                    decoder = [
                        texture2ddecoder.decode_bc3,
                        texture2ddecoder.decode_bc5,
                        texture2ddecoder.decode_bc1,
                    ][i]
                    # texture2ddecoder returns BGRA, independently of block format.
                    data = decoder(data, size, size)
                    array = np.frombuffer(data, np.uint8).reshape(size, size, 4)[
                        :, :, [2, 1, 0, 3]
                    ]
                else:
                    channels = 2 if i == 1 else 4
                    array = np.frombuffer(data, np.uint8).reshape(size, size, channels)
                arrays.append(array)
            destination = directory / mode
            destination.mkdir(exist_ok=True)
            Image.fromarray(arrays[0][:, :, :3]).save(destination / "baseColor.png")
            # Upstream stores normals in right/down coordinates; glTF is GL +Y up.
            xy = arrays[1][:, :, :2].astype(np.float32) / 127.5 - 1
            z = np.sqrt(np.maximum(1 - np.sum(xy * xy, axis=-1), 0))
            normal = np.stack([xy[:, :, 0], -xy[:, :, 1], z], axis=-1)
            normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-8)
            Image.fromarray(np.uint8(np.clip((normal + 1) * 127.5 + 0.5, 0, 255))).save(
                destination / "normal.png"
            )
            Image.fromarray(arrays[2][:, :, 0]).save(destination / "roughness.png")
            if stem != "helmet":
                continue
            mr = rgb(SOURCE / "metallicRoughness_1.jpg").copy()
            if mr.shape[:2] != (size, size):
                raise ValueError("Keep helmet bake size equal to its 2K source")
            mr[:, :, 1] = arrays[2][:, :, 0]
            Image.fromarray(mr).save(destination / "metallicRoughness.png")
            model = json.loads((SOURCE / "DamagedHelmet.gltf").read_text())
            # Reuse original geometry and unencoded channels without copying assets.
            for buffer in model["buffers"]:
                buffer["uri"] = uri(SOURCE / buffer["uri"], destination)
            mapping = {
                "baseColor_1.jpg": "baseColor.png",
                "normal_1-gl.jpg": "normal.png",
                "metallicRoughness_1.jpg": "metallicRoughness.png",
            }
            for image in model["images"]:
                image["uri"] = (
                    mapping[image["uri"]]
                    if image["uri"] in mapping
                    else uri(SOURCE / image["uri"], destination)
                )
            (destination / "helmet.gltf").write_text(json.dumps(model, indent=2) + "\n")
        print("Decoded", stem)


def psnr(a, b):
    mse = float(np.mean((a.astype(np.float64) - b.astype(np.float64)) ** 2))
    return None if mse == 0 else 10 * math.log10(255 * 255 / mse)


def compare():
    report = {"textures": {}, "screenshots": {}}
    originals = {
        "baseColor.png": "baseColor_1.jpg",
        "normal.png": "normal_1-gl.jpg",
        "metallicRoughness.png": "metallicRoughness_1.jpg",
    }
    for name, source in originals.items():
        a = rgb(SOURCE / source)
        report["textures"][name] = {}
        for mode in ["plain", "bc"]:
            b = rgb(OUT / "helmet" / mode / name)
            values = {
                "psnr_db": psnr(a, b),
                "mae_byte": float(np.abs(a.astype(float) - b).mean()),
            }
            if name == "normal.png":
                na, nb = a.astype(float) / 127.5 - 1, b.astype(float) / 127.5 - 1
                na /= np.maximum(np.linalg.norm(na, axis=-1, keepdims=True), 1e-8)
                nb /= np.maximum(np.linalg.norm(nb, axis=-1, keepdims=True), 1e-8)
                values["mean_angle_degrees"] = float(
                    np.degrees(
                        np.arccos(np.clip(np.sum(na * nb, axis=-1), -1, 1))
                    ).mean()
                )
            report["textures"][name][mode] = values
    for mode in ["plain", "bc", "downscale-128", "downscale-256"]:
        original = OUT / "helmet-original.png"
        changed = OUT / f"helmet-{mode}.png"
        if original.exists() and changed.exists():
            a, b = rgb(original), rgb(changed)
            crop_a, crop_b = a[145:640, 450:885], b[145:640, 450:885]
            report["screenshots"][mode] = {
                "full_frame_psnr_db": psnr(a, b),
                "full_frame_mae_byte": float(np.abs(a.astype(float) - b).mean()),
                "fixed_model_crop_xyxy": [450, 145, 885, 640],
                "crop_psnr_db": psnr(crop_a, crop_b),
                "crop_mae_byte": float(np.abs(crop_a.astype(float) - crop_b).mean()),
            }
    for kind, paths in [
        ("render", [OUT / f"helmet-{v}.png" for v in ["original", "plain", "bc"]]),
        (
            "albedo",
            [SOURCE / "baseColor_1.jpg"]
            + [OUT / "helmet" / v / "baseColor.png" for v in ["plain", "bc"]],
        ),
    ]:
        if not all(p.exists() for p in paths):
            continue
        images = [Image.open(p).convert("RGB") for p in paths]
        width = 640
        height = round(images[0].height / images[0].width * width)
        sheet = Image.new("RGB", (width * 3, height + 36), "#202020")
        draw = ImageDraw.Draw(sheet)
        for i, (label, image) in enumerate(
            zip(["Original", "MapSynth plain", "MapSynth BC bake"], images)
        ):
            draw.text((i * width + 12, 10), label, fill="white")
            sheet.paste(
                image.resize((width, height), Image.Resampling.LANCZOS), (i * width, 36)
            )
        sheet.save(OUT / f"comparison-{kind}.png")
    source_bytes = sum(
        (SOURCE / name).stat().st_size
        for name in [
            "baseColor_1.jpg",
            "normal_1-gl.jpg",
            "metallicRoughness_1.jpg",
            "emissive_1.jpg",
            "occlusion_1.jpg",
        ]
    )
    retained_bytes = sum(
        (SOURCE / name).stat().st_size
        for name in ["metallicRoughness_1.jpg", "emissive_1.jpg", "occlusion_1.jpg"]
    )
    recipe_bytes = (OUT / "helmet/material.trace").stat().st_size
    report["storage"] = {
        "sample_original_five_jpeg_bytes": source_bytes,
        "retained_mr_ao_emissive_bytes": retained_bytes,
        "trace_recipe_bytes": recipe_bytes,
        "recipe_plus_retained_bytes": recipe_bytes + retained_bytes,
        "package_ratio_original_over_recipe_plus_retained": source_bytes
        / (recipe_bytes + retained_bytes),
        "note": "Recipe path requires decode at load; standalone PNG glTF variants are larger artifacts. AO file accounting follows simple-pbr, while viewer glTF uses ARM PNG; see report.",
    }
    model = json.loads((SOURCE / "DamagedHelmet.gltf").read_text())
    original_images = {image["uri"] for image in model["images"]}
    retained_images = original_images - {"baseColor_1.jpg", "normal_1-gl.jpg"}
    report["storage"]["viewer_gltf_original_image_bytes"] = sum(
        (SOURCE / name).stat().st_size for name in original_images
    )
    report["storage"]["viewer_gltf_recipe_plus_retained_bytes"] = recipe_bytes + sum(
        (SOURCE / name).stat().st_size for name in retained_images
    )
    report["storage"]["viewer_gltf_package_ratio"] = (
        report["storage"]["viewer_gltf_original_image_bytes"]
        / report["storage"]["viewer_gltf_recipe_plus_retained_bytes"]
    )
    for resolution in [128, 256]:
        directory = OUT / f"downscale-{resolution}"
        report["storage"][f"downscale_{resolution}_color_normal_bytes"] = sum(
            (directory / name).stat().st_size
            for name in ["baseColor.png", "normal.png"]
        )
    (OUT / "comparison.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["prepare", "decode", "compare"])
    args = parser.parse_args()
    {"prepare": prepare, "decode": decode, "compare": compare}[args.action]()
