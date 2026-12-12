# 导航坞 NavHub

> 自托管的「常用网页导航 + 浏览器书签备份中心」。跑在飞牛 NAS 的 Docker 里，电脑、手机、平板浏览器随时打开同一个地址，就能看到自己的常用网站和所有书签。

![首页](docs/screenshots/home.png)

## 这个项目解决什么

- 换电脑、换浏览器，收藏夹总是对不上；
- 想快速打开常用网站，不想每次翻收藏夹；
- 浏览器导出的书签文件散落各处，没有统一备份和版本记录；
- 数据放在别人的云服务里不放心。

NavHub 用一个 Docker 容器把「导航首页 + 书签管理 + 导入导出 + 快照备份」放在一起，数据全部保存在你自己 NAS 的 `data/` 目录里。

## 功能

**导航首页**

- 图标卡片式布局，按分组筛选，支持标题 / 网址 / 标签搜索；
- 置顶常用网站，记录打开次数和最近打开时间；
- 自动抓取网站 favicon（服务端代理并缓存 7 天），失败时显示首字母图标。

**网页搜索**

- 首页搜索栏支持 Google / 百度 / Bing 一键切换，默认百度，选择会记忆在当前浏览器；
- 输入关键词后回车或点「搜索」，在新标签页打开结果；
- 与书签筛选框互不影响。

**天气与桌面**

- 首页天气小组件：实时温度、体感、湿度、风速和未来 3 天预报；
- 首次打开自动按公网 IP 定位城市，也可在设置里手动改成任意城市；
- 6 套内置壁纸 + 自定义图片上传，卡片、侧栏和弹窗自动变成磨砂玻璃，接近 macOS 桌面的观感；
- 深色壁纸下页面标题自动转为浅色，保证可读性。

**书签管理**

- 无限层级分组、标签、备注、置顶；
- 批量导入浏览器书签后自动按原目录结构建分组；
- 添加书签时粘贴网址会自动读取网页标题，不用手动复制；
- 响应式界面，手机浏览器同样好用，支持深色模式；
- 书签可以点星标收藏，首页和「书签管理」都能一键只看收藏。

**网页收藏**

- 独立的「收藏」页面，专门收文章、教程和工具单页；
- 每张收藏卡显示标题、域名、备注摘要、标签和收藏时间，按分组排列；
- 支持搜索、置顶、取消收藏、编辑和删除；
- 在导航页点书签的星标即可收进来，也可以点「收藏网页」直接添加。

**导入 / 导出 / 备份**

- 导入 Chrome、Edge、Firefox、Safari 导出的 HTML 书签文件；
- 合并去重（默认）或覆盖导入两种模式；
- 导出 HTML（可直接再导回浏览器）和 JSON（保留分组、标签、备注、点击次数）；
- 每次导入、恢复前自动生成快照，另有每天一次的自动快照，最多保留 30 份；
- 快照可下载、可一键恢复（恢复前还会再备份一次）。

**安全**

- 单管理员密码登录，scrypt 加盐哈希，登录状态保持 30 天；
- HttpOnly + SameSite Cookie、写操作同源校验、登录失败限流；
- 严格 CSP、禁止 iframe 嵌入；
- 图标代理限制私网地址（防止 SSRF），需要时可开关。

## 界面预览

| 书签管理 | 备份与快照 |
| --- | --- |
| ![书签管理](docs/screenshots/manage.png) | ![备份](docs/screenshots/backup.png) |

| 网页收藏 | 登录页 |
| --- | --- |
| ![网页收藏](docs/screenshots/favorites.png) | ![登录页](docs/screenshots/login.png) |

| 深色模式 | 手机端 |
| --- | --- |
| ![深色模式](docs/screenshots/home-dark.png) | ![手机端](docs/screenshots/home-mobile.png) |

## 快速开始

### 方式一：在电脑 / NAS 上从源码构建（现在就能用）

```bash
git clone <你的仓库地址> navhub
cd navhub
docker compose up -d --build
```

打开 `http://NAS的IP:8686`，第一次访问会引导设置管理密码。

> 没有 Docker 也可以在本地直接跑：`npm install && npm run build && npm start`。

### 方式二：使用 GitHub Actions 构建好的镜像（推送到 GitHub 之后）

仓库里的 `.github/workflows/docker.yml` 会在推送到 `main` 或打 `v*.*.*` 标签时自动构建 `linux/amd64` 和 `linux/arm64` 镜像并推送到 GHCR。

1. 把代码推送到 GitHub（见下文「发布到 GitHub」）；
2. 等 Actions 里的 **Docker** 工作流跑完；
3. 在仓库的 **Packages** 页面把 `navhub` 镜像设为 **Public**（或让 NAS 登录 ghcr.io）；
4. 把 `docker-compose.yml` 里的 `build: .` 换成：

```yaml
services:
  navhub:
    image: ghcr.io/你的用户名/navhub:latest
    container_name: navhub
    restart: unless-stopped
    ports:
      - "8686:8686"
    volumes:
      - ./data:/data
    environment:
      TZ: Asia/Shanghai
```

然后 `docker compose pull && docker compose up -d`。

## 飞牛 fnOS 部署

详细步骤和常见问题见 [docs/fnos.md](docs/fnos.md)，核心流程：

1. 在飞牛「文件管理」里建一个目录，例如 `/vol1/1000/docker/navhub`；
2. 把本项目文件放进去（可以直接在 NAS 上用 `git clone`，或把压缩包解压到该目录）；
3. 打开飞牛「Docker」→「Compose」→「新建项目」，项目路径选择这个目录，Compose 内容使用仓库里的 `docker-compose.yml`；
4. 端口映射 `8686:8686`，数据卷 `./data:/data`；
5. 启动后浏览器访问 `http://飞牛IP:8686`，设置密码即可。

如果只想用命令行：

```bash
cd /vol1/1000/docker/navhub
docker compose up -d --build
docker compose logs -f navhub
```

## 使用说明

### 从浏览器导入书签

1. 先在浏览器里导出书签：
   - **Chrome / Edge**：书签管理器（`Ctrl/Cmd + Shift + O`）→ 右上角 `⋮` → 导出书签；
   - **Firefox**：书签 → 管理书签 → 导入和备份 → 导出书签到 HTML；
   - **Safari**：文件 → 导出 → 书签。
2. 打开 NavHub 的「备份」页，选择文件，选择「合并去重」或「覆盖导入」，点击开始导入；
3. 导入完成后回到首页就能看到，分组会按原书签目录自动建立。

### 导出和恢复

- **导出浏览器书签**：生成标准 Netscape 书签 HTML，任何浏览器都能再导入；
- **导出完整备份**：JSON 格式，包含分组、标签、备注、点击记录；
- **快照恢复**：备份页下方「快照历史」里点恢复图标，恢复前会自动再存一份当前状态。

### 内网 / 外网双地址

如果同一个服务既有内网地址，又有 Lucky 反向代理出来的外网域名，可以在编辑书签时填写 **外网地址**：

- 在局域网打开导航坞时，卡片自动使用内网地址；
- 通过外网域名打开导航坞时，自动使用外网地址；
- 首页右上角可以手动切换「自动 / 内网 / 外网」，方便调试或临时访问；
- 外网地址留空时，始终使用主网址。

例如：

| 书签 | 内网地址 | 外网地址 |
| --- | --- | --- |
| 飞牛音乐 | `http://192.168.1.10:5666/music/` | `https://nas.example.com:5667/music/` |
| EasyNVR | `http://192.168.1.10:10000/cloud/` | `http://ys.example.com:10000/cloud/` |

### 自动填写网页标题

- 在「添加书签」里粘贴网址，离开输入框或直接保存时，会自动请求网页的 `<title>` 并填入标题；
- 标题已被手动修改时不会覆盖；抓取失败就留空，保存时仍会以域名兜底；
- 出于安全考虑，内网地址（192.168.x.x 等）默认不抓取标题；如需开启，在容器环境变量里设置 `ICON_ALLOW_PRIVATE=true`。

### 网页收藏

- 左侧导航「收藏」进入网页收藏页；
- 在导航页给书签点星标，就会出现在这里；也可以在收藏页点右上角「收藏网页」直接添加；
- 卡片上的按钮可以取消收藏、置顶、编辑或删除，点卡片本身在新标签页打开；
- 备注会作为摘要显示，支持多行，最多 4000 字。

### 星标收藏

- 在首页书签卡片上悬停，点星标按钮即可收藏/取消；
- 也可以编辑书签，打开「星标收藏」开关；
- 首页分组筛选里的「收藏」、书签管理左侧的「收藏」，都只显示星标过的书签；
- 星标和「置顶」互不影响：置顶用于排前面，星标用于单独归类。

### 使用网页搜索

首页顶部的搜索栏可以切换 Google / 百度 / Bing：

- 点引擎名称切换，选择记录在浏览器本地；
- 输入关键词按 Enter，或点「搜索」，在新标签页打开结果；
- 下面的「搜索标题、网址或标签」仍然只筛选本地书签。

### 更换壁纸 / 设置天气城市

- 首页右上角「壁纸」可以选内置壁纸（索诺玛、深海、暮色、林间、暖沙、午夜）或上传自己的图片，支持 JPG / PNG / WebP，最大 8MB；
- 壁纸保存在 `data/wallpapers/`，换回内置壁纸时旧文件会自动清理；
- 天气城市在「设置 → 天气」里修改，支持中文城市名；第一次打开天气时会按公网 IP 自动识别；
- 天气数据来自 Open-Meteo，需要 NAS 能访问外网，失败时会显示重试按钮。

### 图标显示不出来

- 首次打开某个书签时，服务端会去抓取 `favicon.ico`，需要容器能访问外网；
- 如果书签是局域网地址（如 `192.168.1.10`），默认会被安全策略拦截，给容器加环境变量 `ICON_ALLOW_PRIVATE=true` 即可；
- 抓取失败会退化成首字母色块，不影响使用。

### 忘记密码

密码只存在 `data/navhub.db` 里：

```bash
docker compose stop navhub
# 建议先备份整个 data 目录
mv data/navhub.db data/navhub.db.bak
docker compose start navhub
```

重新访问会回到初始化页面。注意这会清空书签数据，请先导出或保留快照文件。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `8686` | 容器监听端口 |
| `DATA_DIR` | `/data` | 数据目录（数据库 + 快照） |
| `SITE_TITLE` | `导航坞` | 首次初始化时的站点名称 |
| `ADMIN_PASSWORD` | 空 | 设置后首次启动直接创建管理员，跳过初始化页面 |
| `COOKIE_SECURE` | `false` | 通过 HTTPS 访问时设为 `true` |
| `TRUST_PROXY` | `false` | 在反向代理后面时设为 `true`（用于正确识别客户端 IP） |
| `ICON_ALLOW_PRIVATE` | `false` | 允许图标代理访问内网地址 |
| `TZ` | 系统时区 | 建议 `Asia/Shanghai` |

## 数据目录

```text
data/
├── navhub.db          # SQLite 数据库（书签、分组、设置）
├── navhub.db-wal      # WAL 日志，运行时会存在
├── snapshots/         # 自动 / 手动快照（JSON）
└── wallpapers/        # 上传的自定义壁纸
```

备份时整个 `data/` 目录一起复制即可。也可以交给飞牛的存储快照、Rsync 或网盘同步。

## 反向代理与公网访问

NavHub 默认只适合局域网使用。如果需要在外网访问：

1. 用飞牛反向代理、Lucky、Nginx Proxy Manager 等配置 HTTPS 域名；
2. 容器加 `COOKIE_SECURE=true`、`TRUST_PROXY=true`；
3. 务必使用强密码，并避免把 `8686` 端口直接暴露到公网；
4. 后续版本会加入 TOTP 两步验证、访问日志等。

## 发布到 GitHub

项目已经初始化好 Git 仓库和 GitHub Actions，本地提交后执行：

```bash
./scripts/push-to-github.sh <你的GitHub用户名> navhub
```

脚本会：

- 如果没有 `.git` 就自动初始化并提交；
- 有 `gh` CLI 且已登录时，直接创建公开仓库并推送；
- 否则提示你先在网页上建空仓库，再 `git push`。

推送后 Actions 会自动构建多架构镜像。给仓库打标签还能生成版本镜像：

```bash
git tag v1.0.0
git push origin v1.0.0
```

## 开发

```bash
npm install

# 后端（http://localhost:8686）
npm run dev

# 前端热更新（http://localhost:5173，自动代理 /api 到 8686）
npm run dev:web

npm run typecheck   # TypeScript 类型检查
npm test            # 单元测试 + 接口端到端测试（21 项）
npm run build       # 构建前端到 dist/
npm start           # 生产模式启动
```

技术栈：Node.js 22+（内置 `node:sqlite`，无原生编译依赖）、Express 5、React 19、Vite、TypeScript。前端零 UI 框架依赖，样式为手写 CSS。

### 目录结构

```text
server/              Express 后端
├── index.js         入口、静态资源、安全头、定时任务
├── db.js            SQLite 初始化与迁移
├── auth.js          密码哈希、会话、限流
├── backup.js        快照、导入、恢复
├── bookmarkHtml.js  浏览器书签 HTML 解析与生成
├── seed.js          首次初始化的示例数据
└── routes/          auth / data / backup / icons
web/                 React 前端
tests/               node:test 测试（含 Chrome 导出书签样例）
docs/                部署文档与截图
```

## 接口

所有接口都在 `/api` 下，需要登录（`/api/status`、`/api/health`、`/api/setup`、`/api/login` 除外）。主要接口：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/state` | 一次性获取分组、书签、统计 |
| POST/PATCH/DELETE | `/api/bookmarks[/:id]` | 书签增删改 |
| POST/PATCH/DELETE | `/api/folders[/:id]` | 分组增删改 |
| POST | `/api/import` | 导入 HTML / JSON |
| GET | `/api/export/html`、`/api/export/json` | 导出 |
| GET/POST/DELETE | `/api/snapshots[/:id]` | 快照列表、创建、删除 |
| POST | `/api/snapshots/:id/restore` | 从快照恢复 |
| GET | `/api/icon?url=` | favicon 代理 |

## 后续计划

- [ ] 浏览器扩展，一键收藏当前页面
- [ ] 书签失效检测与批量清理
- [ ] 网站缩略图 / 自定义图标上传
- [ ] TOTP 两步验证与访问日志
- [ ] 多用户与只读分享链接
- [ ] 从 Raindrop / Pocket / 浏览器同步 API 导入

## License

[MIT](LICENSE)
