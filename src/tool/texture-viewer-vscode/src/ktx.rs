//! KTX 1 stores mip levels sequentially. KTX 2 indexes each level independently.
use super::*;
use texture2ddecoder as etc;
use Format::*;

const ASTC: [Format; 14] = [
    ASTC_4X4_UNORM,
    ASTC_5X4_UNORM,
    ASTC_5X5_UNORM,
    ASTC_6X5_UNORM,
    ASTC_6X6_UNORM,
    ASTC_8X5_UNORM,
    ASTC_8X6_UNORM,
    ASTC_8X8_UNORM,
    ASTC_10X5_UNORM,
    ASTC_10X6_UNORM,
    ASTC_10X8_UNORM,
    ASTC_10X10_UNORM,
    ASTC_12X10_UNORM,
    ASTC_12X12_UNORM,
];

fn vk_from_gl(gl: u32) -> Result<u32> {
    Ok(match gl {
        0x8229 => 9,
        0x822b => 16,
        0x8051 => 23,
        0x8058 => 37,
        0x8c41 => 29,
        0x8c43 => 43,
        0x881a => 97,
        0x8814 => 109,
        0x83f0..=0x83f3 => 131 + 2 * (gl - 0x83f0),
        0x8c4c..=0x8c4f => 132 + 2 * (gl - 0x8c4c),
        0x8dbb..=0x8dbe => 139 + gl - 0x8dbb,
        0x8e8c => 145,
        0x8e8d => 146,
        0x8e8e => 144,
        0x8e8f => 143,
        0x9274..=0x9279 => 147 + gl - 0x9274,
        0x8d64 => 0,
        0x93b0..=0x93bd => 157 + 2 * (gl - 0x93b0),
        0x93d0..=0x93dd => 158 + 2 * (gl - 0x93d0),
        _ => return Err(format!("Unsupported KTX internal format {gl:#x}").into()),
    })
}
pub(super) fn format(v: u32) -> Result<Format> {
    Ok(match v {
        9 => R8_UNORM,
        16 => R8G8_UNORM,
        23 | 29 => R8G8B8_UNORM,
        37 | 43 => R8G8B8A8_UNORM,
        44 | 50 => B8G8R8A8_UNORM,
        70 => R16_UNORM,
        76 => R16_FLOAT,
        83 => R16G16_FLOAT,
        91 => R16G16B16A16_UNORM,
        97 => R16G16B16A16_FLOAT,
        100 => R32_FLOAT,
        103 => R32G32_FLOAT,
        106 => R32G32B32_FLOAT,
        109 => R32G32B32A32_FLOAT,
        131..=134 => BC1_UNORM,
        135 | 136 => BC2_UNORM,
        137 | 138 => BC3_UNORM,
        139 => BC4_UNORM,
        140 => BC4_SNORM,
        141 => BC5_UNORM,
        142 => BC5_SNORM,
        143 => BC6H_UF16,
        144 => BC6H_SF16,
        145 | 146 => BC7_UNORM,
        157..=184 => ASTC[((v - 157) / 2) as usize],
        _ => return Err(format!("Unsupported KTX pixel format {v}").into()),
    })
}

pub fn read(
    data: &[u8],
    out: &mut Vec<u8>,
    kind: u32,
    mip: u8,
    layer: usize,
    face: usize,
    slice: u32,
) -> Result<Value> {
    let u = |i: usize| -> Result<u32> {
        Ok(u32::from_le_bytes(
            data.get(i..i + 4)
                .ok_or("Truncated texture header")?
                .try_into()?,
        ))
    };
    if kind == 4 {
        if u(0)? != 0x5ca1ab13 || data.len() < 16 || data[6] != 1 || u(12)? >> 8 != 1 {
            return Err("Expected 2D ASTC".into());
        }
        let blocks = [
            (4, 4),
            (5, 4),
            (5, 5),
            (6, 5),
            (6, 6),
            (8, 5),
            (8, 6),
            (8, 8),
            (10, 5),
            (10, 6),
            (10, 8),
            (10, 10),
            (12, 10),
            (12, 12),
        ];
        let idx = blocks
            .iter()
            .position(|b| *b == (data[4], data[5]))
            .ok_or("Unsupported ASTC footprint")?;
        let size = Size::new(u(7)? & 0xffffff, u(10)? & 0xffffff);
        let mut meta = decode(&data[16..], out, size, ASTC[idx])?;
        meta["shape"] = json!([size.width, size.height, 1, 1, 1, 1]);
        return Ok(meta);
    }
    let old = kind == 2;
    let magic = if old {
        b"\xabKTX 11\xbb\r\n\x1a\n"
    } else {
        b"\xabKTX 20\xbb\r\n\x1a\n"
    };
    if !data.starts_with(magic) {
        return Err("Invalid KTX signature".into());
    }
    let (vk, start) = if old {
        if u(12)? != 0x04030201 {
            return Err("Big-endian KTX is unsupported".into());
        }
        if !matches!(u(24)?, 0 | 0x1903 | 0x8227 | 0x1907 | 0x1908) {
            return Err("Unsupported KTX channel order".into());
        }
        (vk_from_gl(u(28)?)?, 36)
    } else {
        if u(44)? != 0 || u(12)? == 0 {
            return Err("Supercompressed or Basis KTX2 requires transcoding first".into());
        }
        (u(12)?, 20)
    };
    let w = u(start)?;
    let h = u(start + 4)?.max(1);
    let depth = u(start + 8)?.max(1);
    let layers = u(start + 12)?.max(1);
    let faces = u(start + 16)?;
    let levels = u(start + 20)?.max(1);
    if !matches!(faces, 1 | 6)
        || levels > 32
        || mip as u32 >= levels
        || layer >= layers as usize
        || face >= faces as usize
        || slice >= (depth >> mip).max(1)
        || w == 0
    {
        return Err("Invalid KTX dimensions or selection".into());
    }
    let size = Size::new(w, h).get_mipmap(mip);
    check(size)?;
    let index =
        (layer as u64 * faces as u64 + face as u64) * (depth >> mip).max(1) as u64 + slice as u64;
    let (base, len) = if old {
        let mut pos = 64 + u(60)? as u64;
        for _ in 0..mip {
            let bytes = u(usize::try_from(pos)?)? as u64;
            pos += 4 + bytes.next_multiple_of(4) * if layers == 1 { faces as u64 } else { 1 };
        }
        let bytes = u(usize::try_from(pos)?)? as u64;
        (pos + 4, bytes * if layers == 1 { faces as u64 } else { 1 })
    } else {
        let i = 80 + 24 * mip as usize;
        if u(i + 4)? != 0 || u(i + 12)? != 0 {
            return Err("Level larger than 4 GiB".into());
        }
        (u(i)? as u64, u(i + 8)? as u64)
    };
    let level = data
        .get(usize::try_from(base)?..usize::try_from(base + len)?)
        .ok_or("Truncated KTX level")?;
    let etc = matches!(vk, 0 | 147..=152);
    let f = if etc {
        if vk >= 151 {
            BC3_UNORM
        } else {
            BC1_UNORM
        }
    } else {
        format(vk)?
    };
    let bytes = PixelInfo::from(f)
        .surface_bytes(size)
        .ok_or("Invalid KTX size")?;
    let row = bytes / size.height as u64;
    let padded = old && vk < 131 && !etc && row % 4 != 0;
    let stride = if padded {
        row.next_multiple_of(4) * size.height as u64
    } else {
        bytes
    };
    if index >= level.len() as u64 / stride {
        return Err("Missing KTX surface".into());
    }
    let raw = &level[(stride * index) as usize..][..stride as usize];
    let unpacked: Vec<u8>;
    let raw = if padded {
        unpacked = raw
            .chunks_exact(row.next_multiple_of(4) as usize)
            .flat_map(|r| r[..row as usize].iter().copied())
            .collect();
        &unpacked[..]
    } else {
        raw
    };
    let mut meta = if etc {
        let mut buf = vec![0; size.pixels() as usize];
        let decoder = match vk {
            0 => etc::decode_etc1,
            147 | 148 => etc::decode_etc2_rgb,
            149 | 150 => etc::decode_etc2_rgba1,
            _ => etc::decode_etc2_rgba8,
        };
        decoder(raw, size.width as usize, size.height as usize, &mut buf)?;
        out.clear();
        out.extend(buf.iter().flat_map(|p| {
            let [b, g, r, a] = p.to_le_bytes();
            [r, g, b, a]
        }));
        json!({"format":if vk==0{"ETC1"}else{"ETC2"},"float":false})
    } else {
        decode(raw, out, size, f)?
    };
    meta["shape"] = json!([w, h, depth, levels, layers, faces]);
    meta["srgb"] = json!(
        matches!(
            vk,
            29 | 43 | 50 | 132 | 134 | 136 | 138 | 146 | 148 | 150 | 152
        ) || (vk >= 157 && vk % 2 == 0)
    );
    Ok(meta)
}
