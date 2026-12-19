# Garnet texture format coverage

Generated from Windows SDK 10.0.28000.0, Vulkan SDK 1.4.357.0, Khronos gl.xml internal-format groups and objc2-metal 0.3.2. DXGI covers D3D10 through D3D12. API aliases count separately.

These are selectable raw views. Headers, row pitch, tiling, palettes and container compression can limit automatic opening. Raw input must be tightly packed, linear and little-endian. A mapped name has a bounded decode test. It does not imply conformance testing on every GPU.

| API | Mapped names | Listed names |
| --- | ---: | ---: |
| DXGI | 118 | 121 |
| D3D9 | 58 | 64 |
| Vulkan | 293 | 297 |
| GL | 407 | 417 |
| Metal | 138 | 138 |

## DXGI

| Name | ID | Storage or limitation |
| --- | ---: | --- |
| R32G32B32A32_TYPELESS | 1 | 128 bits · integer view |
| R32G32B32A32_FLOAT | 2 | 128 bits |
| R32G32B32A32_UINT | 3 | 128 bits |
| R32G32B32A32_SINT | 4 | 128 bits |
| R32G32B32_TYPELESS | 5 | 96 bits · integer view |
| R32G32B32_FLOAT | 6 | 96 bits |
| R32G32B32_UINT | 7 | 96 bits |
| R32G32B32_SINT | 8 | 96 bits |
| R16G16B16A16_TYPELESS | 9 | 64 bits · integer view |
| R16G16B16A16_FLOAT | 10 | 64 bits |
| R16G16B16A16_UNORM | 11 | 64 bits |
| R16G16B16A16_UINT | 12 | 64 bits |
| R16G16B16A16_SNORM | 13 | 64 bits |
| R16G16B16A16_SINT | 14 | 64 bits |
| R32G32_TYPELESS | 15 | 64 bits · integer view |
| R32G32_FLOAT | 16 | 64 bits |
| R32G32_UINT | 17 | 64 bits |
| R32G32_SINT | 18 | 64 bits |
| R32G8X24_TYPELESS | 19 | 64 bits · integer view |
| D32_FLOAT_S8X24_UINT | 20 | 64 bits |
| R32_FLOAT_X8X24_TYPELESS | 21 | 64 bits |
| X32_TYPELESS_G8X24_UINT | 22 | 64 bits |
| R10G10B10A2_TYPELESS | 23 | 32 bits · integer view |
| R10G10B10A2_UNORM | 24 | 32 bits |
| R10G10B10A2_UINT | 25 | 32 bits |
| R11G11B10_FLOAT | 26 | 32 bits |
| R8G8B8A8_TYPELESS | 27 | 32 bits · integer view |
| R8G8B8A8_UNORM | 28 | 32 bits |
| R8G8B8A8_UNORM_SRGB | 29 | 32 bits |
| R8G8B8A8_UINT | 30 | 32 bits |
| R8G8B8A8_SNORM | 31 | 32 bits |
| R8G8B8A8_SINT | 32 | 32 bits |
| R16G16_TYPELESS | 33 | 32 bits · integer view |
| R16G16_FLOAT | 34 | 32 bits |
| R16G16_UNORM | 35 | 32 bits |
| R16G16_UINT | 36 | 32 bits |
| R16G16_SNORM | 37 | 32 bits |
| R16G16_SINT | 38 | 32 bits |
| R32_TYPELESS | 39 | 32 bits · integer view |
| D32_FLOAT | 40 | 32 bits |
| R32_FLOAT | 41 | 32 bits |
| R32_UINT | 42 | 32 bits |
| R32_SINT | 43 | 32 bits |
| R24G8_TYPELESS | 44 | 32 bits · integer view |
| D24_UNORM_S8_UINT | 45 | 32 bits |
| R24_UNORM_X8_TYPELESS | 46 | 32 bits |
| X24_TYPELESS_G8_UINT | 47 | 32 bits |
| R8G8_TYPELESS | 48 | 16 bits · integer view |
| R8G8_UNORM | 49 | 16 bits |
| R8G8_UINT | 50 | 16 bits |
| R8G8_SNORM | 51 | 16 bits |
| R8G8_SINT | 52 | 16 bits |
| R16_TYPELESS | 53 | 16 bits · integer view |
| R16_FLOAT | 54 | 16 bits |
| D16_UNORM | 55 | 16 bits |
| R16_UNORM | 56 | 16 bits |
| R16_UINT | 57 | 16 bits |
| R16_SNORM | 58 | 16 bits |
| R16_SINT | 59 | 16 bits |
| R8_TYPELESS | 60 | 8 bits · integer view |
| R8_UNORM | 61 | 8 bits |
| R8_UINT | 62 | 8 bits |
| R8_SNORM | 63 | 8 bits |
| R8_SINT | 64 | 8 bits |
| A8_UNORM | 65 | 8 bits |
| R1_UNORM | 66 | 1 bits |
| R9G9B9E5_SHAREDEXP | 67 | 32 bits |
| R8G8_B8G8_UNORM | 68 | 4 bytes per 2×1 block |
| G8R8_G8B8_UNORM | 69 | 4 bytes per 2×1 block |
| BC1_TYPELESS | 70 | 8 bytes per block · unsigned words by default |
| BC1_UNORM | 71 | 8 bytes per 4×4 block |
| BC1_UNORM_SRGB | 72 | 8 bytes per 4×4 block |
| BC2_TYPELESS | 73 | 16 bytes per block · unsigned words by default |
| BC2_UNORM | 74 | 16 bytes per 4×4 block |
| BC2_UNORM_SRGB | 75 | 16 bytes per 4×4 block |
| BC3_TYPELESS | 76 | 16 bytes per block · unsigned words by default |
| BC3_UNORM | 77 | 16 bytes per 4×4 block |
| BC3_UNORM_SRGB | 78 | 16 bytes per 4×4 block |
| BC4_TYPELESS | 79 | 8 bytes per block · unsigned words by default |
| BC4_UNORM | 80 | 8 bytes per 4×4 block |
| BC4_SNORM | 81 | 8 bytes per 4×4 block |
| BC5_TYPELESS | 82 | 16 bytes per block · unsigned words by default |
| BC5_UNORM | 83 | 16 bytes per 4×4 block |
| BC5_SNORM | 84 | 16 bytes per 4×4 block |
| B5G6R5_UNORM | 85 | 16 bits |
| B5G5R5A1_UNORM | 86 | 16 bits |
| B8G8R8A8_UNORM | 87 | 32 bits |
| B8G8R8X8_UNORM | 88 | 32 bits |
| R10G10B10_XR_BIAS_A2_UNORM | 89 | 32 bits |
| B8G8R8A8_TYPELESS | 90 | 32 bits · integer view |
| B8G8R8A8_UNORM_SRGB | 91 | 32 bits |
| B8G8R8X8_TYPELESS | 92 | 32 bits · integer view |
| B8G8R8X8_UNORM_SRGB | 93 | 32 bits |
| BC6H_TYPELESS | 94 | 16 bytes per block · unsigned words by default |
| BC6H_UF16 | 95 | 16 bytes per 4×4 block |
| BC6H_SF16 | 96 | 16 bytes per 4×4 block |
| BC7_TYPELESS | 97 | 16 bytes per block · unsigned words by default |
| BC7_UNORM | 98 | 16 bytes per 4×4 block |
| BC7_UNORM_SRGB | 99 | 16 bytes per 4×4 block |
| AYUV | 100 | 8-bit AYUV · BT.601 full-range preview |
| Y410 | 101 | 10-bit Y410 · BT.601 full-range preview |
| Y416 | 102 | 16-bit Y416 · BT.601 full-range preview |
| NV12 | 103 | 8-bit 2-420 · BT.601 full-range preview |
| P010 | 104 | 10-bit 2-420 · BT.601 full-range preview |
| P016 | 105 | 16-bit 2-420 · BT.601 full-range preview |
| 420_OPAQUE | 106 | Device-specific opaque resource |
| YUY2 | 107 | 8-bit YUY2 · BT.601 full-range preview |
| Y210 | 108 | 10-bit YUY2 · BT.601 full-range preview |
| Y216 | 109 | 16-bit YUY2 · BT.601 full-range preview |
| NV11 | 110 | 8-bit 2-411 · BT.601 full-range preview |
| AI44 | 111 | Index and alpha only · no palette lookup |
| IA44 | 112 | Index and alpha only · no palette lookup |
| P8 | 113 | Index and alpha only · no palette lookup |
| A8P8 | 114 | Index and alpha only · no palette lookup |
| B4G4R4A4_UNORM | 115 | 16 bits |
| P208 | 130 | 8-bit 2-422 · BT.601 full-range preview |
| V208 | 131 | 8-bit 3-440 · BT.601 full-range preview |
| V408 | 132 | 8-bit 3-444 · BT.601 full-range preview |
| SAMPLER_FEEDBACK_MIN_MIP_OPAQUE | 189 | Device-specific opaque resource |
| SAMPLER_FEEDBACK_MIP_REGION_USED_OPAQUE | 190 | Device-specific opaque resource |
| A4B4G4R4_UNORM | 191 | 16 bits |

## D3D9

| Name | ID | Storage or limitation |
| --- | ---: | --- |
| R8G8B8 | 20 | 24 bits |
| A8R8G8B8 | 21 | 32 bits |
| X8R8G8B8 | 22 | 32 bits |
| R5G6B5 | 23 | 16 bits |
| X1R5G5B5 | 24 | 16 bits |
| A1R5G5B5 | 25 | 16 bits |
| A4R4G4B4 | 26 | 16 bits |
| R3G3B2 | 27 | 8 bits |
| A8 | 28 | 8 bits |
| A8R3G3B2 | 29 | 16 bits |
| X4R4G4B4 | 30 | 16 bits |
| A2B10G10R10 | 31 | 32 bits |
| A8B8G8R8 | 32 | 32 bits |
| X8B8G8R8 | 33 | 32 bits |
| G16R16 | 34 | 32 bits |
| A2R10G10B10 | 35 | 32 bits |
| A16B16G16R16 | 36 | 64 bits |
| A8P8 | 40 | Index and alpha only · no palette lookup |
| P8 | 41 | Index and alpha only · no palette lookup |
| L8 | 50 | 8 bits |
| A8L8 | 51 | 16 bits |
| A4L4 | 52 | 8 bits |
| V8U8 | 60 | 16 bits |
| L6V5U5 | 61 | 16 bits |
| X8L8V8U8 | 62 | 32 bits |
| Q8W8V8U8 | 63 | 32 bits |
| V16U16 | 64 | 32 bits |
| A2W10V10U10 | 67 | 32 bits |
| UYVY | 1498831189 | 8-bit UYVY · BT.601 full-range preview |
| R8G8_B8G8 | 1195525970 | 4 bytes per 2×1 block |
| YUY2 | 844715353 | 8-bit YUY2 · BT.601 full-range preview |
| G8R8_G8B8 | 1111970375 | 4 bytes per 2×1 block |
| DXT1 | 827611204 | 8 bytes per 4×4 block |
| DXT2 | 844388420 | 16 bytes per 4×4 block |
| DXT3 | 861165636 | 16 bytes per 4×4 block |
| DXT4 | 877942852 | 16 bytes per 4×4 block |
| DXT5 | 894720068 | 16 bytes per 4×4 block |
| D16_LOCKABLE | 70 | 16 bits |
| D32 | 71 | 32 bits |
| D15S1 | 73 | 16 bits |
| D24S8 | 75 | 32 bits |
| D24X8 | 77 | 32 bits |
| D24X4S4 | 79 | 32 bits |
| D16 | 80 | 16 bits |
| D32F_LOCKABLE | 82 | 32 bits |
| D24FS8 | 83 | Unsupported |
| D32_LOCKABLE | 84 | 32 bits |
| S8_LOCKABLE | 85 | 8 bits |
| L16 | 81 | 16 bits |
| VERTEXDATA | 100 | Non-image buffer |
| INDEX16 | 101 | Non-image buffer |
| INDEX32 | 102 | Non-image buffer |
| Q16W16V16U16 | 110 | 64 bits |
| MULTI2_ARGB8 | 827606349 | Unsupported |
| R16F | 111 | 16 bits |
| G16R16F | 112 | 32 bits |
| A16B16G16R16F | 113 | 64 bits |
| R32F | 114 | 32 bits |
| G32R32F | 115 | 64 bits |
| A32B32G32R32F | 116 | 128 bits |
| CxV8U8 | 117 | 16 bits |
| A1 | 118 | 1 bits |
| A2B10G10R10_XR_BIAS | 119 | 32 bits |
| BINARYBUFFER | 199 | Non-image buffer |

## Vulkan

| Name | ID | Storage or limitation |
| --- | ---: | --- |
| R4G4_UNORM_PACK8 | 1 | 8 bits |
| R4G4B4A4_UNORM_PACK16 | 2 | 16 bits |
| B4G4R4A4_UNORM_PACK16 | 3 | 16 bits |
| R5G6B5_UNORM_PACK16 | 4 | 16 bits |
| B5G6R5_UNORM_PACK16 | 5 | 16 bits |
| R5G5B5A1_UNORM_PACK16 | 6 | 16 bits |
| B5G5R5A1_UNORM_PACK16 | 7 | 16 bits |
| A1R5G5B5_UNORM_PACK16 | 8 | 16 bits |
| A1B5G5R5_UNORM_PACK16 | 1000470000 | 16 bits |
| A8_UNORM | 1000470001 | 8 bits |
| R8_UNORM | 9 | 8 bits |
| R8_SNORM | 10 | 8 bits |
| R8_USCALED | 11 | 8 bits |
| R8_SSCALED | 12 | 8 bits |
| R8_UINT | 13 | 8 bits |
| R8_SINT | 14 | 8 bits |
| R8_SRGB | 15 | 8 bits |
| R8G8_UNORM | 16 | 16 bits |
| R8G8_SNORM | 17 | 16 bits |
| R8G8_USCALED | 18 | 16 bits |
| R8G8_SSCALED | 19 | 16 bits |
| R8G8_UINT | 20 | 16 bits |
| R8G8_SINT | 21 | 16 bits |
| R8G8_SRGB | 22 | 16 bits |
| R8G8B8_UNORM | 23 | 24 bits |
| R8G8B8_SNORM | 24 | 24 bits |
| R8G8B8_USCALED | 25 | 24 bits |
| R8G8B8_SSCALED | 26 | 24 bits |
| R8G8B8_UINT | 27 | 24 bits |
| R8G8B8_SINT | 28 | 24 bits |
| R8G8B8_SRGB | 29 | 24 bits |
| B8G8R8_UNORM | 30 | 24 bits |
| B8G8R8_SNORM | 31 | 24 bits |
| B8G8R8_USCALED | 32 | 24 bits |
| B8G8R8_SSCALED | 33 | 24 bits |
| B8G8R8_UINT | 34 | 24 bits |
| B8G8R8_SINT | 35 | 24 bits |
| B8G8R8_SRGB | 36 | 24 bits |
| R8G8B8A8_UNORM | 37 | 32 bits |
| R8G8B8A8_SNORM | 38 | 32 bits |
| R8G8B8A8_USCALED | 39 | 32 bits |
| R8G8B8A8_SSCALED | 40 | 32 bits |
| R8G8B8A8_UINT | 41 | 32 bits |
| R8G8B8A8_SINT | 42 | 32 bits |
| R8G8B8A8_SRGB | 43 | 32 bits |
| B8G8R8A8_UNORM | 44 | 32 bits |
| B8G8R8A8_SNORM | 45 | 32 bits |
| B8G8R8A8_USCALED | 46 | 32 bits |
| B8G8R8A8_SSCALED | 47 | 32 bits |
| B8G8R8A8_UINT | 48 | 32 bits |
| B8G8R8A8_SINT | 49 | 32 bits |
| B8G8R8A8_SRGB | 50 | 32 bits |
| A8B8G8R8_UNORM_PACK32 | 51 | 32 bits |
| A8B8G8R8_SNORM_PACK32 | 52 | 32 bits |
| A8B8G8R8_USCALED_PACK32 | 53 | 32 bits |
| A8B8G8R8_SSCALED_PACK32 | 54 | 32 bits |
| A8B8G8R8_UINT_PACK32 | 55 | 32 bits |
| A8B8G8R8_SINT_PACK32 | 56 | 32 bits |
| A8B8G8R8_SRGB_PACK32 | 57 | 32 bits |
| A2R10G10B10_UNORM_PACK32 | 58 | 32 bits |
| A2R10G10B10_SNORM_PACK32 | 59 | 32 bits |
| A2R10G10B10_USCALED_PACK32 | 60 | 32 bits |
| A2R10G10B10_SSCALED_PACK32 | 61 | 32 bits |
| A2R10G10B10_UINT_PACK32 | 62 | 32 bits |
| A2R10G10B10_SINT_PACK32 | 63 | 32 bits |
| A2B10G10R10_UNORM_PACK32 | 64 | 32 bits |
| A2B10G10R10_SNORM_PACK32 | 65 | 32 bits |
| A2B10G10R10_USCALED_PACK32 | 66 | 32 bits |
| A2B10G10R10_SSCALED_PACK32 | 67 | 32 bits |
| A2B10G10R10_UINT_PACK32 | 68 | 32 bits |
| A2B10G10R10_SINT_PACK32 | 69 | 32 bits |
| R16_UNORM | 70 | 16 bits |
| R16_SNORM | 71 | 16 bits |
| R16_USCALED | 72 | 16 bits |
| R16_SSCALED | 73 | 16 bits |
| R16_UINT | 74 | 16 bits |
| R16_SINT | 75 | 16 bits |
| R16_SFLOAT | 76 | 16 bits |
| R16G16_UNORM | 77 | 32 bits |
| R16G16_SNORM | 78 | 32 bits |
| R16G16_USCALED | 79 | 32 bits |
| R16G16_SSCALED | 80 | 32 bits |
| R16G16_UINT | 81 | 32 bits |
| R16G16_SINT | 82 | 32 bits |
| R16G16_SFLOAT | 83 | 32 bits |
| R16G16B16_UNORM | 84 | 48 bits |
| R16G16B16_SNORM | 85 | 48 bits |
| R16G16B16_USCALED | 86 | 48 bits |
| R16G16B16_SSCALED | 87 | 48 bits |
| R16G16B16_UINT | 88 | 48 bits |
| R16G16B16_SINT | 89 | 48 bits |
| R16G16B16_SFLOAT | 90 | 48 bits |
| R16G16B16A16_UNORM | 91 | 64 bits |
| R16G16B16A16_SNORM | 92 | 64 bits |
| R16G16B16A16_USCALED | 93 | 64 bits |
| R16G16B16A16_SSCALED | 94 | 64 bits |
| R16G16B16A16_UINT | 95 | 64 bits |
| R16G16B16A16_SINT | 96 | 64 bits |
| R16G16B16A16_SFLOAT | 97 | 64 bits |
| R32_UINT | 98 | 32 bits |
| R32_SINT | 99 | 32 bits |
| R32_SFLOAT | 100 | 32 bits |
| R32G32_UINT | 101 | 64 bits |
| R32G32_SINT | 102 | 64 bits |
| R32G32_SFLOAT | 103 | 64 bits |
| R32G32B32_UINT | 104 | 96 bits |
| R32G32B32_SINT | 105 | 96 bits |
| R32G32B32_SFLOAT | 106 | 96 bits |
| R32G32B32A32_UINT | 107 | 128 bits |
| R32G32B32A32_SINT | 108 | 128 bits |
| R32G32B32A32_SFLOAT | 109 | 128 bits |
| R64_UINT | 110 | 64 bits |
| R64_SINT | 111 | 64 bits |
| R64_SFLOAT | 112 | 64 bits |
| R64G64_UINT | 113 | 128 bits |
| R64G64_SINT | 114 | 128 bits |
| R64G64_SFLOAT | 115 | 128 bits |
| R64G64B64_UINT | 116 | 192 bits |
| R64G64B64_SINT | 117 | 192 bits |
| R64G64B64_SFLOAT | 118 | 192 bits |
| R64G64B64A64_UINT | 119 | 256 bits |
| R64G64B64A64_SINT | 120 | 256 bits |
| R64G64B64A64_SFLOAT | 121 | 256 bits |
| B10G11R11_UFLOAT_PACK32 | 122 | 32 bits |
| E5B9G9R9_UFLOAT_PACK32 | 123 | 32 bits |
| D16_UNORM | 124 | 16 bits |
| X8_D24_UNORM_PACK32 | 125 | 32 bits |
| D32_SFLOAT | 126 | 32 bits |
| S8_UINT | 127 | 8 bits |
| D16_UNORM_S8_UINT | 128 | 24 bits |
| D24_UNORM_S8_UINT | 129 | 32 bits |
| D32_SFLOAT_S8_UINT | 130 | 64 bits |
| BC1_RGB_UNORM_BLOCK | 131 | 8 bytes per 4×4 block |
| BC1_RGB_SRGB_BLOCK | 132 | 8 bytes per 4×4 block |
| BC1_RGBA_UNORM_BLOCK | 133 | 8 bytes per 4×4 block |
| BC1_RGBA_SRGB_BLOCK | 134 | 8 bytes per 4×4 block |
| BC2_UNORM_BLOCK | 135 | 16 bytes per 4×4 block |
| BC2_SRGB_BLOCK | 136 | 16 bytes per 4×4 block |
| BC3_UNORM_BLOCK | 137 | 16 bytes per 4×4 block |
| BC3_SRGB_BLOCK | 138 | 16 bytes per 4×4 block |
| BC4_UNORM_BLOCK | 139 | 8 bytes per 4×4 block |
| BC4_SNORM_BLOCK | 140 | 8 bytes per 4×4 block |
| BC5_UNORM_BLOCK | 141 | 16 bytes per 4×4 block |
| BC5_SNORM_BLOCK | 142 | 16 bytes per 4×4 block |
| BC6H_UFLOAT_BLOCK | 143 | 16 bytes per 4×4 block |
| BC6H_SFLOAT_BLOCK | 144 | 16 bytes per 4×4 block |
| BC7_UNORM_BLOCK | 145 | 16 bytes per 4×4 block |
| BC7_SRGB_BLOCK | 146 | 16 bytes per 4×4 block |
| ETC2_R8G8B8_UNORM_BLOCK | 147 | 8 bytes per 4×4 block |
| ETC2_R8G8B8_SRGB_BLOCK | 148 | 8 bytes per 4×4 block |
| ETC2_R8G8B8A1_UNORM_BLOCK | 149 | 8 bytes per 4×4 block |
| ETC2_R8G8B8A1_SRGB_BLOCK | 150 | 8 bytes per 4×4 block |
| ETC2_R8G8B8A8_UNORM_BLOCK | 151 | 16 bytes per 4×4 block |
| ETC2_R8G8B8A8_SRGB_BLOCK | 152 | 16 bytes per 4×4 block |
| EAC_R11_UNORM_BLOCK | 153 | 8 bytes per 4×4 block |
| EAC_R11_SNORM_BLOCK | 154 | 8 bytes per 4×4 block |
| EAC_R11G11_UNORM_BLOCK | 155 | 16 bytes per 4×4 block |
| EAC_R11G11_SNORM_BLOCK | 156 | 16 bytes per 4×4 block |
| ASTC_4x4_UNORM_BLOCK | 157 | 16 bytes per 4×4 block |
| ASTC_4x4_SRGB_BLOCK | 158 | 16 bytes per 4×4 block |
| ASTC_5x4_UNORM_BLOCK | 159 | 16 bytes per 5×4 block |
| ASTC_5x4_SRGB_BLOCK | 160 | 16 bytes per 5×4 block |
| ASTC_5x5_UNORM_BLOCK | 161 | 16 bytes per 5×5 block |
| ASTC_5x5_SRGB_BLOCK | 162 | 16 bytes per 5×5 block |
| ASTC_6x5_UNORM_BLOCK | 163 | 16 bytes per 6×5 block |
| ASTC_6x5_SRGB_BLOCK | 164 | 16 bytes per 6×5 block |
| ASTC_6x6_UNORM_BLOCK | 165 | 16 bytes per 6×6 block |
| ASTC_6x6_SRGB_BLOCK | 166 | 16 bytes per 6×6 block |
| ASTC_8x5_UNORM_BLOCK | 167 | 16 bytes per 8×5 block |
| ASTC_8x5_SRGB_BLOCK | 168 | 16 bytes per 8×5 block |
| ASTC_8x6_UNORM_BLOCK | 169 | 16 bytes per 8×6 block |
| ASTC_8x6_SRGB_BLOCK | 170 | 16 bytes per 8×6 block |
| ASTC_8x8_UNORM_BLOCK | 171 | 16 bytes per 8×8 block |
| ASTC_8x8_SRGB_BLOCK | 172 | 16 bytes per 8×8 block |
| ASTC_10x5_UNORM_BLOCK | 173 | 16 bytes per 10×5 block |
| ASTC_10x5_SRGB_BLOCK | 174 | 16 bytes per 10×5 block |
| ASTC_10x6_UNORM_BLOCK | 175 | 16 bytes per 10×6 block |
| ASTC_10x6_SRGB_BLOCK | 176 | 16 bytes per 10×6 block |
| ASTC_10x8_UNORM_BLOCK | 177 | 16 bytes per 10×8 block |
| ASTC_10x8_SRGB_BLOCK | 178 | 16 bytes per 10×8 block |
| ASTC_10x10_UNORM_BLOCK | 179 | 16 bytes per 10×10 block |
| ASTC_10x10_SRGB_BLOCK | 180 | 16 bytes per 10×10 block |
| ASTC_12x10_UNORM_BLOCK | 181 | 16 bytes per 12×10 block |
| ASTC_12x10_SRGB_BLOCK | 182 | 16 bytes per 12×10 block |
| ASTC_12x12_UNORM_BLOCK | 183 | 16 bytes per 12×12 block |
| ASTC_12x12_SRGB_BLOCK | 184 | 16 bytes per 12×12 block |
| G8B8G8R8_422_UNORM | 1000156000 | 8-bit YUY2 · BT.601 full-range preview |
| B8G8R8G8_422_UNORM | 1000156001 | 8-bit UYVY · BT.601 full-range preview |
| G8_B8_R8_3PLANE_420_UNORM | 1000156002 | 8-bit 3-420 · BT.601 full-range preview |
| G8_B8R8_2PLANE_420_UNORM | 1000156003 | 8-bit 2-420 · BT.601 full-range preview |
| G8_B8_R8_3PLANE_422_UNORM | 1000156004 | 8-bit 3-422 · BT.601 full-range preview |
| G8_B8R8_2PLANE_422_UNORM | 1000156005 | 8-bit 2-422 · BT.601 full-range preview |
| G8_B8_R8_3PLANE_444_UNORM | 1000156006 | 8-bit 3-444 · BT.601 full-range preview |
| R10X6_UNORM_PACK16 | 1000156007 | 16 bits |
| R10X6G10X6_UNORM_2PACK16 | 1000156008 | 32 bits |
| R10X6G10X6B10X6A10X6_UNORM_4PACK16 | 1000156009 | 64 bits |
| G10X6B10X6G10X6R10X6_422_UNORM_4PACK16 | 1000156010 | 10-bit YUY2 · BT.601 full-range preview |
| B10X6G10X6R10X6G10X6_422_UNORM_4PACK16 | 1000156011 | 10-bit UYVY · BT.601 full-range preview |
| G10X6_B10X6_R10X6_3PLANE_420_UNORM_3PACK16 | 1000156012 | 10-bit 3-420 · BT.601 full-range preview |
| G10X6_B10X6R10X6_2PLANE_420_UNORM_3PACK16 | 1000156013 | 10-bit 2-420 · BT.601 full-range preview |
| G10X6_B10X6_R10X6_3PLANE_422_UNORM_3PACK16 | 1000156014 | 10-bit 3-422 · BT.601 full-range preview |
| G10X6_B10X6R10X6_2PLANE_422_UNORM_3PACK16 | 1000156015 | 10-bit 2-422 · BT.601 full-range preview |
| G10X6_B10X6_R10X6_3PLANE_444_UNORM_3PACK16 | 1000156016 | 10-bit 3-444 · BT.601 full-range preview |
| R12X4_UNORM_PACK16 | 1000156017 | 16 bits |
| R12X4G12X4_UNORM_2PACK16 | 1000156018 | 32 bits |
| R12X4G12X4B12X4A12X4_UNORM_4PACK16 | 1000156019 | 64 bits |
| G12X4B12X4G12X4R12X4_422_UNORM_4PACK16 | 1000156020 | 12-bit YUY2 · BT.601 full-range preview |
| B12X4G12X4R12X4G12X4_422_UNORM_4PACK16 | 1000156021 | 12-bit UYVY · BT.601 full-range preview |
| G12X4_B12X4_R12X4_3PLANE_420_UNORM_3PACK16 | 1000156022 | 12-bit 3-420 · BT.601 full-range preview |
| G12X4_B12X4R12X4_2PLANE_420_UNORM_3PACK16 | 1000156023 | 12-bit 2-420 · BT.601 full-range preview |
| G12X4_B12X4_R12X4_3PLANE_422_UNORM_3PACK16 | 1000156024 | 12-bit 3-422 · BT.601 full-range preview |
| G12X4_B12X4R12X4_2PLANE_422_UNORM_3PACK16 | 1000156025 | 12-bit 2-422 · BT.601 full-range preview |
| G12X4_B12X4_R12X4_3PLANE_444_UNORM_3PACK16 | 1000156026 | 12-bit 3-444 · BT.601 full-range preview |
| G16B16G16R16_422_UNORM | 1000156027 | 16-bit YUY2 · BT.601 full-range preview |
| B16G16R16G16_422_UNORM | 1000156028 | 16-bit UYVY · BT.601 full-range preview |
| G16_B16_R16_3PLANE_420_UNORM | 1000156029 | 16-bit 3-420 · BT.601 full-range preview |
| G16_B16R16_2PLANE_420_UNORM | 1000156030 | 16-bit 2-420 · BT.601 full-range preview |
| G16_B16_R16_3PLANE_422_UNORM | 1000156031 | 16-bit 3-422 · BT.601 full-range preview |
| G16_B16R16_2PLANE_422_UNORM | 1000156032 | 16-bit 2-422 · BT.601 full-range preview |
| G16_B16_R16_3PLANE_444_UNORM | 1000156033 | 16-bit 3-444 · BT.601 full-range preview |
| PVRTC1_2BPP_UNORM_BLOCK_IMG | 1000054000 | 8 bytes per 8×4 block |
| PVRTC1_4BPP_UNORM_BLOCK_IMG | 1000054001 | 8 bytes per 4×4 block |
| PVRTC2_2BPP_UNORM_BLOCK_IMG | 1000054002 | Unsupported |
| PVRTC2_4BPP_UNORM_BLOCK_IMG | 1000054003 | Unsupported |
| PVRTC1_2BPP_SRGB_BLOCK_IMG | 1000054004 | 8 bytes per 8×4 block |
| PVRTC1_4BPP_SRGB_BLOCK_IMG | 1000054005 | 8 bytes per 4×4 block |
| PVRTC2_2BPP_SRGB_BLOCK_IMG | 1000054006 | Unsupported |
| PVRTC2_4BPP_SRGB_BLOCK_IMG | 1000054007 | Unsupported |
| ASTC_4x4_SFLOAT_BLOCK | 1000066000 | 16 bytes per 4×4 block |
| ASTC_5x4_SFLOAT_BLOCK | 1000066001 | 16 bytes per 5×4 block |
| ASTC_5x5_SFLOAT_BLOCK | 1000066002 | 16 bytes per 5×5 block |
| ASTC_6x5_SFLOAT_BLOCK | 1000066003 | 16 bytes per 6×5 block |
| ASTC_6x6_SFLOAT_BLOCK | 1000066004 | 16 bytes per 6×6 block |
| ASTC_8x5_SFLOAT_BLOCK | 1000066005 | 16 bytes per 8×5 block |
| ASTC_8x6_SFLOAT_BLOCK | 1000066006 | 16 bytes per 8×6 block |
| ASTC_8x8_SFLOAT_BLOCK | 1000066007 | 16 bytes per 8×8 block |
| ASTC_10x5_SFLOAT_BLOCK | 1000066008 | 16 bytes per 10×5 block |
| ASTC_10x6_SFLOAT_BLOCK | 1000066009 | 16 bytes per 10×6 block |
| ASTC_10x8_SFLOAT_BLOCK | 1000066010 | 16 bytes per 10×8 block |
| ASTC_10x10_SFLOAT_BLOCK | 1000066011 | 16 bytes per 10×10 block |
| ASTC_12x10_SFLOAT_BLOCK | 1000066012 | 16 bytes per 12×10 block |
| ASTC_12x12_SFLOAT_BLOCK | 1000066013 | 16 bytes per 12×12 block |
| ASTC_3x3x3_UNORM_BLOCK_EXT | 1000288000 | 16 bytes per 3×3×3 block |
| ASTC_3x3x3_SRGB_BLOCK_EXT | 1000288001 | 16 bytes per 3×3×3 block |
| ASTC_3x3x3_SFLOAT_BLOCK_EXT | 1000288002 | 16 bytes per 3×3×3 block |
| ASTC_4x3x3_UNORM_BLOCK_EXT | 1000288003 | 16 bytes per 4×3×3 block |
| ASTC_4x3x3_SRGB_BLOCK_EXT | 1000288004 | 16 bytes per 4×3×3 block |
| ASTC_4x3x3_SFLOAT_BLOCK_EXT | 1000288005 | 16 bytes per 4×3×3 block |
| ASTC_4x4x3_UNORM_BLOCK_EXT | 1000288006 | 16 bytes per 4×4×3 block |
| ASTC_4x4x3_SRGB_BLOCK_EXT | 1000288007 | 16 bytes per 4×4×3 block |
| ASTC_4x4x3_SFLOAT_BLOCK_EXT | 1000288008 | 16 bytes per 4×4×3 block |
| ASTC_4x4x4_UNORM_BLOCK_EXT | 1000288009 | 16 bytes per 4×4×4 block |
| ASTC_4x4x4_SRGB_BLOCK_EXT | 1000288010 | 16 bytes per 4×4×4 block |
| ASTC_4x4x4_SFLOAT_BLOCK_EXT | 1000288011 | 16 bytes per 4×4×4 block |
| ASTC_5x4x4_UNORM_BLOCK_EXT | 1000288012 | 16 bytes per 5×4×4 block |
| ASTC_5x4x4_SRGB_BLOCK_EXT | 1000288013 | 16 bytes per 5×4×4 block |
| ASTC_5x4x4_SFLOAT_BLOCK_EXT | 1000288014 | 16 bytes per 5×4×4 block |
| ASTC_5x5x4_UNORM_BLOCK_EXT | 1000288015 | 16 bytes per 5×5×4 block |
| ASTC_5x5x4_SRGB_BLOCK_EXT | 1000288016 | 16 bytes per 5×5×4 block |
| ASTC_5x5x4_SFLOAT_BLOCK_EXT | 1000288017 | 16 bytes per 5×5×4 block |
| ASTC_5x5x5_UNORM_BLOCK_EXT | 1000288018 | 16 bytes per 5×5×5 block |
| ASTC_5x5x5_SRGB_BLOCK_EXT | 1000288019 | 16 bytes per 5×5×5 block |
| ASTC_5x5x5_SFLOAT_BLOCK_EXT | 1000288020 | 16 bytes per 5×5×5 block |
| ASTC_6x5x5_UNORM_BLOCK_EXT | 1000288021 | 16 bytes per 6×5×5 block |
| ASTC_6x5x5_SRGB_BLOCK_EXT | 1000288022 | 16 bytes per 6×5×5 block |
| ASTC_6x5x5_SFLOAT_BLOCK_EXT | 1000288023 | 16 bytes per 6×5×5 block |
| ASTC_6x6x5_UNORM_BLOCK_EXT | 1000288024 | 16 bytes per 6×6×5 block |
| ASTC_6x6x5_SRGB_BLOCK_EXT | 1000288025 | 16 bytes per 6×6×5 block |
| ASTC_6x6x5_SFLOAT_BLOCK_EXT | 1000288026 | 16 bytes per 6×6×5 block |
| ASTC_6x6x6_UNORM_BLOCK_EXT | 1000288027 | 16 bytes per 6×6×6 block |
| ASTC_6x6x6_SRGB_BLOCK_EXT | 1000288028 | 16 bytes per 6×6×6 block |
| ASTC_6x6x6_SFLOAT_BLOCK_EXT | 1000288029 | 16 bytes per 6×6×6 block |
| G8_B8R8_2PLANE_444_UNORM | 1000330000 | 8-bit 2-444 · BT.601 full-range preview |
| G10X6_B10X6R10X6_2PLANE_444_UNORM_3PACK16 | 1000330001 | 10-bit 2-444 · BT.601 full-range preview |
| G12X4_B12X4R12X4_2PLANE_444_UNORM_3PACK16 | 1000330002 | 12-bit 2-444 · BT.601 full-range preview |
| G16_B16R16_2PLANE_444_UNORM | 1000330003 | 16-bit 2-444 · BT.601 full-range preview |
| A4R4G4B4_UNORM_PACK16 | 1000340000 | 16 bits |
| A4B4G4R4_UNORM_PACK16 | 1000340001 | 16 bits |
| R16G16_SFIXED5_NV | 1000464000 | 32 bits |
| R10X6_UINT_PACK16_ARM | 1000609000 | 16 bits |
| R10X6G10X6_UINT_2PACK16_ARM | 1000609001 | 32 bits |
| R10X6G10X6B10X6A10X6_UINT_4PACK16_ARM | 1000609002 | 64 bits |
| R12X4_UINT_PACK16_ARM | 1000609003 | 16 bits |
| R12X4G12X4_UINT_2PACK16_ARM | 1000609004 | 32 bits |
| R12X4G12X4B12X4A12X4_UINT_4PACK16_ARM | 1000609005 | 64 bits |
| R14X2_UINT_PACK16_ARM | 1000609006 | 16 bits |
| R14X2G14X2_UINT_2PACK16_ARM | 1000609007 | 32 bits |
| R14X2G14X2B14X2A14X2_UINT_4PACK16_ARM | 1000609008 | 64 bits |
| R14X2_UNORM_PACK16_ARM | 1000609009 | 16 bits |
| R14X2G14X2_UNORM_2PACK16_ARM | 1000609010 | 32 bits |
| R14X2G14X2B14X2A14X2_UNORM_4PACK16_ARM | 1000609011 | 64 bits |
| G14X2_B14X2R14X2_2PLANE_420_UNORM_3PACK16_ARM | 1000609012 | 14-bit 2-420 · BT.601 full-range preview |
| G14X2_B14X2R14X2_2PLANE_422_UNORM_3PACK16_ARM | 1000609013 | 14-bit 2-422 · BT.601 full-range preview |
| R8_BOOL_ARM | 1000460000 | 8 bits |
| R16_SFLOAT_FPENCODING_BFLOAT16_ARM | 1000460001 | 16 bits |
| R8_SFLOAT_FPENCODING_FLOAT8E4M3_ARM | 1000460002 | 8 bits |
| R8_SFLOAT_FPENCODING_FLOAT8E5M2_ARM | 1000460003 | 8 bits |

## GL

| Name | ID | Storage or limitation |
| --- | ---: | --- |
| STENCIL_INDEX | 6401 | Assumed transfer layout · 1 bytes |
| STENCIL_INDEX_OES | 6401 | Assumed transfer layout · 1 bytes |
| DEPTH_COMPONENT | 6402 | Assumed transfer layout · 4 bytes |
| RED | 6403 | Assumed transfer layout · 1 bytes |
| RED_EXT | 6403 | Assumed transfer layout · 1 bytes |
| RGB | 6407 | Assumed transfer layout · 3 bytes |
| RGBA | 6408 | Assumed transfer layout · 4 bytes |
| R3_G3_B2 | 10768 | 8 bits |
| ALPHA4 | 32827 | 4 bits |
| ALPHA4_EXT | 32827 | 4 bits |
| ALPHA8 | 32828 | 8 bits |
| ALPHA8_EXT | 32828 | 8 bits |
| ALPHA8_OES | 32828 | 8 bits |
| ALPHA12 | 32829 | 12 bits |
| ALPHA12_EXT | 32829 | 12 bits |
| ALPHA16 | 32830 | 16 bits |
| ALPHA16_EXT | 32830 | 16 bits |
| LUMINANCE4 | 32831 | 4 bits |
| LUMINANCE4_EXT | 32831 | 4 bits |
| LUMINANCE8 | 32832 | 8 bits |
| LUMINANCE8_EXT | 32832 | 8 bits |
| LUMINANCE8_OES | 32832 | 8 bits |
| LUMINANCE12 | 32833 | 12 bits |
| LUMINANCE12_EXT | 32833 | 12 bits |
| LUMINANCE16 | 32834 | 16 bits |
| LUMINANCE16_EXT | 32834 | 16 bits |
| LUMINANCE4_ALPHA4 | 32835 | 8 bits |
| LUMINANCE4_ALPHA4_EXT | 32835 | 8 bits |
| LUMINANCE4_ALPHA4_OES | 32835 | 8 bits |
| LUMINANCE6_ALPHA2 | 32836 | 8 bits |
| LUMINANCE6_ALPHA2_EXT | 32836 | 8 bits |
| LUMINANCE8_ALPHA8 | 32837 | 16 bits |
| LUMINANCE8_ALPHA8_EXT | 32837 | 16 bits |
| LUMINANCE8_ALPHA8_OES | 32837 | 16 bits |
| LUMINANCE12_ALPHA4 | 32838 | 16 bits |
| LUMINANCE12_ALPHA4_EXT | 32838 | 16 bits |
| LUMINANCE12_ALPHA12 | 32839 | 24 bits |
| LUMINANCE12_ALPHA12_EXT | 32839 | 24 bits |
| LUMINANCE16_ALPHA16 | 32840 | 32 bits |
| LUMINANCE16_ALPHA16_EXT | 32840 | 32 bits |
| INTENSITY | 32841 | Assumed transfer layout · 1 bytes |
| INTENSITY4 | 32842 | 4 bits |
| INTENSITY4_EXT | 32842 | 4 bits |
| INTENSITY8 | 32843 | 8 bits |
| INTENSITY8_EXT | 32843 | 8 bits |
| INTENSITY12 | 32844 | 12 bits |
| INTENSITY12_EXT | 32844 | 12 bits |
| INTENSITY16 | 32845 | 16 bits |
| INTENSITY16_EXT | 32845 | 16 bits |
| RGB2_EXT | 32846 | 6 bits |
| RGB4 | 32847 | 16 bits |
| RGB4_EXT | 32847 | 16 bits |
| RGB5 | 32848 | 16 bits |
| RGB5_EXT | 32848 | 16 bits |
| RGB8 | 32849 | 24 bits |
| RGB8_EXT | 32849 | 24 bits |
| RGB8_OES | 32849 | 24 bits |
| RGB10 | 32850 | 32 bits |
| RGB10_EXT | 32850 | 32 bits |
| RGB12 | 32851 | 36 bits |
| RGB12_EXT | 32851 | 36 bits |
| RGB16 | 32852 | 48 bits |
| RGB16_EXT | 32852 | 48 bits |
| RGBA2 | 32853 | 8 bits |
| RGBA2_EXT | 32853 | 8 bits |
| RGBA4 | 32854 | 16 bits |
| RGBA4_EXT | 32854 | 16 bits |
| RGBA4_OES | 32854 | 16 bits |
| RGB5_A1 | 32855 | 16 bits |
| RGB5_A1_EXT | 32855 | 16 bits |
| RGB5_A1_OES | 32855 | 16 bits |
| RGBA8 | 32856 | 32 bits |
| RGBA8_EXT | 32856 | 32 bits |
| RGBA8_OES | 32856 | 32 bits |
| RGB10_A2 | 32857 | 32 bits |
| RGB10_A2_EXT | 32857 | 32 bits |
| RGBA12 | 32858 | 48 bits |
| RGBA12_EXT | 32858 | 48 bits |
| RGBA16 | 32859 | 64 bits |
| RGBA16_EXT | 32859 | 64 bits |
| DUAL_ALPHA4_SGIS | 33040 | 8 bits |
| DUAL_ALPHA8_SGIS | 33041 | 16 bits |
| DUAL_ALPHA12_SGIS | 33042 | 24 bits |
| DUAL_ALPHA16_SGIS | 33043 | 32 bits |
| DUAL_LUMINANCE4_SGIS | 33044 | 8 bits |
| DUAL_LUMINANCE8_SGIS | 33045 | 16 bits |
| DUAL_LUMINANCE12_SGIS | 33046 | 24 bits |
| DUAL_LUMINANCE16_SGIS | 33047 | 32 bits |
| DUAL_INTENSITY4_SGIS | 33048 | 8 bits |
| DUAL_INTENSITY8_SGIS | 33049 | 16 bits |
| DUAL_INTENSITY12_SGIS | 33050 | 24 bits |
| DUAL_INTENSITY16_SGIS | 33051 | 32 bits |
| DUAL_LUMINANCE_ALPHA4_SGIS | 33052 | 16 bits |
| DUAL_LUMINANCE_ALPHA8_SGIS | 33053 | 32 bits |
| QUAD_ALPHA4_SGIS | 33054 | 16 bits |
| QUAD_ALPHA8_SGIS | 33055 | 32 bits |
| QUAD_LUMINANCE4_SGIS | 33056 | 16 bits |
| QUAD_LUMINANCE8_SGIS | 33057 | 32 bits |
| QUAD_INTENSITY4_SGIS | 33058 | 16 bits |
| QUAD_INTENSITY8_SGIS | 33059 | 32 bits |
| DEPTH_COMPONENT16 | 33189 | 16 bits |
| DEPTH_COMPONENT16_ARB | 33189 | 16 bits |
| DEPTH_COMPONENT16_OES | 33189 | 16 bits |
| DEPTH_COMPONENT16_SGIX | 33189 | 16 bits |
| DEPTH_COMPONENT24 | 33190 | 24 bits |
| DEPTH_COMPONENT24_ARB | 33190 | 24 bits |
| DEPTH_COMPONENT24_OES | 33190 | 24 bits |
| DEPTH_COMPONENT24_SGIX | 33190 | 24 bits |
| DEPTH_COMPONENT32 | 33191 | 32 bits |
| DEPTH_COMPONENT32_ARB | 33191 | 32 bits |
| DEPTH_COMPONENT32_OES | 33191 | 32 bits |
| DEPTH_COMPONENT32_SGIX | 33191 | 32 bits |
| COMPRESSED_RED | 33317 | Generic compression request. Specify the actual codec. |
| COMPRESSED_RG | 33318 | Generic compression request. Specify the actual codec. |
| RG | 33319 | Assumed transfer layout · 2 bytes |
| R8 | 33321 | 8 bits |
| R8_EXT | 33321 | 8 bits |
| R16 | 33322 | 16 bits |
| R16_EXT | 33322 | 16 bits |
| RG8 | 33323 | 16 bits |
| RG8_EXT | 33323 | 16 bits |
| RG16 | 33324 | 32 bits |
| RG16_EXT | 33324 | 32 bits |
| R16F | 33325 | 16 bits |
| R16F_EXT | 33325 | 16 bits |
| R32F | 33326 | 32 bits |
| R32F_EXT | 33326 | 32 bits |
| RG16F | 33327 | 32 bits |
| RG16F_EXT | 33327 | 32 bits |
| RG32F | 33328 | 64 bits |
| RG32F_EXT | 33328 | 64 bits |
| R8I | 33329 | 8 bits |
| R8UI | 33330 | 8 bits |
| R16I | 33331 | 16 bits |
| R16UI | 33332 | 16 bits |
| R32I | 33333 | 32 bits |
| R32UI | 33334 | 32 bits |
| RG8I | 33335 | 16 bits |
| RG8UI | 33336 | 16 bits |
| RG16I | 33337 | 32 bits |
| RG16UI | 33338 | 32 bits |
| RG32I | 33339 | 64 bits |
| RG32UI | 33340 | 64 bits |
| COMPRESSED_RGB_S3TC_DXT1_EXT | 33776 | 8 bytes per 4×4 block |
| COMPRESSED_RGBA_S3TC_DXT1_EXT | 33777 | 8 bytes per 4×4 block |
| COMPRESSED_RGBA_S3TC_DXT3_ANGLE | 33778 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_S3TC_DXT3_EXT | 33778 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_S3TC_DXT5_ANGLE | 33779 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_S3TC_DXT5_EXT | 33779 | 16 bytes per 4×4 block |
| COMPRESSED_RGB | 34029 | Generic compression request. Specify the actual codec. |
| COMPRESSED_RGBA | 34030 | Generic compression request. Specify the actual codec. |
| DEPTH_STENCIL | 34041 | Assumed transfer layout · 4 bytes |
| DEPTH_STENCIL_EXT | 34041 | Assumed transfer layout · 4 bytes |
| DEPTH_STENCIL_NV | 34041 | Assumed transfer layout · 4 bytes |
| DEPTH_STENCIL_OES | 34041 | Assumed transfer layout · 4 bytes |
| COMPRESSED_RGB_FXT1_3DFX | 34480 | 16 bytes per 8×4 block |
| COMPRESSED_RGBA_FXT1_3DFX | 34481 | 16 bytes per 8×4 block |
| DEPTH_STENCIL_MESA | 34640 | Assumed transfer layout · 4 bytes |
| ATC_RGBA_INTERPOLATED_ALPHA_AMD | 34798 | 16 bytes per 4×4 block |
| 3DC_X_AMD | 34809 | 8 bytes per 4×4 block |
| 3DC_XY_AMD | 34810 | 16 bytes per 4×4 block |
| RGBA32F | 34836 | 128 bits |
| RGBA32F_ARB | 34836 | 128 bits |
| RGBA32F_EXT | 34836 | 128 bits |
| RGB32F | 34837 | 96 bits |
| RGB32F_ARB | 34837 | 96 bits |
| RGB32F_EXT | 34837 | 96 bits |
| RGBA16F | 34842 | 64 bits |
| RGBA16F_ARB | 34842 | 64 bits |
| RGBA16F_EXT | 34842 | 64 bits |
| RGB16F | 34843 | 48 bits |
| RGB16F_ARB | 34843 | 48 bits |
| RGB16F_EXT | 34843 | 48 bits |
| ETC1_SRGB8_NV | 35054 | 8 bytes per 4×4 block |
| DEPTH24_STENCIL8 | 35056 | 32 bits |
| DEPTH24_STENCIL8_EXT | 35056 | 32 bits |
| DEPTH24_STENCIL8_OES | 35056 | 32 bits |
| COMPRESSED_SRGB_PVRTC_2BPPV1_EXT | 35412 | 8 bytes per 8×4 block |
| COMPRESSED_SRGB_PVRTC_4BPPV1_EXT | 35413 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_PVRTC_2BPPV1_EXT | 35414 | 8 bytes per 8×4 block |
| COMPRESSED_SRGB_ALPHA_PVRTC_4BPPV1_EXT | 35415 | 8 bytes per 4×4 block |
| COMPRESSED_RGB_PVRTC_4BPPV1_IMG | 35840 | 8 bytes per 4×4 block |
| COMPRESSED_RGB_PVRTC_2BPPV1_IMG | 35841 | 8 bytes per 8×4 block |
| COMPRESSED_RGBA_PVRTC_4BPPV1_IMG | 35842 | 8 bytes per 4×4 block |
| COMPRESSED_RGBA_PVRTC_2BPPV1_IMG | 35843 | 8 bytes per 8×4 block |
| R11F_G11F_B10F | 35898 | 32 bits |
| R11F_G11F_B10F_APPLE | 35898 | 32 bits |
| R11F_G11F_B10F_EXT | 35898 | 32 bits |
| RGB9_E5 | 35901 | 32 bits |
| RGB9_E5_APPLE | 35901 | 32 bits |
| RGB9_E5_EXT | 35901 | 32 bits |
| SRGB | 35904 | Assumed transfer layout · 3 bytes |
| SRGB_EXT | 35904 | Assumed transfer layout · 3 bytes |
| SRGB8 | 35905 | 24 bits |
| SRGB8_EXT | 35905 | 24 bits |
| SRGB8_NV | 35905 | 24 bits |
| SRGB_ALPHA | 35906 | Assumed transfer layout · 4 bytes |
| SRGB_ALPHA_EXT | 35906 | Assumed transfer layout · 4 bytes |
| SRGB8_ALPHA8 | 35907 | 32 bits |
| SRGB8_ALPHA8_EXT | 35907 | 32 bits |
| COMPRESSED_SRGB | 35912 | Generic compression request. Specify the actual codec. |
| COMPRESSED_SRGB_ALPHA | 35913 | Generic compression request. Specify the actual codec. |
| COMPRESSED_SRGB_S3TC_DXT1_EXT | 35916 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB_S3TC_DXT1_NV | 35916 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT | 35917 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_S3TC_DXT1_NV | 35917 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT | 35918 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_S3TC_DXT3_NV | 35918 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT | 35919 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_S3TC_DXT5_NV | 35919 | 16 bytes per 4×4 block |
| COMPRESSED_LUMINANCE_LATC1_EXT | 35952 | 8 bytes per 4×4 block |
| COMPRESSED_SIGNED_LUMINANCE_LATC1_EXT | 35953 | 8 bytes per 4×4 block |
| COMPRESSED_LUMINANCE_ALPHA_LATC2_EXT | 35954 | 16 bytes per 4×4 block |
| COMPRESSED_SIGNED_LUMINANCE_ALPHA_LATC2_EXT | 35955 | 16 bytes per 4×4 block |
| ATC_RGB_AMD | 35986 | 8 bytes per 4×4 block |
| ATC_RGBA_EXPLICIT_ALPHA_AMD | 35987 | 16 bytes per 4×4 block |
| DEPTH_COMPONENT32F | 36012 | 32 bits |
| DEPTH32F_STENCIL8 | 36013 | 64 bits |
| STENCIL_INDEX1 | 36166 | 1 bits |
| STENCIL_INDEX1_EXT | 36166 | 1 bits |
| STENCIL_INDEX1_OES | 36166 | 1 bits |
| STENCIL_INDEX4 | 36167 | 4 bits |
| STENCIL_INDEX4_EXT | 36167 | 4 bits |
| STENCIL_INDEX4_OES | 36167 | 4 bits |
| STENCIL_INDEX8 | 36168 | 8 bits |
| STENCIL_INDEX8_EXT | 36168 | 8 bits |
| STENCIL_INDEX8_OES | 36168 | 8 bits |
| STENCIL_INDEX16 | 36169 | 16 bits |
| STENCIL_INDEX16_EXT | 36169 | 16 bits |
| RGB565_OES | 36194 | 16 bits |
| RGB565 | 36194 | 16 bits |
| ETC1_RGB8_OES | 36196 | 8 bytes per 4×4 block |
| RGBA32UI | 36208 | 128 bits |
| RGBA32UI_EXT | 36208 | 128 bits |
| RGB32UI | 36209 | 96 bits |
| RGB32UI_EXT | 36209 | 96 bits |
| ALPHA32UI_EXT | 36210 | 32 bits |
| INTENSITY32UI_EXT | 36211 | 32 bits |
| LUMINANCE32UI_EXT | 36212 | 32 bits |
| LUMINANCE_ALPHA32UI_EXT | 36213 | 64 bits |
| RGBA16UI | 36214 | 64 bits |
| RGBA16UI_EXT | 36214 | 64 bits |
| RGB16UI | 36215 | 48 bits |
| RGB16UI_EXT | 36215 | 48 bits |
| ALPHA16UI_EXT | 36216 | 16 bits |
| INTENSITY16UI_EXT | 36217 | 16 bits |
| LUMINANCE16UI_EXT | 36218 | 16 bits |
| LUMINANCE_ALPHA16UI_EXT | 36219 | 32 bits |
| RGBA8UI | 36220 | 32 bits |
| RGBA8UI_EXT | 36220 | 32 bits |
| RGB8UI | 36221 | 24 bits |
| RGB8UI_EXT | 36221 | 24 bits |
| ALPHA8UI_EXT | 36222 | 8 bits |
| INTENSITY8UI_EXT | 36223 | 8 bits |
| LUMINANCE8UI_EXT | 36224 | 8 bits |
| LUMINANCE_ALPHA8UI_EXT | 36225 | 16 bits |
| RGBA32I | 36226 | 128 bits |
| RGBA32I_EXT | 36226 | 128 bits |
| RGB32I | 36227 | 96 bits |
| RGB32I_EXT | 36227 | 96 bits |
| ALPHA32I_EXT | 36228 | 32 bits |
| INTENSITY32I_EXT | 36229 | 32 bits |
| LUMINANCE32I_EXT | 36230 | 32 bits |
| LUMINANCE_ALPHA32I_EXT | 36231 | 64 bits |
| RGBA16I | 36232 | 64 bits |
| RGBA16I_EXT | 36232 | 64 bits |
| RGB16I | 36233 | 48 bits |
| RGB16I_EXT | 36233 | 48 bits |
| ALPHA16I_EXT | 36234 | 16 bits |
| INTENSITY16I_EXT | 36235 | 16 bits |
| LUMINANCE16I_EXT | 36236 | 16 bits |
| LUMINANCE_ALPHA16I_EXT | 36237 | 32 bits |
| RGBA8I | 36238 | 32 bits |
| RGBA8I_EXT | 36238 | 32 bits |
| RGB8I | 36239 | 24 bits |
| RGB8I_EXT | 36239 | 24 bits |
| ALPHA8I_EXT | 36240 | 8 bits |
| INTENSITY8I_EXT | 36241 | 8 bits |
| LUMINANCE8I_EXT | 36242 | 8 bits |
| LUMINANCE_ALPHA8I_EXT | 36243 | 16 bits |
| DEPTH_COMPONENT32F_NV | 36267 | 32 bits |
| DEPTH32F_STENCIL8_NV | 36268 | 64 bits |
| COMPRESSED_RED_RGTC1 | 36283 | 8 bytes per 4×4 block |
| COMPRESSED_RED_RGTC1_EXT | 36283 | 8 bytes per 4×4 block |
| COMPRESSED_SIGNED_RED_RGTC1 | 36284 | 8 bytes per 4×4 block |
| COMPRESSED_SIGNED_RED_RGTC1_EXT | 36284 | 8 bytes per 4×4 block |
| COMPRESSED_RED_GREEN_RGTC2_EXT | 36285 | 16 bytes per 4×4 block |
| COMPRESSED_RG_RGTC2 | 36285 | 16 bytes per 4×4 block |
| COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT | 36286 | 16 bytes per 4×4 block |
| COMPRESSED_SIGNED_RG_RGTC2 | 36286 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_BPTC_UNORM | 36492 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_BPTC_UNORM_ARB | 36492 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_BPTC_UNORM_EXT | 36492 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_BPTC_UNORM | 36493 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_BPTC_UNORM_ARB | 36493 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT | 36493 | 16 bytes per 4×4 block |
| COMPRESSED_RGB_BPTC_SIGNED_FLOAT | 36494 | 16 bytes per 4×4 block |
| COMPRESSED_RGB_BPTC_SIGNED_FLOAT_ARB | 36494 | 16 bytes per 4×4 block |
| COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT | 36494 | 16 bytes per 4×4 block |
| COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT | 36495 | 16 bytes per 4×4 block |
| COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_ARB | 36495 | 16 bytes per 4×4 block |
| COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT | 36495 | 16 bytes per 4×4 block |
| R8_SNORM | 36756 | 8 bits |
| RG8_SNORM | 36757 | 16 bits |
| RGB8_SNORM | 36758 | 24 bits |
| RGBA8_SNORM | 36759 | 32 bits |
| R16_SNORM | 36760 | 16 bits |
| R16_SNORM_EXT | 36760 | 16 bits |
| RG16_SNORM | 36761 | 32 bits |
| RG16_SNORM_EXT | 36761 | 32 bits |
| RGB16_SNORM | 36762 | 48 bits |
| RGB16_SNORM_EXT | 36762 | 48 bits |
| RGBA16_SNORM | 36763 | 64 bits |
| RGBA16_SNORM_EXT | 36763 | 64 bits |
| SR8_EXT | 36797 | 8 bits |
| SRG8_EXT | 36798 | 16 bits |
| RGB10_A2UI | 36975 | 32 bits |
| COMPRESSED_RGBA_PVRTC_2BPPV2_IMG | 37175 | Unsupported |
| COMPRESSED_RGBA_PVRTC_4BPPV2_IMG | 37176 | Unsupported |
| COMPRESSED_R11_EAC | 37488 | 8 bytes per 4×4 block |
| COMPRESSED_R11_EAC_OES | 37488 | 8 bytes per 4×4 block |
| COMPRESSED_SIGNED_R11_EAC | 37489 | 8 bytes per 4×4 block |
| COMPRESSED_SIGNED_R11_EAC_OES | 37489 | 8 bytes per 4×4 block |
| COMPRESSED_RG11_EAC | 37490 | 16 bytes per 4×4 block |
| COMPRESSED_RG11_EAC_OES | 37490 | 16 bytes per 4×4 block |
| COMPRESSED_SIGNED_RG11_EAC | 37491 | 16 bytes per 4×4 block |
| COMPRESSED_SIGNED_RG11_EAC_OES | 37491 | 16 bytes per 4×4 block |
| COMPRESSED_RGB8_ETC2 | 37492 | 8 bytes per 4×4 block |
| COMPRESSED_RGB8_ETC2_OES | 37492 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB8_ETC2 | 37493 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB8_ETC2_OES | 37493 | 8 bytes per 4×4 block |
| COMPRESSED_RGB8_PUNCHTHROUGH_ALPHA1_ETC2 | 37494 | 8 bytes per 4×4 block |
| COMPRESSED_RGB8_PUNCHTHROUGH_ALPHA1_ETC2_OES | 37494 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB8_PUNCHTHROUGH_ALPHA1_ETC2 | 37495 | 8 bytes per 4×4 block |
| COMPRESSED_SRGB8_PUNCHTHROUGH_ALPHA1_ETC2_OES | 37495 | 8 bytes per 4×4 block |
| COMPRESSED_RGBA8_ETC2_EAC | 37496 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA8_ETC2_EAC_OES | 37496 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB8_ALPHA8_ETC2_EAC | 37497 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB8_ALPHA8_ETC2_EAC_OES | 37497 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_ASTC_4x4 | 37808 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_ASTC_4x4_KHR | 37808 | 16 bytes per 4×4 block |
| COMPRESSED_RGBA_ASTC_5x4 | 37809 | 16 bytes per 5×4 block |
| COMPRESSED_RGBA_ASTC_5x4_KHR | 37809 | 16 bytes per 5×4 block |
| COMPRESSED_RGBA_ASTC_5x5 | 37810 | 16 bytes per 5×5 block |
| COMPRESSED_RGBA_ASTC_5x5_KHR | 37810 | 16 bytes per 5×5 block |
| COMPRESSED_RGBA_ASTC_6x5 | 37811 | 16 bytes per 6×5 block |
| COMPRESSED_RGBA_ASTC_6x5_KHR | 37811 | 16 bytes per 6×5 block |
| COMPRESSED_RGBA_ASTC_6x6 | 37812 | 16 bytes per 6×6 block |
| COMPRESSED_RGBA_ASTC_6x6_KHR | 37812 | 16 bytes per 6×6 block |
| COMPRESSED_RGBA_ASTC_8x5 | 37813 | 16 bytes per 8×5 block |
| COMPRESSED_RGBA_ASTC_8x5_KHR | 37813 | 16 bytes per 8×5 block |
| COMPRESSED_RGBA_ASTC_8x6 | 37814 | 16 bytes per 8×6 block |
| COMPRESSED_RGBA_ASTC_8x6_KHR | 37814 | 16 bytes per 8×6 block |
| COMPRESSED_RGBA_ASTC_8x8 | 37815 | 16 bytes per 8×8 block |
| COMPRESSED_RGBA_ASTC_8x8_KHR | 37815 | 16 bytes per 8×8 block |
| COMPRESSED_RGBA_ASTC_10x5 | 37816 | 16 bytes per 10×5 block |
| COMPRESSED_RGBA_ASTC_10x5_KHR | 37816 | 16 bytes per 10×5 block |
| COMPRESSED_RGBA_ASTC_10x6 | 37817 | 16 bytes per 10×6 block |
| COMPRESSED_RGBA_ASTC_10x6_KHR | 37817 | 16 bytes per 10×6 block |
| COMPRESSED_RGBA_ASTC_10x8 | 37818 | 16 bytes per 10×8 block |
| COMPRESSED_RGBA_ASTC_10x8_KHR | 37818 | 16 bytes per 10×8 block |
| COMPRESSED_RGBA_ASTC_10x10 | 37819 | 16 bytes per 10×10 block |
| COMPRESSED_RGBA_ASTC_10x10_KHR | 37819 | 16 bytes per 10×10 block |
| COMPRESSED_RGBA_ASTC_12x10 | 37820 | 16 bytes per 12×10 block |
| COMPRESSED_RGBA_ASTC_12x10_KHR | 37820 | 16 bytes per 12×10 block |
| COMPRESSED_RGBA_ASTC_12x12 | 37821 | 16 bytes per 12×12 block |
| COMPRESSED_RGBA_ASTC_12x12_KHR | 37821 | 16 bytes per 12×12 block |
| COMPRESSED_RGBA_ASTC_3x3x3_OES | 37824 | 16 bytes per 3×3×3 block |
| COMPRESSED_RGBA_ASTC_4x3x3_OES | 37825 | 16 bytes per 4×3×3 block |
| COMPRESSED_RGBA_ASTC_4x4x3_OES | 37826 | 16 bytes per 4×4×3 block |
| COMPRESSED_RGBA_ASTC_4x4x4_OES | 37827 | 16 bytes per 4×4×4 block |
| COMPRESSED_RGBA_ASTC_5x4x4_OES | 37828 | 16 bytes per 5×4×4 block |
| COMPRESSED_RGBA_ASTC_5x5x4_OES | 37829 | 16 bytes per 5×5×4 block |
| COMPRESSED_RGBA_ASTC_5x5x5_OES | 37830 | 16 bytes per 5×5×5 block |
| COMPRESSED_RGBA_ASTC_6x5x5_OES | 37831 | 16 bytes per 6×5×5 block |
| COMPRESSED_RGBA_ASTC_6x6x5_OES | 37832 | 16 bytes per 6×6×5 block |
| COMPRESSED_RGBA_ASTC_6x6x6_OES | 37833 | 16 bytes per 6×6×6 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_4x4 | 37840 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR | 37840 | 16 bytes per 4×4 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_5x4 | 37841 | 16 bytes per 5×4 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR | 37841 | 16 bytes per 5×4 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_5x5 | 37842 | 16 bytes per 5×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR | 37842 | 16 bytes per 5×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_6x5 | 37843 | 16 bytes per 6×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR | 37843 | 16 bytes per 6×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_6x6 | 37844 | 16 bytes per 6×6 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR | 37844 | 16 bytes per 6×6 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_8x5 | 37845 | 16 bytes per 8×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR | 37845 | 16 bytes per 8×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_8x6 | 37846 | 16 bytes per 8×6 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR | 37846 | 16 bytes per 8×6 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_8x8 | 37847 | 16 bytes per 8×8 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR | 37847 | 16 bytes per 8×8 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_10x5 | 37848 | 16 bytes per 10×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR | 37848 | 16 bytes per 10×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_10x6 | 37849 | 16 bytes per 10×6 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR | 37849 | 16 bytes per 10×6 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_10x8 | 37850 | 16 bytes per 10×8 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR | 37850 | 16 bytes per 10×8 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_10x10 | 37851 | 16 bytes per 10×10 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR | 37851 | 16 bytes per 10×10 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_12x10 | 37852 | 16 bytes per 12×10 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR | 37852 | 16 bytes per 12×10 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_12x12 | 37853 | 16 bytes per 12×12 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR | 37853 | 16 bytes per 12×12 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_3x3x3_OES | 37856 | 16 bytes per 3×3×3 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_4x3x3_OES | 37857 | 16 bytes per 4×3×3 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_4x4x3_OES | 37858 | 16 bytes per 4×4×3 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_4x4x4_OES | 37859 | 16 bytes per 4×4×4 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_5x4x4_OES | 37860 | 16 bytes per 5×4×4 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_5x5x4_OES | 37861 | 16 bytes per 5×5×4 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_5x5x5_OES | 37862 | 16 bytes per 5×5×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_6x5x5_OES | 37863 | 16 bytes per 6×5×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_6x6x5_OES | 37864 | 16 bytes per 6×6×5 block |
| COMPRESSED_SRGB8_ALPHA8_ASTC_6x6x6_OES | 37865 | 16 bytes per 6×6×6 block |
| COMPRESSED_SRGB_ALPHA_PVRTC_2BPPV2_IMG | 37872 | Unsupported |
| COMPRESSED_SRGB_ALPHA_PVRTC_4BPPV2_IMG | 37873 | Unsupported |

## Metal

| Name | ID | Storage or limitation |
| --- | ---: | --- |
| A8Unorm | 1 | 8 bits |
| R8Unorm | 10 | 8 bits |
| R8Unorm_sRGB | 11 | 8 bits |
| R8Snorm | 12 | 8 bits |
| R8Uint | 13 | 8 bits |
| R8Sint | 14 | 8 bits |
| R16Unorm | 20 | 16 bits |
| R16Snorm | 22 | 16 bits |
| R16Uint | 23 | 16 bits |
| R16Sint | 24 | 16 bits |
| R16Float | 25 | 16 bits |
| RG8Unorm | 30 | 16 bits |
| RG8Unorm_sRGB | 31 | 16 bits |
| RG8Snorm | 32 | 16 bits |
| RG8Uint | 33 | 16 bits |
| RG8Sint | 34 | 16 bits |
| B5G6R5Unorm | 40 | 16 bits |
| A1BGR5Unorm | 41 | 16 bits |
| ABGR4Unorm | 42 | 16 bits |
| BGR5A1Unorm | 43 | 16 bits |
| R32Uint | 53 | 32 bits |
| R32Sint | 54 | 32 bits |
| R32Float | 55 | 32 bits |
| RG16Unorm | 60 | 32 bits |
| RG16Snorm | 62 | 32 bits |
| RG16Uint | 63 | 32 bits |
| RG16Sint | 64 | 32 bits |
| RG16Float | 65 | 32 bits |
| RGBA8Unorm | 70 | 32 bits |
| RGBA8Unorm_sRGB | 71 | 32 bits |
| RGBA8Snorm | 72 | 32 bits |
| RGBA8Uint | 73 | 32 bits |
| RGBA8Sint | 74 | 32 bits |
| BGRA8Unorm | 80 | 32 bits |
| BGRA8Unorm_sRGB | 81 | 32 bits |
| RGB10A2Unorm | 90 | 32 bits |
| RGB10A2Uint | 91 | 32 bits |
| RG11B10Float | 92 | 32 bits |
| RGB9E5Float | 93 | 32 bits |
| BGR10A2Unorm | 94 | 32 bits |
| BGR10_XR | 554 | 32 bits |
| BGR10_XR_sRGB | 555 | 32 bits |
| RG32Uint | 103 | 64 bits |
| RG32Sint | 104 | 64 bits |
| RG32Float | 105 | 64 bits |
| RGBA16Unorm | 110 | 64 bits |
| RGBA16Snorm | 112 | 64 bits |
| RGBA16Uint | 113 | 64 bits |
| RGBA16Sint | 114 | 64 bits |
| RGBA16Float | 115 | 64 bits |
| BGRA10_XR | 552 | 64 bits |
| BGRA10_XR_sRGB | 553 | 64 bits |
| RGBA32Uint | 123 | 128 bits |
| RGBA32Sint | 124 | 128 bits |
| RGBA32Float | 125 | 128 bits |
| BC1_RGBA | 130 | 8 bytes per 4×4 block |
| BC1_RGBA_sRGB | 131 | 8 bytes per 4×4 block |
| BC2_RGBA | 132 | 16 bytes per 4×4 block |
| BC2_RGBA_sRGB | 133 | 16 bytes per 4×4 block |
| BC3_RGBA | 134 | 16 bytes per 4×4 block |
| BC3_RGBA_sRGB | 135 | 16 bytes per 4×4 block |
| BC4_RUnorm | 140 | 8 bytes per 4×4 block |
| BC4_RSnorm | 141 | 8 bytes per 4×4 block |
| BC5_RGUnorm | 142 | 16 bytes per 4×4 block |
| BC5_RGSnorm | 143 | 16 bytes per 4×4 block |
| BC6H_RGBFloat | 150 | 16 bytes per 4×4 block |
| BC6H_RGBUfloat | 151 | 16 bytes per 4×4 block |
| BC7_RGBAUnorm | 152 | 16 bytes per 4×4 block |
| BC7_RGBAUnorm_sRGB | 153 | 16 bytes per 4×4 block |
| PVRTC_RGB_2BPP | 160 | 8 bytes per 8×4 block |
| PVRTC_RGB_2BPP_sRGB | 161 | 8 bytes per 8×4 block |
| PVRTC_RGB_4BPP | 162 | 8 bytes per 4×4 block |
| PVRTC_RGB_4BPP_sRGB | 163 | 8 bytes per 4×4 block |
| PVRTC_RGBA_2BPP | 164 | 8 bytes per 8×4 block |
| PVRTC_RGBA_2BPP_sRGB | 165 | 8 bytes per 8×4 block |
| PVRTC_RGBA_4BPP | 166 | 8 bytes per 4×4 block |
| PVRTC_RGBA_4BPP_sRGB | 167 | 8 bytes per 4×4 block |
| EAC_R11Unorm | 170 | 8 bytes per 4×4 block |
| EAC_R11Snorm | 172 | 8 bytes per 4×4 block |
| EAC_RG11Unorm | 174 | 16 bytes per 4×4 block |
| EAC_RG11Snorm | 176 | 16 bytes per 4×4 block |
| EAC_RGBA8 | 178 | 16 bytes per 4×4 block |
| EAC_RGBA8_sRGB | 179 | 16 bytes per 4×4 block |
| ETC2_RGB8 | 180 | 8 bytes per 4×4 block |
| ETC2_RGB8_sRGB | 181 | 8 bytes per 4×4 block |
| ETC2_RGB8A1 | 182 | 8 bytes per 4×4 block |
| ETC2_RGB8A1_sRGB | 183 | 8 bytes per 4×4 block |
| ASTC_4x4_sRGB | 186 | 16 bytes per 4×4 block |
| ASTC_5x4_sRGB | 187 | 16 bytes per 5×4 block |
| ASTC_5x5_sRGB | 188 | 16 bytes per 5×5 block |
| ASTC_6x5_sRGB | 189 | 16 bytes per 6×5 block |
| ASTC_6x6_sRGB | 190 | 16 bytes per 6×6 block |
| ASTC_8x5_sRGB | 192 | 16 bytes per 8×5 block |
| ASTC_8x6_sRGB | 193 | 16 bytes per 8×6 block |
| ASTC_8x8_sRGB | 194 | 16 bytes per 8×8 block |
| ASTC_10x5_sRGB | 195 | 16 bytes per 10×5 block |
| ASTC_10x6_sRGB | 196 | 16 bytes per 10×6 block |
| ASTC_10x8_sRGB | 197 | 16 bytes per 10×8 block |
| ASTC_10x10_sRGB | 198 | 16 bytes per 10×10 block |
| ASTC_12x10_sRGB | 199 | 16 bytes per 12×10 block |
| ASTC_12x12_sRGB | 200 | 16 bytes per 12×12 block |
| ASTC_4x4_LDR | 204 | 16 bytes per 4×4 block |
| ASTC_5x4_LDR | 205 | 16 bytes per 5×4 block |
| ASTC_5x5_LDR | 206 | 16 bytes per 5×5 block |
| ASTC_6x5_LDR | 207 | 16 bytes per 6×5 block |
| ASTC_6x6_LDR | 208 | 16 bytes per 6×6 block |
| ASTC_8x5_LDR | 210 | 16 bytes per 8×5 block |
| ASTC_8x6_LDR | 211 | 16 bytes per 8×6 block |
| ASTC_8x8_LDR | 212 | 16 bytes per 8×8 block |
| ASTC_10x5_LDR | 213 | 16 bytes per 10×5 block |
| ASTC_10x6_LDR | 214 | 16 bytes per 10×6 block |
| ASTC_10x8_LDR | 215 | 16 bytes per 10×8 block |
| ASTC_10x10_LDR | 216 | 16 bytes per 10×10 block |
| ASTC_12x10_LDR | 217 | 16 bytes per 12×10 block |
| ASTC_12x12_LDR | 218 | 16 bytes per 12×12 block |
| ASTC_4x4_HDR | 222 | 16 bytes per 4×4 block |
| ASTC_5x4_HDR | 223 | 16 bytes per 5×4 block |
| ASTC_5x5_HDR | 224 | 16 bytes per 5×5 block |
| ASTC_6x5_HDR | 225 | 16 bytes per 6×5 block |
| ASTC_6x6_HDR | 226 | 16 bytes per 6×6 block |
| ASTC_8x5_HDR | 228 | 16 bytes per 8×5 block |
| ASTC_8x6_HDR | 229 | 16 bytes per 8×6 block |
| ASTC_8x8_HDR | 230 | 16 bytes per 8×8 block |
| ASTC_10x5_HDR | 231 | 16 bytes per 10×5 block |
| ASTC_10x6_HDR | 232 | 16 bytes per 10×6 block |
| ASTC_10x8_HDR | 233 | 16 bytes per 10×8 block |
| ASTC_10x10_HDR | 234 | 16 bytes per 10×10 block |
| ASTC_12x10_HDR | 235 | 16 bytes per 12×10 block |
| ASTC_12x12_HDR | 236 | 16 bytes per 12×12 block |
| GBGR422 | 240 | 8-bit YUY2 · BT.601 full-range preview |
| BGRG422 | 241 | 8-bit UYVY · BT.601 full-range preview |
| Depth16Unorm | 250 | 16 bits |
| Depth32Float | 252 | 32 bits |
| Stencil8 | 253 | 8 bits |
| Depth24Unorm_Stencil8 | 255 | 32 bits |
| Depth32Float_Stencil8 | 260 | 64 bits |
| X32_Stencil8 | 261 | 64 bits |
| X24_Stencil8 | 262 | 32 bits |
