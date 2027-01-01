# York's Notes

基于 [AstroPaper](https://github.com/satnaing/astro-paper) 构建的个人博客与生活杂记站点，部署于 Cloudflare Workers。

线上地址：[https://yorkzhou.blog/](https://yorkzhou.blog/)

## 定制特性

- **全站方格纸与线条美学**：贯穿页眉、正文与页脚的细线边框、方格底纹及宽屏手账风线条简笔画，支持浅色 / 深色模式自适应。
- **乐谱（`/scores`）**：使用 [alphaTab](https://alphatab.net/) 按需渲染 Guitar Pro 源文件。点谱面查看完整乐谱，支持切换显示音轨、变速试听、跟随播放高亮和原文件下载。渲染字体和合成音色由 Vite 插件复制到 `public/_alphatab/`，无需手动提交。
- **写作概览与类型占比轴**：自动统计文章数、总字数、预计阅读时长、标签分布，并以低饱和度彩色比例条展示各类型（日常、行旅、思考、技术）占比。
- **足迹地图（`/map`）**：中国地图默认按初次到访年份着色，也可切换到到访次数，并按年份回放。每条旅行记录计一次到访，同年重游也会累计。切换到「世界地图」可拖动和缩放地球，点击城市标记查看到访历史与文章。地球使用 [Natural Earth 矢量数据](https://github.com/topojson/world-atlas)，随站点构建，切换时按需加载。
- **摄影展厅（`/gallery`）**：线框画册陈列与全屏灯箱预览，记录拍摄地点、时间与相机焦段等 EXIF 参数；同一目录下的多张照片只需在封面照片的同名 `.md` 里写 `series`（主题名）、`seriesDescription` 和 `cover: true`，同目录其他照片会自动归入该主题，点开后以扇形抽牌轮盘翻看同组照片。
- **访客统计与留言板**：页脚集成 Vercount 访问计数，About 页面集成基于 GitHub Discussions 的 Giscus 访客留言板。

## 常用目录

```text
├── public/
│   └── geo/                 # 中国地级市 GeoJSON 数据
├── src/
│   ├── content/
│   │   ├── scores/          # 乐谱源文件与同名 JSON 元数据
│   │   ├── gallery/         # 展厅照片（地点/YYYY.MM.DD/照片.jpg，同名 .md 写标题和描述）
│   │   ├── pages/about.md   # 关于我页面内容
│   │   └── posts/           # 博客文章（_template.md 为写作模板）
│   └── data/
│       ├── categories.ts    # 文章分类与配色配置
│       ├── footprints.ts    # 足迹城市与旅行计划清单
│       └── gallery.ts       # 展厅照片读取（自动解析目录日期、EXIF 与同名 .md）
├── astro-paper.config.ts    # 站点基础配置
└── wrangler.jsonc           # Cloudflare Workers 部署配置
```

## 常用命令

```bash
npm install        # 安装依赖
npm run dev        # 启动本地预览 (http://localhost:4321)
npm run build      # 类型检查、构建静态站点并生成 Pagefind 搜索索引
npm run preview    # 本地预览构建产物
```

## 本地内容管理面板（仅开发模式）

运行 `npm run dev` 后打开 `http://localhost:4321/admin`：

- **上传照片**：拖入照片后自动读取 EXIF（相机参数、拍摄时间），填写地点、标题、描述即可保存到 `src/content/gallery/地点/日期/`，同时生成同名 `.md`，并支持可选明信片背面。
- **写文章**：可视化新建或编辑 Markdown 文章，自动写入分类目录、文件名和 frontmatter。
- **地图管理**：点击地图添加足迹，点击已到访的区域编辑历次年份与备注，保存到 `src/data/footprints.ts`。北京、天津、上海、香港、澳门各自合并为一个区域。重庆主城九区共用一份到访历史，其他区县独立记录。
- **乐谱管理**：打开 [本地乐谱管理](http://localhost:4321/admin#scores)，选择或拖入 `.gp`、`.gpx`、`.gp5`、`.gp4` 或 `.gp3` 文件（单个不超过 20 MB）。确认曲名、日期和预览音轨后保存。每次保存都会新增一首乐谱，部署后会公开完整源文件及其中的素材。移除操作会删除站内保存的副本与同名 JSON。
- 面板只存在本地开发服务器中（生产构建会返回 404，接口也不随构建发布）；保存只写入本地文件，不会自动 `git commit` / `push`。

## 致谢与协议

本项目基于 [Sat Naing](https://satnaing.dev) 开源的 [AstroPaper](https://github.com/satnaing/astro-paper) 主题进行二次定制，遵循 [MIT License](LICENSE)。
