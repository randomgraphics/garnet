//! Offline experiment only: run the pinned, unmodified upstream tracing and GPU bake.
use mapsynth::trace::{Scan, Tracing, trace};
use mapsynth::trace_gpu::Press;
use std::{path::Path, time::Instant};

struct Diagnostics;

impl log::Log for Diagnostics {
    fn enabled(&self, metadata: &log::Metadata<'_>) -> bool {
        metadata.level() <= log::Level::Warn
    }
    fn log(&self, record: &log::Record<'_>) {
        if self.enabled(record.metadata()) {
            eprintln!("{} {}: {}", record.level(), record.target(), record.args());
        }
    }
    fn flush(&self) {}
}

static DIAGNOSTICS: Diagnostics = Diagnostics;

fn read(device: &wgpu::Device, queue: &wgpu::Queue, texture: &wgpu::Texture) -> Vec<u8> {
    let (block, _) = texture.format().block_dimensions();
    let row = texture.width() / block * texture.format().block_copy_size(None).unwrap();
    let pitch = row.next_multiple_of(256);
    let rows = texture.height() / block;
    let back = device.create_buffer(&wgpu::BufferDescriptor {
        label: Some("experiment readback"),
        size: u64::from(pitch * rows),
        usage: wgpu::BufferUsages::COPY_DST | wgpu::BufferUsages::MAP_READ,
        mapped_at_creation: false,
    });
    let mut encoder = device.create_command_encoder(&Default::default());
    encoder.copy_texture_to_buffer(
        texture.as_image_copy(),
        wgpu::TexelCopyBufferInfo {
            buffer: &back,
            layout: wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(pitch), rows_per_image: None },
        },
        texture.size(),
    );
    queue.submit([encoder.finish()]);
    back.slice(..).map_async(wgpu::MapMode::Read, |result| result.expect("readback"));
    device.poll(wgpu::PollType::wait_indefinitely()).expect("GPU completion");
    let mapped = back.slice(..).get_mapped_range().unwrap();
    mapped.chunks_exact(pitch as usize).flat_map(|r| r[..row as usize].iter().copied()).collect()
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    log::set_logger(&DIAGNOSTICS).expect("diagnostic logger");
    log::set_max_level(log::LevelFilter::Warn);
    let args: Vec<String> = std::env::args().collect();
    assert_eq!(args.len(), 5, "adapter SCANS STEM OUTPUT BAKE_SIZE");
    let output = Path::new(&args[3]);
    std::fs::create_dir_all(output)?;
    let size: u32 = args[4].parse()?;
    let scan = Scan::load(Path::new(&args[1]), &args[2], 1.0)?;
    let start = Instant::now();
    let (drawing, labels) = trace(&scan, 128);
    if args[2] == "control" {
        assert_eq!(drawing.stones.len(), 49, "in-domain control finds its 7x7 stones");
    }
    let trace_ms = start.elapsed().as_secs_f64() * 1000.0;
    let packed = drawing.pack();
    std::fs::write(output.join("material.trace"), &packed)?;
    let drawing = Tracing::unpack(&packed).expect("packed recipe reload");
    assert!(drawing.stones.len() < 255, "upstream GPU cell indices are bytes");
    let finite = drawing.stones.iter().all(|s| s.at.iter().chain(&s.rays).chain(&s.lean).all(|v| v.is_finite()));
    assert!(finite && drawing.bed_high.is_finite(), "nonfinite tracing");
    let labels = image::RgbImage::from_fn(1024, 1024, |x, y| {
        let label = labels[(y * 1024 + x) as usize];
        image::Rgb(if label == 0 { [0, 0, 0] } else { [(label * 73) as u8, (label * 151) as u8, (label * 199) as u8] })
    });
    labels.save(output.join("segmentation.png"))?;
    let mut descriptor = wgpu::InstanceDescriptor::new_without_display_handle();
    let backend = std::env::var("MAPSYNTH_BACKEND").unwrap_or_else(|_| "vulkan".into());
    descriptor.backends = match backend.as_str() {
        "vulkan" => wgpu::Backends::VULKAN,
        "dx12" => wgpu::Backends::DX12,
        _ => panic!("MAPSYNTH_BACKEND must be vulkan or dx12"),
    };
    descriptor.flags |= wgpu::InstanceFlags::VALIDATION;
    let instance = wgpu::Instance::new(descriptor);
    let adapter = pollster::block_on(instance.request_adapter(&wgpu::RequestAdapterOptions {
        power_preference: wgpu::PowerPreference::HighPerformance,
        ..Default::default()
    }))?;
    let info = adapter.get_info();
    let (device, queue) = pollster::block_on(adapter.request_device(&wgpu::DeviceDescriptor {
        required_features: wgpu::Features::TEXTURE_COMPRESSION_BC,
        required_limits: adapter.limits(),
        ..Default::default()
    }))?;
    let press = Press::new(&device);
    let recipe = press.load(&device, &queue, &drawing);
    let plain = press.plain(&device, &queue, &recipe, size);
    for (i, texture) in plain.iter().enumerate() {
        std::fs::write(output.join(format!("plain-{i}.raw")), read(&device, &queue, texture))?;
    }
    let start = Instant::now();
    let maps = press.bake(&device, &queue, &recipe, size);
    device.poll(wgpu::PollType::wait_indefinitely())?;
    let bake_ms = start.elapsed().as_secs_f64() * 1000.0;
    for (i, texture) in maps.textures.iter().enumerate() {
        std::fs::write(output.join(format!("bc-{i}.raw")), read(&device, &queue, texture))?;
    }
    let metrics = format!(
        "{{\"stones\":{},\"recipe_bytes\":{},\"gpu_recipe_bytes\":{},\"gpu_baked_bytes_with_mips\":{},\"trace_ms\":{},\"bake_ms\":{},\"size\":{},\"backend\":{:?},\"adapter\":{:?}}}\n",
        drawing.stones.len(), packed.len(), recipe.bytes, maps.bytes, trace_ms, bake_ms, size, backend, info.name
    );
    std::fs::write(output.join("metrics.json"), &metrics)?;
    println!("{metrics}");
    Ok(())
}
