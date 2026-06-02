# 前端对接说明文档（NowSpringBoot1）

> 本文面向前端开发，基于当前后端代码与接口实现整理。
> 后端基础地址（默认）：`http://localhost:8084`

---

## 1. 通用约定

### 1.1 响应结构

所有接口统一返回如下结构：

```json
{
  "success": true,
  "message": "操作成功",
  "data": {}
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `success` | boolean | `true` 成功 / `false` 失败 |
| `message` | string | 提示信息 |
| `data` | object / array / null | 业务数据 |

### 1.2 鉴权方式

- 除登录和少数公开查询接口外，其余接口需要在请求头携带 `X-Token`。
- Token 由 `POST /rest/my/login` 获取。

示例：

```
X-Token: <token>
```

### 1.3 角色说明

| 角色 | 说明 |
|---|---|
| `user` | 普通用户，可查询 |
| `admin` | 管理员，可增删改查 |

> 说明：新增学生时默认角色是 `user`。需要管理员账号可直接在数据库中设置 `role=admin`。

### 1.4 常见失败提示

接口失败时 `success=false`，`message` 可能包含以下文本（前端可直接提示用户）：

- `未登录或 token 无效`
- `请求体不能为空`
- `学号必须为11位`
- `年龄必须在17-25之间`
- `学号已存在: xxx`
- `权限不足`
- `专业名称不能为空`
- `未找到该专业`
- `未找到学号为 xxx 的学生`

---

## 2. 认证接口

### 2.1 登录

**请求**

```
POST /rest/my/login
Content-Type: application/json
```

```json
{
  "stuCode": "20240010001",
  "stuName": "管理员"
}
```

**成功响应**

```json
{
  "success": true,
  "message": "登录成功",
  "data": {
    "token": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "student": {
      "stuCode": "20240010001",
      "stuName": "管理员",
      "majorId": 1,
      "majorName": "计算机科学与技术",
      "stuAge": 25,
      "phone": "13800000001",
      "role": "admin"
    }
  }
}
```

**失败响应**

```json
{
  "success": false,
  "message": "学号或姓名错误",
  "data": null
}
```

**前端需要保存**

| 字段 | 说明 |
|---|---|
| `data.token` | 后续请求的鉴权凭证 |
| `data.student.role` | 前端权限控制（按钮展示、页面访问） |

---

## 3. 学生管理接口

### 3.1 查询学生列表（公开，无需 token）

**请求**

```
GET /rest/my/getStudents?name=张
```

| 参数 | 位置 | 必填 | 说明 |
|---|---|---|---|
| `name` | Query | 否 | 按姓名模糊搜索（不传查全部） |

**响应**

```json
{
  "success": true,
  "message": "查询成功",
  "data": [
    {
      "stuCode": "20240010001",
      "stuName": "管理员",
      "majorId": 1,
      "majorName": "计算机科学与技术",
      "stuAge": 25,
      "phone": "13800000001",
      "role": "admin"
    }
  ]
}
```

### 3.2 条件查询学生（需要 token）

**请求**

```
GET /rest/my/students?code=20240010001&name=张
X-Token: <token>
```

| 参数 | 位置 | 必填 | 说明 |
|---|---|---|---|
| `code` | Query | 否 | 精确学号 |
| `name` | Query | 否 | 模糊姓名 |
| `X-Token` | Header | 是 | 登录凭证 |

**响应** 同 3.1。

### 3.3 查看学生详情（需要 token）

**请求**

```
GET /rest/my/students/20240010001
X-Token: <token>
```

**响应**

```json
{
  "success": true,
  "message": "查询成功",
  "data": {
    "stuCode": "20240010001",
    "stuName": "管理员",
    "majorId": 1,
    "majorName": "计算机科学与技术",
    "stuAge": 25,
    "phone": "13800000001",
    "role": "admin"
  }
}
```

### 3.4 新增学生（需要 admin）

**请求**

```
POST /rest/my/addStudent
X-Token: <admin token>
Content-Type: application/json
```

```json
{
  "stuCode": "20240010003",
  "stuName": "李四",
  "majorId": 2,
  "stuAge": 19,
  "phone": "13800000003"
}
```

| 字段 | 类型 | 必填 | 约束 |
|---|---|---|---|
| `stuCode` | string | 是 | 长度必须为 11 位 |
| `stuName` | string | 是 |  |
| `majorId` | int | 否 | 专业 ID |
| `stuAge` | int | 否 | 17 ~ 25 |
| `phone` | string | 否 |  |

**成功响应**

```json
{
  "success": true,
  "message": "新增成功",
  "data": null
}
```

### 3.5 修改学生信息（需要 admin）

**请求**

```
PUT /rest/my/students/20240010003
X-Token: <admin token>
Content-Type: application/json
```

```json
{
  "stuName": "李四改",
  "majorId": 3,
  "stuAge": 20,
  "phone": "13800000099"
}
```

> URL 中的 `stuCode` 为要修改的学生学号，接口内部会覆盖请求体中的学号。

**成功响应**

```json
{
  "success": true,
  "message": "修改成功",
  "data": null
}
```

### 3.6 删除学生（需要 admin）

**请求**

```
DELETE /rest/my/students/20240010003
X-Token: <admin token>
```

**成功响应**

```json
{
  "success": true,
  "message": "删除成功",
  "data": null
}
```

---

## 4. 专业管理接口

### 4.1 查询所有专业（公开）

**请求**

```
GET /rest/majors
```

**响应**

```json
{
  "success": true,
  "message": "查询成功",
  "data": [
    { "id": 1, "majorName": "计算机科学与技术" },
    { "id": 2, "majorName": "软件工程" }
  ]
}
```

### 4.2 查询专业详情（公开）

**请求**

```
GET /rest/majors/1
```

**响应**

```json
{
  "success": true,
  "message": "查询成功",
  "data": { "id": 1, "majorName": "计算机科学与技术" }
}
```

### 4.3 新增专业（需要 admin）

**请求**

```
POST /rest/majors
X-Token: <admin token>
Content-Type: application/json
```

```json
{
  "majorName": "物联网工程"
}
```

**成功响应**

```json
{
  "success": true,
  "message": "新增成功",
  "data": null
}
```

### 4.4 修改专业（需要 admin）

**请求**

```
PUT /rest/majors/1
X-Token: <admin token>
Content-Type: application/json
```

```json
{
  "majorName": "计算机科学"
}
```

**成功响应**

```json
{
  "success": true,
  "message": "修改成功",
  "data": null
}
```

### 4.5 删除专业（需要 admin）

**请求**

```
DELETE /rest/majors/1
X-Token: <admin token>
```

**成功响应**

```json
{
  "success": true,
  "message": "删除成功",
  "data": null
}
```

---

## 5. 操作日志接口（需要 admin）

### 5.1 查询操作日志

**请求**

```
GET /rest/logs
X-Token: <admin token>
```

**响应**

```json
{
  "success": true,
  "message": "查询成功",
  "data": [
    {
      "id": 1,
      "operator": "20240010001",
      "operation": "查询学生列表",
      "methodName": "org.example.nowspringboot1.controller.MyRestController.getStudents",
      "params": "{name=张}",
      "result": "success",
      "createTime": "2024-01-01T12:00:00"
    }
  ]
}
```

---

## 6. 附录：数据模型

### 6.1 Student

```json
{
  "stuCode": "20240010001",
  "stuName": "管理员",
  "majorId": 1,
  "majorName": "计算机科学与技术",
  "stuAge": 25,
  "phone": "13800000001",
  "role": "admin"
}
```

### 6.2 Major

```json
{
  "id": 1,
  "majorName": "计算机科学与技术"
}
```

### 6.3 OperationLog

```json
{
  "id": 1,
  "operator": "20240010001",
  "operation": "查询学生列表",
  "methodName": "...",
  "params": "...",
  "result": "...",
  "createTime": "2024-01-01T12:00:00"
}
```

