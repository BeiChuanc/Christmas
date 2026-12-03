# Christmas · 极光下的圣诞树

[在线打开](https://beichuanc.github.io/Christmas/)

在极光和飘雪下，星星沿着光带画出一棵可以拖动旋转的圣诞树。点右下角的「播放音乐」可开启音乐盒配乐。

- **拍立得**可导入最多 6 张照片，添加题字、切换胶片色调、挂到树上并导出 PNG。
- **信笺**可揭开火漆、填写祝福、附上照片并导出 PNG。
- **礼盒**可查看节日祝福、写下心愿并放飞天灯。
- **光影**可切换 6 套配色，调节星辉、极光、雪量和旋转速度，也可以重播开场或点亮烟花。
- **纯净**可收起操作按钮，专注欣赏树景。

照片、信笺草稿和光影设置保存在当前浏览器。

## 本地打开和编辑

直接用浏览器打开根目录的 [`index.html`](index.html)。页面可离线打开。

| 路径 | 用途 |
| --- | --- |
| [`src/index.html`](src/index.html) | 页面结构，也可直接在浏览器中打开预览 |
| [`src/styles.css`](src/styles.css) | 界面样式、移动端布局和导航图标定位 |
| [`src/christmas-tree.js`](src/christmas-tree.js) | Canvas 动画、交互、配乐和浏览器存储 |
| [`assets/christmas-studio-icons.webp`](assets/christmas-studio-icons.webp) | 由 imagegenS 生成的透明导航图标合集 |
| [`scripts/build.mjs`](scripts/build.mjs) | 把 HTML、CSS、JavaScript 和图标合并到根目录的 `index.html` |

修改源码后，用 Node.js 运行以下命令即可重新生成 `index.html`，无需安装依赖。

```sh
node scripts/build.mjs
```

## Web 发布

GitHub Pages 从 `main` 分支的根目录发布。修改源码后，运行构建命令，并将重新生成的 `index.html` 和源码一同提交到 `main`。

## 许可证

见 [Apache License 2.0](LICENSE)。
