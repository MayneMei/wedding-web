# 把婚礼网站部署到自己的 Cloudflare

这份说明把网站从 ChatGPT 建站搬到你们自己的 Cloudflare 账号上。网站代码不用改：同一套代码在 ChatGPT 上照常运行，部署到 Cloudflare 时会自动切换成 Cloudflare 的登录方式。

**费用：** Cloudflare 的免费方案足够一场婚礼使用（每天 10 万次访问、5 GB 数据库）。唯一的开销是域名，在 Cloudflare 买大约每年 10 美元左右，按成本价收费。

**为什么一定要有自己的域名：** 后台 `/admin` 由 Cloudflare Access 保护（你们用邮箱收验证码登录）。Access 只能保护你 Cloudflare 账号里的域名，所以没有域名就没法安全地登录后台。

> 建议在给宾客发邀请之前完成迁移。新网站的邀请链接网址会变，之前发出的旧链接不会自动跳过来。

---

## 第 1 步：注册 Cloudflare 并买域名

1. 在 cloudflare.com 注册一个免费账号。
2. 在后台找到 **Domain Registration（域名注册）**，搜索并购买你们想要的域名，例如 `maggieandmayne.com`。
   - 如果已经在别处买了域名，也可以把它“添加到 Cloudflare”，按提示把域名服务器（nameserver）改成 Cloudflare 的。

## 第 2 步：在电脑上准备代码

需要 Node.js 22 或更新版本。

```bash
git clone https://github.com/MayneMei/wedding-web.git
cd wedding-web
npm ci
npx wrangler login        # 浏览器会打开，登录你的 Cloudflare 账号并授权
```

## 第 3 步：创建数据库

```bash
npx wrangler d1 create wedding
```

命令会打印出一个 `database_id`（一串类似 `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` 的字符），先复制下来。

## 第 4 步：用 Cloudflare Access 保护后台

1. 在 Cloudflare 后台进入 **Zero Trust**。第一次进入会让你：
   - 起一个团队名，它决定你的 **team domain**，形如 `你的团队名.cloudflareaccess.com`，记下来；
   - 选择方案：选 **Free**（免费方案目前最多 50 位用户，你们两个人足够）。可能会要求绑定付款方式，免费方案不会扣费。
2. 进入 **Access → Applications（应用）→ Add an application（添加应用）→ Self-hosted（自托管）**。
3. 应用名称随意，例如“Wedding admin”。在域名（hostname）里添加 **两条**：
   - 域名填你的域名，路径（path）填 `admin`
   - 域名填你的域名，路径填 `api/admin`
4. 添加一条访问规则（policy）：动作选 **Allow**，条件选 **Emails**，填你们两个人的邮箱。
5. 登录方式保持默认的 **One-time PIN**（邮箱验证码）即可。
6. 保存后，在这个应用的详情里找到 **Application Audience (AUD) Tag**，复制下来。

> Cloudflare 的后台界面偶尔会改名或挪位置，如果找不到某个按钮，按上面加粗的名字搜一下就行。

## 第 5 步：填写部署配置

```bash
cp cloudflare.config.example.json cloudflare.config.json
```

用编辑器打开 `cloudflare.config.json`，把每个 `REPLACE…` 换成真实的值：

| 字段 | 填什么 |
| --- | --- |
| `workerName` | 网站在 Cloudflare 里的名字，保持默认也可以 |
| `databaseName` | 第 3 步里起的数据库名，默认 `wedding` |
| `databaseId` | 第 3 步复制的 `database_id` |
| `ownerEmail` | 主管理员的邮箱，用它登录 `/admin`（要和第 4 步规则里的邮箱一致） |
| `accessTeamDomain` | 第 4 步的 team domain，如 `你的团队名.cloudflareaccess.com` |
| `accessAud` | 第 4 步复制的 AUD Tag |
| `customDomain` | 你的域名，如 `maggieandmayne.com` |

这个文件包含你的邮箱，已经被 `.gitignore` 忽略，不会被提交到 GitHub。

## 第 6 步：部署

```bash
npm run cf:deploy
```

脚本会依次：构建网站 → 在 Cloudflare 数据库上建表（执行 `drizzle/` 里的迁移）→ 部署，并把网站绑定到你的域名。

想先检查一遍又不真正部署，可以运行 `npm run cf:deploy -- --dry-run`。

## 第 7 步：登录后台，录入宾客

1. 打开 `https://你的域名/admin`，输入你的邮箱，收验证码登录。
2. 在 **Settings** 里填好婚礼日期、地点等信息；另一位管理员的邮箱填在 **Partner email**（同时记得把这个邮箱加到第 4 步的 Access 规则里）。
3. 在 **Guest list** 里添加宾客或导入 CSV，然后从这里复制新的邀请链接发给大家。

---

## 以后更新网站

改完代码后再运行一次 `npm run cf:deploy` 就行。新的数据库迁移会自动执行。

## 关于旧网站里的数据

新网站的数据库是空的。宾客名单可以从旧后台导出 CSV，再导入新后台。如果旧网站上已经有宾客回复了 RSVP 或上传了照片，需要另外迁移这些数据。

## 安全说明

- 部署到 Cloudflare 后，网站只认 Cloudflare Access 签发、并且经过签名校验的登录凭证，不再信任 ChatGPT 的登录信息，所以别人无法冒充你们进入后台。
- 网站只在你的域名上提供服务，`workers.dev` 免费地址会被关闭，保证 `/admin` 一直在 Access 的保护之下。

---

## 另一种方式：连接 GitHub，自动部署

不想在电脑上跑命令，可以让 Cloudflare 直接从 GitHub 构建：以后每次有代码推到 `main`，网站就会自动更新。

前提：第 1、3、4 步（域名、数据库、Access）已经做好。

1. Cloudflare 后台 → **Workers & Pages → Create（创建）→ Import a repository（导入仓库）**，选 GitHub，按提示授权 Cloudflare 访问这个仓库，然后选 `wedding-web`。
2. 在设置页填写：
   - **Project name（项目名）**：和下面 `CF_WORKER_NAME` 一样
   - **Build command（构建命令）**：`npm run build`
   - **Deploy command（部署命令）**：`node scripts/cloudflare-deploy.mjs --skip-build`
   - **Non-production branch builds（非生产分支构建）**：关闭
3. 展开 **Advanced settings → Build variables（构建变量）**，逐个添加：

| 名称 | 值 |
| --- | --- |
| `CF_WORKER_NAME` | 网站名字，例如 `mm-day-wedding` |
| `CF_D1_NAME` | 数据库名，例如 `wedding` |
| `CF_D1_ID` | 数据库的 `database_id` |
| `WEDDING_OWNER_EMAIL` | 主管理员邮箱 |
| `CF_ACCESS_TEAM_DOMAIN` | team domain，如 `xxx.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | Access 应用的 AUD Tag |
| `CF_CUSTOM_DOMAIN` | 你的域名 |
| `NODE_VERSION` | `22` |

4. 点 **Deploy**。第一次构建大约几分钟；在项目的 **Deployments / Builds** 里能看到进度和日志。

---

## RSVP 确认邮件

客人提交或修改回复后，网站会通过 [Resend](https://resend.com) 自动发一封确认邮件。没有配置时不会发邮件，回复照常保存。

1. 在 resend.com 注册免费账号。
2. **Domains → Add Domain**，填你的域名，按提示把它给出的几条 DNS 记录加到 Cloudflare（页面上如果有自动配置 Cloudflare 的按钮，直接点即可），等状态变成 **Verified**。
3. **API Keys → Create API Key**，权限选 **Sending access**，复制密钥。
4. Cloudflare 后台 → **Workers & Pages** → 你的网站 → **Settings → Variables and Secrets → Add**：类型选 **Secret**，名称填 `RESEND_API_KEY`，值粘贴刚才的密钥，保存并部署。（注意是网站自己的变量，不是 Build variables。）

配好后，在后台右上角点 **Send test email**，会给你自己的登录邮箱发一封样例；发不出去时会直接说明原因。

发件人是 `rsvp@你的域名`，客人点“回复”会写给两位管理员的邮箱。邮件文字可以在后台 **Wedding settings → Website text → Confirmation email** 里改。
