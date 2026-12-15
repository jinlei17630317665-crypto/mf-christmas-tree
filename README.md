# MF · 圣诞快乐

[打开圣诞贺卡](https://jinlei17630317665-crypto.github.io/mf-christmas-tree/)

三束星光从一点飞散，交错后聚成光环。金色和蓝色的流星绕着粉红松枝向上飞。树顶亮起，星雪向四周绽开，飞散的松针和灯串重新汇拢。镜头拉远，树尖的光环里浮现 MF。

- 轻触「开启贺卡」播放音乐。播放后轻触星空，指尖的金色五角星会轻轻转动，散成粉金色的星尘。
- 开启系统的减少动态效果后，可选静态欣赏，或主动选择「播放完整动画」。
- 右上角可以静音、暂停和继续。键盘支持空格和 M。
- 音乐结束后会出现合照。点击右上角的相片图标可以收起或重新展开留影，点击「再看一次」从头播放。

## 本地运行

用静态服务器打开仓库根目录即可。无需安装前端依赖或构建。

```sh
python -m http.server 4173 --bind 127.0.0.1
```

打开 `http://127.0.0.1:4173/`。部署时保留目录结构。音乐服务器应支持字节范围请求，以便移动浏览器进行媒体定位。

## 画面与声音

- `src/forest.js` 生成松针、灯串、星环的空间坐标。`src/light.js` 控制镜头、节拍与 WebGL 着色。
- `src/brush.js`、`src/stars.js`、`src/trails.js`、`src/crown.js` 与 `src/wish.js` 绘制星空、枝梢、流星、字母星冠和触摸效果。
- `src/renderer.js` 按屏幕密度分配画布，WebGL 不可用时以 Canvas 2D 绘制相同的空间坐标。
- `src/gift.js` 以 `assets/starlight.m4a` 的播放时间驱动画面，控制暂停、留影和重播。原声音轨长约 18.11 秒。
- 所有资源均从本站加载。字体使用 [Cormorant Garamond](assets/cormorant-OFL.txt) 和 [Noto Serif SC](assets/song-OFL.txt)，许可文件随字体保留。合照和音乐仅用于这份贺卡。
