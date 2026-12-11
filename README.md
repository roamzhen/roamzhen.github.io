# 叶记经营所 · ROAM & CO.

一个人做作品、管开销、记旅途的公开经营档案。房间里的桌、项目板、抽屉和地图对应财务、项目、开销和旅行。拖动画面或使用视角按钮可转动工作室，夜间按钮控制场景灯光。工作室和角色由 Meshy 单图转 3D 生成，经 Blender 整理后由 Three.js r187 渲染。支持 WebGPU 和 WebGL 2，无法初始化 3D 时可从手绘画面打开档案。

## 更新公开档案

直接编辑网站仓库外的 `workspace/叶记经营所/公开档案.md`。保存后可以在 Codex 里说「合入叶记公开档案」，也可以从仓库根目录运行下面的命令。加上 `--preview` 可以先看哪些栏目有改动。

```sh
python3 scripts/update_archive.py
```

合入更新仓库的 `life.json`。想查看效果时，从仓库根目录启动本地服务，再打开[公开预览](http://127.0.0.1:4173/)。GitHub Actions 在 `master` 更新时发布经白名单筛选的文件。

```sh
python3 scripts/stage.py --serve
```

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
