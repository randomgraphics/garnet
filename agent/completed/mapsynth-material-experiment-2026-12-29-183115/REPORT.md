# 实验结论

MapSynth 有可运行的领域专用实现；当前 trace 表示不适合把 Garnet 的 DamagedHelmet 当作通用 PBR 材质压缩。实验固定上游 8b407c5，未修改其算法。

实际对照见 ../../../../build/mapsynth-experiment/comparison-render.png（原始、未做 BC 的重建、BC 重建）。重建把平滑金属/面罩变成明显的石材颗粒表面。未做 BC 时同样失真，说明主要损失来自领域表示，而非 BC 编码。

| 方法 | 新表示大小 | 模型固定裁剪 PSNR |
|---|---:|---:|
| MapSynth trace + BC 重建 | 65,312 bytes | 23.94 dB |
| 普通 128² 颜色+法线 PNG | 45,066 bytes | 29.32 dB |
| 普通 256² 颜色+法线 PNG | 162,541 bytes | 31.94 dB |

普通降采样对照保留原始粗糙度；trace 重建粗糙度，因此这是整套方案的实用比较，并非逐通道等码率优化实验。PSNR 是显示编码 RGB 的固定裁剪结果，不能替代视觉判断。

trace 将头盔图集识别成 9 个石块。颜色图 PSNR 16.94 dB，法线平均角误差 3.92°（全图包含大量平坦区域）。实际五张 JPEG 总计 3,213,224 bytes；配方加必须保留的 MR/AO/emissive 为 1,825,150 bytes，仅 1.76 倍。按 viewer glTF 实际引用的 ARM PNG 口径，为 8,252,879 → 6,864,805 bytes，仅 1.20 倍。不能把 65 KB 配方当作整套材质的大小。

CPU trace 单次约 2.63 秒，D3D12 RTX 4070 Laptop 上 2K bake+等待约 59.4 ms；不含加载、管线创建、导出。原生 BC 贴图含 mip 为 13,981,080 bytes。Garnet 实验通过 PNG 导入，尚未集成运行时配方解码，不能据此宣称 Garnet 已获得该 BC 显存占用或帧率收益。

正例为有一致高度/法线的 7×7 铺石，成功找到全部 49 块，配方 46,754 bytes。头盔没有位移图，本实验用周期法线积分代理高度、假设 1 米平铺宽度，并将 2K 放大至上游硬编码 4K 输入。这是明确的域外迁移试验，不能据此否定原生铺石上的质量。

## 源码判断与边界

- bark/ground/rock 是有具体生成规则的程序材质；fit/calib 拟合统计与色调。适合可替换的自然材质、铺装和生成内容。它们不保留任意 UV 图集的语义、划痕和标记。
- trace.rs 的表示是每块石头的 64 条半径、平面/隆起、两套低分辨率颜色网格及颗粒统计；trace.wgsl 用花岗岩/砂粒细节重建。它本身就限定约 6–14 块石头横跨画面，不能覆盖任意拓扑、多材质、皮肤、文字或工业资产。
- ab.rs 的逐 octave 能量、均值、倾角等适合检查统计尺度；分数接近并不证明空间结构或感知质量等价。holo_fit 的自生成目标收敛测试也不等于独立真实扫描验证。
- “任意分辨率”意味着重新采样生成函数；无法恢复配方未记录的原始细节。烘焙方案仍需普通 GPU 贴图，加载/重烘焙耗时需要单独预算。
- 本机上游 Vulkan GPU 烘焙触发 VUID-StandaloneSpirv-None-10684：函数局部类型出现不合法 Offset/ArrayStride decoration。原因归属尚未缩小到上游 shader、Naga 或工具链版本，不能标记 Vulkan 路径通过。保留 control-vulkan-failed.log。最终烘焙改用 D3D12，同一算法且无诊断；Garnet Vulkan viewer 的原始、重建、降采样截图均开启验证层，运行无错误/警告。
- 原仓库 CPU trace 单测尝试因离线缓存缺少锁定版本 bitflags 未运行成功，不声称测试通过。已执行的 49 块正例、配方重新加载、两种 GPU 烘焙和模型渲染是本次验证证据。

结论：作为程序材质和特定石材的有损模型化表示，属于 real implementation；若解读成任意 PBR 模型的高保真超高压缩，则超出了源码和本次实测支持的范围。当前头盔实验中，简单低分辨率贴图更小且更接近原外观。

复现步骤及限制见 README.md；原始测量位于 build/mapsynth-experiment/comparison.json、helmet/metrics.json、inventory.json。分支 wip/mapsynth-material-experiment；未提交或推送。
