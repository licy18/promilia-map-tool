# 三测地图素材更新：已完成

- 客户端：C:/AP/AzurPromilia/AzurPromilia_Game/AzurPromilia_Data。
- 从当前 default_package 2160028 manifest 解析逻辑切片，按物理文件大小与CRC定位载荷。读取131张Texture2D：128张分块、3张总览。来源/切片/输出哈希见 extraction.json。
- 原始输出：work/cbt3-maps/source-textures（忽略提交，保留）。运行时：maps/cbt3-2160028（可提交，2720瓦片+夏露露PNG，共233525139字节）。
- 新芽与弗利斯源图8192平方，64张1024分块按名称row_col从左上拼接；与同源总览MSE分别0.531/0.585，排除8种索引方向歧义见 orientation.json。
- 保持点位坐标16384平方，瓦片z4..7，z8由Leaflet放大；夏露露原图2048平方。
- js/config.js、js/map.js、index.html已接入本地素材及版本缓存键；旧二测图片未删。
- overlay视觉与tracker也已切本地文件URI，新缓存目录cbt3-2160028保留旧缓存；局部参考使用原生z7。
- 验证：2720张瓦片保存后像素回读一致；overlay npm run check通过；Python/JS语法及git diff --check通过。
- 运行验证：新芽overlay全局参考256块零缺失；弗利斯tracker全局参考256块完成；夏露露视觉合成测试579匹配/570内点。
- 浏览器：三图截图检查通过，新芽/弗利斯拼接无明显断裂；弗利斯实际zoom=0（显示8）、tileZoom=-1（源7）已核验。页面未见console error/warn。未做游戏内实景逐点验收。
- 原用户overlay/renderer/styles.css及AGENTS/audits/doc改动均保留。本次未提交、推送或线上发布。
