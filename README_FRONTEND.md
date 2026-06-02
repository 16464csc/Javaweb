# MyFront 前端项目说明文档（详细版）

`MyFront` 是一个**纯静态前端**项目（HTML + 原生 JavaScript + CSS），用于对接后端（如 `NowSpringBoot1`）提供的学生管理与登录鉴权 REST API。

特点：

- 无构建工具：不依赖 Webpack / Vite / React / Vue。
- 浏览器直接运行：页面通过 `<script src>` 引入业务脚本。
- UI 使用 Bootstrap5：项目内置 `css/bootstrap*.css` 与 `js/bootstrap*.js` 资源。

---

## 目录

- [1. 快速开始（本地运行）](#1-快速开始本地运行)
- [2. 项目结构](#2-项目结构)
- [3. 页面说明（pages/）](#3-页面说明pages)
- [4. 脚本说明（js/）](#4-脚本说明js)
- [5. 与后端的接口约定（API）](#5-与后端的接口约定api)
- [6. 本地存储约定（localStorage）](#6-本地存储约定localstorage)
- [7. 常见问题（FAQ）](#7-常见问题faq)
- [8. 扩展建议](#8-扩展建议)

---

## 1. 快速开始（本地运行）

### 1.1 前置条件

1. 启动后端服务（例如 `NowSpringBoot1`），并确保：
   - 后端可访问：`http://localhost:8084`
   - 已开启 CORS（跨域），允许前端页面所在域名访问
2. 本项目前端是静态资源，推荐使用**静态服务器**方式打开（避免 `file://` 带来的跳转/跨域限制）。

### 1.2 运行方式（任选一种）

- IntelliJ IDEA / WebStorm：直接对 `pages/index.html` 选择 **Open in Browser**。
- VS Code：使用 Live Server 插件，打开 `pages/index.html`。
- 任何静态服务器都可以（nginx、http-server、IIS 等）。

> 建议从 `pages/index.html` 进入，它会根据是否存在 token 自动跳转。

---

## 2. 项目结构

实际目录结构如下（以仓库为准）：

```text
MyFront/
├── css/                   # Bootstrap5 样式（本地文件）
├── js/
│   ├── api.js             # 【核心】Fetch 封装 + X-Token 注入 + 响应解析（兼容文本/JSON）
│   ├── login.js           # 【业务】登录页逻辑：登录、保存 token、跳转
│   ├── students.js        # 【业务】学生页逻辑：鉴权守卫、探活、查询、新增、详情、退出
│   └── app.js             # 【Deprecated】旧版聚合脚本，当前页面未引用（仅保留历史）
└── pages/
    ├── index.html         # 入口：检查 token 并跳转 login/students
    ├── login.html         # 登录页：提交学号+姓名
    └── students.html      # 受保护页：学生管理
```

说明：旧 README 中提到的 `API_Documentation.md` **在当前仓库中不存在**；接口约定请以本文第 5 节为准（由前端实际调用反推）。

---

## 3. 页面说明（pages/）

### 3.1 `pages/index.html`（入口/路由页）

用途：

- 页面加载时读取 `localStorage.student_token`，并自动跳转：
  - 有 token → `./students.html`
  - 无 token → `./login.html`

关键点：

- 使用 `window.location.replace(...)`，不会在历史记录中留下中间页。
- 页面上提供了两个按钮，便于调试时手动进入登录/学生页面。

### 3.2 `pages/login.html`（登录页）

用途：

- 输入 `stuCode` 与 `stuName`，调用后端登录接口换取 token。

依赖脚本：

- `../js/api.js`
- `../js/login.js`

关键 DOM：

- 表单：`#loginForm`
- 输入框：`#stuCode`、`#stuName`
- 状态栏：`#status`

### 3.3 `pages/students.html`（受保护的学生管理页）

用途：

- 页面加载即进行“登录态校验”（token guard）：没有 token 直接提示并跳转回登录页。
- 提供：
  - 探活 `/rest/my/hello`
  - 新增学生
  - 查询学生列表（支持按 name 包含、code 精确）
  - 查看某个学生详情
  - 退出登录（清除本地 token）

依赖脚本：

- `../js/api.js`
- `../js/students.js`

关键 DOM（便于二次开发）：

- token 展示：`#tokenText`
- 退出按钮：`#logoutBtn`
- 探活按钮：`#helloBtn`
- 新增表单：`#addStudentForm`（`stuCode/stuName/stuAge`）
- 过滤查询表单：`#filterForm`（`#filterName`、`#filterCode`）
- 列表表格：`#studentTable`
- 详情卡片：`#detailCard`、`#detailJson`、`#closeDetailBtn`

---

## 4. 脚本说明（js/）

### 4.1 `js/api.js`（API 通讯层封装）

全局暴露：`window.Api`

核心能力：

- `BASE_URL = "http://localhost:8084"`
- 自动附加鉴权 Header：如果本地存在 token，则在每次请求头中注入 `X-Token: <token>`
- 自动解析响应：
  - `Content-Type: application/json` → `response.json()`
  - 其他 → `response.text()`
- 统一 envelope 兼容：
  - 标准返回：`{ success: boolean, message: string, data: any }`
  - 若后端直接返回纯文本（例如 `hello`），前端会包装成：`{ success: true, message: "", data: <text> }`

对外函数（常用）：

- `Api.hello()` → `GET /rest/my/hello`
- `Api.login(stuCode, stuName)` → `POST /rest/my/login`
- `Api.addStudent(student)` → `POST /rest/my/addStudent`
- `Api.listStudents({name, code})` → `GET /rest/my/students?name=&code=`
- `Api.getStudentDetail(stuCode)` → `GET /rest/my/students/{stuCode}`

### 4.2 `js/login.js`（登录页逻辑）

流程：

1. 页面加载时如果已存在 `student_token`，直接跳转 `students.html`（避免重复登录）。
2. 提交表单后调用 `Api.login(...)`。
3. 登录成功后写入本地存储：
   - `student_token`：接口返回的 token
   - `student_info`：接口返回的 student（如存在）
4. 跳转到 `students.html`。

### 4.3 `js/students.js`（学生管理页逻辑）

关键机制：

- **Auth Guard**：`DOMContentLoaded` 时检查 token；没有 token → `alert` + 跳回登录页。
- **safeCall**：对 API 调用进行统一包装；当检测到“未登录 / token / 401 / 403”等错误提示时，会：
  1) 清理本地认证信息
  2) 提示用户重新登录
  3) 跳转 `login.html`

功能点：

- `探活`：调用 `Api.hello()` 并展示返回值
- `查询`：调用 `Api.listStudents(...)` 并渲染表格
- `新增`：调用 `Api.addStudent(...)`，成功后自动刷新列表
- `详情`：表格按钮事件委托（`data-action=detail`），调用 `Api.getStudentDetail(stuCode)` 并展示 JSON
- `退出`：清空 token 并跳转登录页

### 4.4 `js/app.js`（Deprecated）

该文件属于早期版本聚合脚本（同时包含登录/查询等逻辑）。**当前 `pages/*.html` 未引用它**，实际运行不依赖该文件。

建议：如果你确认不再需要，可在后续迭代中删除/归档，避免误用。

---

## 5. 与后端的接口约定（API）

> 说明：以下 API 由前端代码中的实际调用路径整理得到。后端若有差异，请以后端实现为准，并同步修改 `js/api.js`。

### 5.1 基础信息

- Base URL：`http://localhost:8084`
- 统一前缀：`/rest/my`
- 鉴权 Header（已由 `api.js` 自动添加）：

```text
X-Token: <student_token>
```

### 5.2 响应格式（推荐）

推荐后端统一返回 envelope：

```json
{ "success": true, "message": "", "data": {} }
```

但前端也兼容纯文本响应（例如探活接口）。

### 5.3 接口清单

1) 探活

- `GET /rest/my/hello`
- 返回：字符串或 envelope（前端最终使用 `env.data` 展示）

2) 登录

- `POST /rest/my/login`
- 请求体：

```json
{ "stuCode": "1001", "stuName": "张三" }
```

- 返回（示例）：

```json
{
  "success": true,
  "message": "登录成功",
  "data": {
    "token": "xxxxx",
    "student": { "stuCode": "1001", "stuName": "张三", "stuAge": 20 }
  }
}
```

3) 新增学生（需要登录）

- `POST /rest/my/addStudent`
- Header：`X-Token`
- 请求体：

```json
{ "stuCode": "1003", "stuName": "王五", "stuAge": 20 }
```

4) 学生列表（需要登录）

- `GET /rest/my/students?name=<包含匹配>&code=<精确匹配>`
- Header：`X-Token`
- 返回：数组（推荐）或单对象（前端会自动 normalize 成数组）

5) 学生详情（需要登录）

- `GET /rest/my/students/{stuCode}`
- Header：`X-Token`

---

## 6. 本地存储约定（localStorage）

项目使用 `localStorage` 持久化登录态：

- `student_token`：登录 token（字符串）
- `student_info`：登录接口返回的 student 信息（JSON 字符串，可为 `null`）

清除方式：

- `students.html` 点击“退出登录”
- 或开发者工具 Application/Storage 中手动清除

---

## 7. 常见问题（FAQ）

### 7.1 直接用 `file://` 打开页面后，跳转或请求失败

原因：浏览器对 `file://` 下的跳转、跨域请求、缓存策略更严格。

解决：使用静态服务器方式打开（IDE Open in Browser / Live Server）。

### 7.2 控制台报 CORS 错误

原因：后端未开启跨域，或允许的 Origin 不包含你的前端地址。

解决：在后端配置 CORS；或将前端以固定地址（例如 `http://127.0.0.1:5500`）启动并加入允许列表。

### 7.3 一进入 `students.html` 就被踢回登录

原因：

- 本地无 `student_token`
- token 已过期/不被后端认可（后端返回 401/403 或 message 包含 token/未登录）

解决：重新登录获取新 token。

### 7.4 后端返回的不是 JSON，前端会不会挂？

`api.js` 会根据 `Content-Type` 自动处理：JSON 用 `response.json()`，否则用 `response.text()`，并统一包装为 envelope。

---

## 8. 扩展建议

1. 抽离环境配置：将 `BASE_URL` 通过配置文件或 URL 参数注入（区分 dev/test/prod）。
2. 表单校验增强：例如学号格式、年龄范围、错误信息展示为 Bootstrap 表单提示。
3. 列表能力：分页、排序、编辑、删除。
4. 登录态增强：token 刷新/续期、后端提供 logout 接口。
5. UI 提升：显示当前登录学生信息（读取 `student_info`），增加顶部导航。
6. 代码组织：将 DOM 操作与数据逻辑拆分、引入简单的模块化（仍可保持无构建）。


