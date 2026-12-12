# 叶记经营所 · ROAM & CO.

一个人做作品、管开销、记旅途的公开经营档案。书桌放财务账簿，墙板展示项目，档案柜记录里程碑，书架通往书房，墙上地图通往旅途。拖动画面或使用视角按钮可转动工作室，夜间按钮控制场景灯光。工作室和角色由 Meshy 单图转 3D 生成，经 Blender 整理后由 Three.js r187 渲染。支持 WebGPU 和 WebGL 2，无法初始化 3D 时可从手绘画面打开档案。

## 页面入口

| 栏目 | GitHub Pages | 本地预览 |
| --- | --- | --- |
| 工作室首页 | [打开](https://roamzhen.github.io/#now) | [打开](http://127.0.0.1:4173/#now) |
| 项目看板 | [打开](https://roamzhen.github.io/#works) | [打开](http://127.0.0.1:4173/#works) |
| 财务账簿 | [打开](https://roamzhen.github.io/#books) | [打开](http://127.0.0.1:4173/#books) |
| 里程碑 | [打开](https://roamzhen.github.io/#milestones) | [打开](http://127.0.0.1:4173/#milestones) |
| 书房 | [打开](https://roamzhen.github.io/#study) | [打开](http://127.0.0.1:4173/#study) |
| 旅行地图 | [打开](https://roamzhen.github.io/#trips) | [打开](http://127.0.0.1:4173/#trips) |

工作室底栏可收起纸签查看完整场景。顶部和窗台的日夜按钮同步，打开五个栏目可在首页橱窗集章。浏览器仅在本地保存灯光模式和已打开的栏目，禁用本地存储时仍能在当前页面使用。旅行页选择「全部地点」可换一张明信片，财务中的「资金与收入」和「开销」共享账期，旧链接 `#spend` 仍然直达开销页签。

## 启动本地预览

从总控工作区运行以下命令。如果终端已经在网站仓库根目录，从第二行开始即可。

```sh
cd ref-code/roamzhen.github.io
python3 scripts/stage.py --serve
```

看到终端打印预览地址后，在浏览器打开上表的本地链接。保持终端运行，在该终端按 `Ctrl+C` 停止服务。预览只监听本机，并按发布白名单提供文件。

如果 `4173` 已被占用，可以改用下面的端口。栏目链接也要换成同一个端口，保留末尾的 `#works`、`#trips` 等片段。

```sh
python3 scripts/stage.py --serve --port 4180
```

备用端口首页可直接打开。[打开工作室首页](http://127.0.0.1:4180/#now)

GitHub Pages 打包时使用 `python3 scripts/stage.py --previews _site`，需要安装包含 `cwebp` 的 WebP 工具。仅为通过公开校验的项目 PNG 生成阅读版，原图留给放大查看。未启用该选项的本地服务直接显示原图。

## 写里程碑和书房文章

编辑网站仓库外的 `workspace/叶记经营所/公开里程碑.md` 和 `workspace/叶记经营所/公开书房.md`。保留文件中的一级标题。每条从 `## YYYY-MM 类型 标题` 开始，可按空行分段，独立的 `### 小标题` 会排成小节。内容按月份倒序，同月按填写顺序。正文是纯文字，不执行 HTML。两份文件的正文都会公开，请勿放入草稿或私人信息。

里程碑类型可填「阶段目标」「进行中」「已达成」「阶段报告」。要更新一个目标，直接改标题里的类型和正文。书房类型可填「文章」「感悟」。下例只演示格式。

```md
# 公开书房

## 2026-12 文章 标题

第一段正文。

### 小标题

下一段正文。

## 2026-12 感悟 另一则标题

一段感想。
```

保存后使用下面的同一条合入命令。若文件缺失会保留已导入的条目，仅保留一级标题可清空该栏目。书房的「旅途选读」自动引用最新三篇有正文的公开游记。

## 更新公开档案

直接编辑网站仓库外的 `workspace/叶记经营所/公开档案.md`。保存后可以在 Codex 里说「合入叶记公开档案」，也可以从仓库根目录运行下面的命令。加上 `--preview` 可以先看哪些栏目有改动。

```sh
python3 scripts/update_archive.py
```

合入更新仓库的 `life.json`。服务已开启时，刷新本地页面即可查看新内容。GitHub Actions 在 `master` 更新时发布经白名单筛选的文件。

### 项目分类与配图

在项目表的类型前加「现案 · 」或「旧案 · 」。现案代表进行中，优先展示。旧案名称会直接列在下方，点击单条可查看最后记录、存案时的阶段和已验证的结果。没有分类前缀的项目显示在「其他记录」。

同目录的 `项目配图.md` 用 `## 项目名称` 对应项目表。每张公开配图单独写一行 `![图注](项目配图/文件名.png)`。合入会收录文中引用的 JPEG、PNG 和 WebP。

### 旅途详情

项目档案和游记在独立阅读窗口打开。顶部可切换大字，文末可翻到相邻篇目。游记展开「足迹」可查日期和事件。从地图打开时会标出选中的一站。点击图片后可放大，支持滑动和左右方向键换图。Esc 逐层返回。

朋友圈截图只保留审核过的照片区域，以普通配图写入旅途详情。原始 PDF、截图文字、头像、定位栏和私人索引不随站点发布。

继续用 `公开档案.md` 的旅途表写卡片摘要。在同目录的 `旅途详情.md` 里，每条用 `## YYYY-MM 地区` 开头，月份和地区须唯一匹配表格。段落用空行分开。每张照片单独写一行 `![地点｜图注](公开旅途照片/文件名.webp)`。地点与到访事件中的地名完全一致，分隔符用全角竖线。地图选中地点时只展示当地配图。多地游记中未标明地点的照片仅在全文展示。

把已审核、已脱敏的 JPEG、PNG 或 WebP 放进同目录的 `公开旅途照片/`，并在放进去前移除照片中的位置等私人元数据。合入只读取详情中逐张引用的照片。发布包只收录当前公开详情引用的副本。

没有详情的行仍显示摘要。没有 `旅途详情.md` 时，合入保留已有匹配详情。要移除详情，可删除该文件中对应的条目，保留文件本身。

要在地图上标出地点，在该条游记的末尾加一个 `### 到访事件` 小节和下表。日期可用 `YYYY-MM` 或 `YYYY-MM-DD`。坐标填写适合公开的城市或景点坐标。同一地点的多次到访使用相同的地名和坐标，选中图钉后可在右栏切换该地的到访记录。地图只标记摘要状态为「已到访」的记录。

```md
### 到访事件

| 日期 | 地点 | 纬度 | 经度 | 事件 |
| --- | --- | --- | --- | --- |
| 2026-11-12 | 示例地点 | 23.13 | 113.26 | 写一件当天发生的事。 |
```

拖动或用方向键转动地球，滚轮、双指或加减按钮可缩放，「全图」可退回完整地球。点带「+数字」的地名可从附近地点中选择。选中地点会转到对应位置，地球背面的标记会隐藏。地球由站内 Three.js 绘制在 Canvas 上，平面地图用于 3D 加载中和 3D 不可用时。底图使用本地保存的 [Natural Earth 1:50m 陆地数据](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/)，地形取自 [NASA Earth Observatory / GEBCO_08 高程数据](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/topography/gebco_08_rev_elev_5400x2700.tif)（British Oceanographic Data Centre），已缩小至 1024 × 512，用于生成分层地形和浅浮雕。海岸、地形色带、雪峰和海浪按当前视野用矢量路径重绘，山峰符号仅作示意。标记交互参考 [three-globe](https://github.com/vasturiano/three-globe)。

## 渲染与动效

房间和人物共享一套卡通材质。明暗色阶使用世界空间的光向，保留 Meshy 的手绘贴图。场景的颜色与深度共用一次主渲染，后处理画出细轮廓并扩散局部高光。窗光、摇曳的光斑、漂浮的尘粒和飞叶在 3D 场景中绘制。房间离开视口时暂停环境动效，系统的减少动态效果设置会停住环境和人物待机动作。

实现参考 [Three.js WebGPU 后处理指南](https://threejs.org/manual/pages/webgpu-postprocessing.html)、[Three.js BloomNode](https://threejs.org/docs/pages/BloomNode.html) 和 [Guilty Gear Xrd 卡通渲染讲座](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf)。

## 公开字段

项目按设定、样件、内部可玩、公开试玩四个阶段记录。财务和开销按月份保存分类、说明和状态。旅途保存月份、粗粒度地区、计划或已到访状态。合入前核对公开文字，金额、流水和详细行程放在私人底稿。更改后更新日期按上海时间记录。

## 美术资产

- `assets/workshop-diorama.webp` 与移动端版本由内置 ImageGen 生成。Meshy T2.5 从同一张场景图生成带贴图的工作室 GLB。`art/prepare-room.py` 将房间归一到网站使用的原点和尺寸，并整理贴图。入口的三维坐标在 `room.js` 中。`assets/lingnan-sky.webp` 是独立绘制的窗外水粉远景。
- [角色参考图](art/roam-character-reference.webp) 由内置 ImageGen 根据旧站头像和用户提供的画风参考生成。Meshy 使用 T2.5 Smart Topology 和 Meshy 7 贴图，输出带贴图的 GLB。浏览器同时保留旧头像小徽章。
- `art/prepare-operator.py` 可复做 Meshy GLB 的尺寸、贴图整理与后备图渲染。按 `blender -b --factory-startup -P art/prepare-operator.py -- <输入 GLB> <输出 GLB> <后备 PNG>` 运行，输出 PNG 可转为透明 WebP。
- [场景与角色生成提示](art/prompts.md)
- Three.js r187 使用本地固定版本，许可证位于 `assets/vendor/three/LICENSE`。
