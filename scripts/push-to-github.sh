#!/usr/bin/env bash
# 把项目推送到 GitHub，并提示后续如何发布 Docker 镜像。
# 用法: ./scripts/push-to-github.sh <GitHub用户名> [仓库名]
set -euo pipefail

cd "$(dirname "$0")/.."

OWNER="${1:-}"
REPO="${2:-navhub}"

if [[ -z "$OWNER" ]]; then
  echo "用法: ./scripts/push-to-github.sh <GitHub用户名> [仓库名]"
  echo "例如: ./scripts/push-to-github.sh zhangsan navhub"
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  echo "未找到 git，请先安装 Git。"
  exit 1
fi

if ! git rev-parse --git-dir >/dev/null 2>&1; then
  git init -b main
fi

git add -A
git commit -m "feat: NavHub 导航坞 v1.0.0" || echo "没有新的改动需要提交"

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  echo "检测到已登录的 GitHub CLI，正在创建仓库并推送…"
  gh repo create "$OWNER/$REPO" --public --source=. --remote=origin --push
  git push origin --tags 2>/dev/null || true
else
  echo "没有检测到 gh CLI，使用普通 git 推送。"
  echo "请先在 https://github.com/new 创建空仓库 $OWNER/$REPO（不要勾选 README / .gitignore）。"
  git remote remove origin >/dev/null 2>&1 || true
  git remote add origin "https://github.com/$OWNER/$REPO.git"
  git push -u origin main
  git push origin --tags 2>/dev/null || true
fi

cat <<EOF

✅ 代码已推送：https://github.com/$OWNER/$REPO

接下来：
1. 打开仓库 Actions 页面，确认 "Docker" 工作流已开始构建镜像；
2. 构建完成后，到仓库右侧 Packages 把 navhub 镜像的可见性改为 Public，
   或者用 GitHub 账号登录 NAS 上的 ghcr.io；
3. 飞牛 NAS 的 compose 改成：
     image: ghcr.io/$(echo "$OWNER" | tr '[:upper:]' '[:lower:]')/$REPO:latest
4. 打版本号可让 Actions 额外构建 v1.0.0 标签：
     git tag v1.0.0 && git push origin v1.0.0
EOF
