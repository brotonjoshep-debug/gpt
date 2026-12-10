# gpt：Express 登录认证示例

一个最小可运行的用户注册、登录和受保护接口示例，使用 Node.js、Express、SQLite、bcrypt 和 JWT。

## 组件

- `src/server.js`：HTTP 服务、注册/登录路由和认证中间件。
- `src/db.js`：SQLite 数据库初始化及用户查询。
- `bcryptjs`：对密码进行哈希，数据库不保存明文密码。
- `jsonwebtoken`：签发和验证短期访问令牌。
- `helmet`：设置常见 HTTP 安全响应头。
- `.env`：本地配置 JWT 密钥和端口；不提交到 Git。

## 请求流程

1. `POST /api/auth/register` 接收邮箱和密码，将邮箱规范化，对密码做 bcrypt 哈希后写入 SQLite，并返回访问令牌。
2. `POST /api/auth/login` 按规范化邮箱查用户，用 bcrypt 比较密码；匹配后签发 JWT。
3. 客户端在受保护请求中发送 `Authorization: Bearer <token>`。
4. `requireAuth` 验证签名、有效期和 token 类型，将用户 ID 放入请求上下文。
5. `GET /api/me` 使用上下文中的 ID 查询用户资料，返回 ID 和邮箱，不返回密码哈希。

## 凭据与令牌

- 密码只在注册/登录请求中短暂传输；服务端用 bcrypt（cost 12）哈希后保存，永不回传密码或哈希。
- `JWT_SECRET` 必须由运行者提供，至少 32 个字符；缺失或过短时服务拒绝启动。不要把真实密钥提交到仓库。
- JWT 用 HS256 签名，包含 `sub`（用户 ID）及 `typ: access`，有效期 15 分钟。它是 bearer token，任何拿到它的人都能在有效期内使用，因此应通过 HTTPS 传输并避免写入日志。
- 示例把 token 返回给调用方，由调用方在内存中保存并放入 Authorization header。生产网页应用可考虑使用 `HttpOnly; Secure; SameSite` Cookie，并配合 CSRF 防护。
- 此示例没有 refresh token、密码重置、邮箱验证、限流或账户锁定流程，适合学习和本地演示，不应直接作为生产认证系统。

## 运行

需要 Node.js 20.19+ 或 22.12+（better-sqlite3 原生模块要求）。

```sh
npm install
cp .env.example .env
# 把 .env 中的 JWT_SECRET 替换为随机生成的长密钥
npm start
```

生成一个密钥的示例：

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## 调用示例

注册：

```sh
curl -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"a-long-demo-password"}'
```

登录：

```sh
curl -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"a-long-demo-password"}'
```

把响应里的 token 代入下面的 `<token>`：

```sh
curl http://localhost:3000/api/me -H 'Authorization: Bearer <token>'
```

成功响应包含 `user.id` 和 `user.email`。SQLite 文件默认保存在 `data/auth.sqlite`，该目录已加入 `.gitignore`。
