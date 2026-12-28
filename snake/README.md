# 贪吃蛇 · Classic Snake

一个用纯 HTML、CSS 和 JavaScript 实现的网页版贪吃蛇游戏，无第三方依赖、无需构建。

![贪吃蛇游戏预览](docs/screenshots/after-desktop-playing.jpg)

## 开始游玩

直接双击打开 `index.html` 即可，或在仓库根目录运行任意静态文件服务器，例如：

```bash
python3 -m http.server 8000
```

然后访问 <http://localhost:8000/snake/>。

## 玩法

- **移动**：方向键或 `W` `A` `S` `D`；触屏设备可在棋盘上滑动，或使用屏幕方向键。
- **开始 / 暂停**：`空格`；暂停时也可用 `P` 或 `Esc`。
- **重新开始**：`R` 或页面上的“重新开始”按钮。
- 每吃到一个果实得 10 分，每吃 5 个果实速度会略微加快；偶尔会出现限时金色果实，吃掉得 30 分，超时会变回普通果实。
- 撞到墙壁或自己的身体时游戏结束，棋盘填满时通关。
- 最高分保存在浏览器的 `localStorage` 中（键名 `snake.highScore`）。

## 文件

| 文件 | 说明 |
| --- | --- |
| `index.html` | 页面结构、计分板、操作按钮与玩法说明 |
| `styles.css` | 响应式布局与视觉样式 |
| `game.js` | 游戏循环、碰撞检测、计分、输入与 Canvas 绘制 |

## 浏览器要求

需要支持 Canvas、Pointer Events 与 `localStorage` 的现代浏览器（Chrome、Edge、Firefox、Safari 等）。
