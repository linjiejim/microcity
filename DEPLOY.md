# 部署

## 公开演示站：GitHub Pages

官方演示站 <https://microcity.linjiejim.com> 是纯静态的，托管在 GitHub Pages（2026-12-01 起，v5 方案 D101）：

| 路径 | 内容 | 构建 |
| --- | --- | --- |
| `/` | 落地页（介绍、视频、实验结果） | `apps/landing` |
| `/app/` | 新版：活的小社会（纯静态，全部在浏览器里算） | `apps/studio`，`MICROCITY_STUDIO_BASE=/app/` |
| `/classic/` | 旧链接的转向页：转到落地页的经典版一节 | `apps/landing/public/classic/` |

经典版需要服务端，不在线上；在本机跑（README 的「五分钟上手」），或者照下面自己架完整的一套。

- 推送到 `main` 后，`.github/workflows/deploy.yml` 跑 `pnpm check`，构建新版和落地页，把新版放进 `app/`、首页复制成 `404.html`，再发布到 Pages，最后检查 `/`、`/app/`、`/classic/` 都返回 200。也可以在 Actions 里手动运行 “Deploy demo site”。
- 工作流只在 `linjiejim/microcity` 里运行；fork 想发布到自己的 Pages，改掉 `build` 任务的 `if`，在 Settings → Pages 里把来源设成 GitHub Actions。
- 域名：DNS 里 `microcity` 是 `CNAME → linjiejim.github.io.`，自定义域名和 HTTPS 在仓库 Settings → Pages 里。
- Pages 不能配响应头，对所有文件都是 `Cache-Control: max-age=600`；新版发布后最多 10 分钟各处都能拿到。
- 回滚：在 Actions 里对旧提交运行一次 “Deploy demo site”，或者在 `main` 上 revert。

只想要新版的话：`MICROCITY_STUDIO_BASE=/ pnpm build:studio`，把 `apps/studio/dist` 放到任何静态托管上即可。

## 自己架完整的一套（含经典版）

一个 Node 进程同时提供接口与三份构建好的前端（D100）：`/` 落地页、`/app/` 新版、`/classic/` 经典版（要用 `/api`）。`pnpm build:site` 一次构建三份；`MICROCITY_STATIC_DIR` 写成 `前缀=目录;…` 就能按路径挂（见 `apps/server/src/static.ts`），`/classic/` 会挂给经典版的构建，落地页里那个转向页用不到。根路径带 `?ws=` 的旧链接会转到 `/classic/`。

用 nginx、systemd 或别的进程管理器也行，要点只有三个：`MICROCITY_PUBLIC=1`、提供构建好的前端、`data/` 留在服务器上。

| 项 | 值 |
| --- | --- |
| 进程 | PM2 `microcity`（`ecosystem.config.cjs`），`node --import tsx apps/server/src/main.ts` |
| 端口 | `18908`（只听 127.0.0.1，由反向代理对外；被占用就改 `ecosystem.config.cjs` 里的 `MICROCITY_PORT`） |
| 目录 | 仓库克隆所在的目录（`ecosystem.config.cjs` 用自身所在目录作工作目录） |
| 数据 | 仓库目录下的 `data/`（已 gitignore；`git reset --hard` 不会动它） |
| 密钥 | 服务器上的 `.env.local`（不进仓库）；没有密钥也能跑，只是建镇对话、报告、独白退回模板 |

### 公开模式（`MICROCITY_PUBLIC=1`）

访客能做的：看实验广场、猜、用规则模式重跑精选实验、复制并修改、建镇、观察、复盘。

限制（都可用环境变量调整，见 `apps/server/src/config.ts`）：

- 只开放规则模式；Jev 的结果是预先跑好、写在实验广场卡片里的。
- 每个实验最多 10 个随机种子；同时在跑的实验最多 2 个。
- 每个 IP 每小时：实验 10 次、运行 20 次、模型调用 30 次。
- 模型调用走总预算 `MICROCITY_GLOBAL_BUDGET`，用完自动退回模板。
- 在线运行不自动生成对话台词（避免访客把预算烧光）。
- 闲置 15 分钟的运行存快照后从内存卸下；访客的实验与运行 48 小时后清理，精选实验保留。

### 第一次上线

需要 Node 22、pnpm、PM2 和一个反向代理（下面用 Caddy）。

1. 克隆仓库，装依赖、构建、启动：

   ```bash
   git clone https://github.com/linjiejim/microcity.git && cd microcity
   pnpm install --frozen-lockfile
   pnpm build:site
   pm2 start ecosystem.config.cjs && pm2 save
   curl -s localhost:18908/api/health
   ```

   有的主机会忽略 esbuild 的安装脚本，启动报 esbuild 相关的错时，补一句 `pnpm rebuild esbuild`。

2. 可选：在仓库目录放一份只含 `OPENROUTER_API_KEY` 的 `.env.local`（权限 600）。额度在 OpenRouter 那边给这个密钥设上限。
3. 反向代理，例如在 Caddyfile 里加：

   ```
   microcity.example.com {
   	encode zstd gzip
   	reverse_proxy 127.0.0.1:18908
   }
   ```

4. 域名加一条 A 记录指向服务器。

推送即部署：2026-12-01 以前官方演示站就是这样架的，`.github/workflows/deploy.yml` 在那之前的版本（`git log -- .github/workflows/deploy.yml`）是现成的 SSH 部署流程，可以照着改。

### 日常

- 日志：`pm2 logs microcity`，或看 `logs/`。
- 数据库 schema 升级（`SCHEMA_VERSION`）：预发布阶段不做迁移——停进程、删掉 `data/`、重启即可；精选实验会在访客点击时按需重跑。
- 回滚：`git reset --hard <上一个提交> && pnpm build:site && pm2 restart microcity --update-env`。
