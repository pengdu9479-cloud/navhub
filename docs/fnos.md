# 在飞牛 fnOS 上部署 NavHub

本文以飞牛 fnOS（x86_64）为例。ARM 机型同样适用，镜像已同时支持 `linux/amd64` 和 `linux/arm64`。

## 前置条件

- 飞牛系统已安装并启动「Docker」应用；
- NAS 与电脑在同一局域网，或已配置好外网访问；
- 端口 `8686` 没有被其他容器占用（可用 `docker ps` 或飞牛的端口面板确认）。

## 方式一：Docker Compose（推荐）

### 1. 准备目录

在飞牛「文件管理」里新建目录，例如：

```text
/vol1/1000/docker/navhub
```

把本项目放进去，二选一：

- **图形界面**：在电脑上把项目打包成 zip，上传到该目录后解压；
- **SSH**：登录 NAS 后执行

```bash
cd /vol1/1000/docker
git clone <你的仓库地址> navhub
```

### 2. 新建 Compose 项目

打开飞牛「Docker」→「Compose」→「新建项目」：

| 项目 | 填写 |
| --- | --- |
| 项目名称 | `navhub` |
| 项目路径 | `/vol1/1000/docker/navhub` |
| Compose 文件 | 使用目录里的 `docker-compose.yml`（或直接粘贴内容） |
| 开机自启 | 建议勾选 |

`docker-compose.yml` 的关键内容：

```yaml
services:
  navhub:
    build: .
    image: navhub:latest
    container_name: navhub
    restart: unless-stopped
    ports:
      - "8686:8686"
    volumes:
      - ./data:/data
    environment:
      TZ: Asia/Shanghai
```

点击启动，等待镜像构建完成（第一次需要下载 Node 基础镜像，视网络情况约 2~5 分钟）。

### 3. 访问并初始化

浏览器打开：

```text
http://飞牛NAS的IP:8686
```

第一次访问会要求设置管理密码，设置完成后即可进入导航首页。之后在任意电脑、手机的浏览器打开同一个地址并登录，看到的是同一份数据。

## 方式二：SSH 命令行

```bash
cd /vol1/1000/docker/navhub
docker compose up -d --build
docker compose logs -f navhub
```

看到日志里出现：

```text
[navhub] v1.0.0 已启动: http://localhost:8686
```

就说明启动成功。

## 方式三：直接使用 GitHub Actions 构建的镜像

把代码推到 GitHub 后，仓库的 **Docker** 工作流会自动构建 `ghcr.io/<用户名>/navhub:latest`。

1. 等 Actions 跑完；
2. 在 GitHub 仓库的 **Packages** 页面把镜像设为 **Public**（公开仓库一般仍需手动改一次可见性）；
3. 修改 `docker-compose.yml`：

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

4. 更新并启动：

```bash
docker compose pull
docker compose up -d
```

如果镜像保持私有，需要在 NAS 上登录：

```bash
echo "你的GitHubPersonalAccessToken" | docker login ghcr.io -u 你的GitHub用户名 --password-stdin
```

## 数据与备份

容器把数据写在 `/data`，对应宿主机目录 `navhub/data/`：

```text
data/
├── navhub.db
├── snapshots/
└── wallpapers/        # 自定义壁纸图片
```

建议：

- 定期把整个 `data/` 目录复制到另一块磁盘或网盘；
- 飞牛自带的存储快照 / 计划任务也可以直接对 `data/` 做快照；
- 应用内也有「立即备份」和每日自动快照，双保险。

## 配置 HTTPS（外网访问时强烈建议）

1. 在飞牛「反向代理」或 Lucky / Nginx Proxy Manager 里新增规则：
   - 域名：`nav.example.com`
   - 目标：`http://127.0.0.1:8686`
   - 申请 Let's Encrypt 证书并开启 HTTPS；
2. 给容器补两个环境变量：

```yaml
environment:
  TZ: Asia/Shanghai
  COOKIE_SECURE: "true"
  TRUST_PROXY: "true"
```

3. 重新 `docker compose up -d`。

注意：不要把 `8686` 端口直接映射到公网；公网只开放反向代理的 443 端口。

## 更新版本

**源码构建方式：**

```bash
cd /vol1/1000/docker/navhub
git pull
docker compose up -d --build
```

**镜像方式：**

```bash
docker compose pull
docker compose up -d
```

数据库会自动迁移，`data/` 不会被动到。升级前建议先点一次「立即备份」。

## 常见问题

### 端口 8686 被占用

改宿主机端口即可，例如 `"18686:8686"`，然后访问 `http://NAS:18686`。

### 容器一直重启

```bash
docker logs --tail 100 navhub
```

常见原因是 `data/` 目录不可写。本项目默认以 root 运行，一般不会有权限问题；如果手动改过目录权限，执行：

```bash
chmod -R 755 /vol1/1000/docker/navhub/data
```

### 天气不显示 / 城市不对

- 天气组件需要 NAS 能访问 `api.open-meteo.com`、`geocoding-api.open-meteo.com` 和 `ipwho.is`；
- 内网无法访问外网时，天气会显示「重试」，不影响书签和壁纸；
- 城市不对的话，到「设置 → 天气」里手动填城市名（如「苏州」）保存即可。

### 图标不显示

- 确认 NAS 能正常访问外网（容器需要抓取网站 favicon）；
- 书签是 `192.168.x.x`、`10.x.x.x` 这类内网地址时，默认被安全策略拦截，给容器加：

```yaml
environment:
  ICON_ALLOW_PRIVATE: "true"
```

- 仍然失败会显示首字母色块，不影响打开网站。

### 忘记登录密码

```bash
cd /vol1/1000/docker/navhub
docker compose stop navhub
mv data/navhub.db data/navhub.db.bak
docker compose start navhub
```

重新打开页面会进入初始化。注意这会清空书签数据，操作前先从备份页导出 JSON 或保留 `data/snapshots/`。

### 手机打不开

- 确认手机和 NAS 在同一局域网；
- 检查飞牛防火墙是否放行了 8686；
- 用 `http://IP:8686` 而不是 `https://`（没有配证书时）。

### 拉取 ghcr.io 镜像失败

- 国内网络访问 ghcr.io 可能不稳定，可配置 Docker 镜像加速，或在能访问的机器上 `docker save` / `docker load`；
- 私有镜像需要先 `docker login ghcr.io`；
- 也可以直接在 NAS 上从源码构建（方式一），不依赖 GitHub。

### 时间显示不对

给容器加 `TZ: Asia/Shanghai`，重启容器。数据库里存的是 UTC，页面会按浏览器时区显示。

## 资源占用

- 空闲内存约 40~60 MB；
- 镜像约 200 MB（Node 运行时 + Express + 前端静态文件）；
- 书签数据、快照都是纯文本，几千条书签通常不到几 MB。
