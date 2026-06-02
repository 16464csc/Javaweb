// Lightweight API client for NowSpringBoot1
// Global namespace: window.Api

(function () {
    "use strict";

    const BASE_URL = "http://localhost:8084";
    // Keep consistent with backend README_FRONTEND.md
    const TOKEN_KEY = "student_token";

    // 获取token
    function getToken() {
        try {
            return localStorage.getItem(TOKEN_KEY) || "";
        } catch (_) {
            return "";
        }
    }

    // 写入或者清除token
    function setToken(token) {
        try {
            if (!token) {
                localStorage.removeItem(TOKEN_KEY);
            } else {
                localStorage.setItem(TOKEN_KEY, token);
            }
        } catch (_) {
            // ignore
        }
    }

    async function parseBody(response) {
        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
            return await response.json();
        }
        return await response.text();
    }

    function unwrapEnvelope(payload) {
        // Standard envelope: { success, message, data }
        if (payload && typeof payload === "object" && ("success" in payload) && ("data" in payload)) {
            return payload;
        }
        // Allow raw payloads (e.g., hello returns plain string)
        return { success: true, message: "", data: payload };
    }

    async function request(path, options) {
        const url = path.startsWith("http") ? path : (BASE_URL + path);
        const token = getToken();

        const headers = Object.assign({}, options && options.headers ? options.headers : {});
        if (token) {
            headers["X-Token"] = token;
        }

        const fetchOptions = Object.assign({}, options || {}, { headers });
        const response = await fetch(url, fetchOptions);
        const body = await parseBody(response);

        if (!response.ok) {
            const hint = typeof body === "string" ? body : (body && body.message ? body.message : "");
            const err = new Error("HTTP " + response.status + (hint ? (" - " + hint) : ""));
            err.status = response.status;
            err.payload = body;
            throw err;
        }

        const env = unwrapEnvelope(body);
        if (env && typeof env === "object" && ("success" in env) && !env.success) {
            const err = new Error(env.message || "请求失败");
            err.payload = env;
            throw err;
        }
        return env;
    }

    function toQuery(params) {
        const sp = new URLSearchParams();
        Object.keys(params || {}).forEach((k) => {
            const v = params[k];
            if (v === undefined || v === null) return;
            const s = String(v).trim();
            if (!s) return;
            sp.set(k, s);
        });
        const qs = sp.toString();
        return qs ? ("?" + qs) : "";
    }

    // API methods
    async function hello() {
        // hello returns plain string "hello"
        return await request("/rest/my/hello", { method: "GET" });
    }

    async function login(stuCode, stuName) {
        const env = await request("/rest/my/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stuCode, stuName })
        });
        const token = env && env.data ? env.data.token : "";
        if (token) setToken(token);
        return env;
    }

    async function addStudent(student) {
        return await request("/rest/my/addStudent", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(student)
        });
    }

    async function listStudents(filter) {
        const qs = toQuery({ name: filter && filter.name, code: filter && filter.code });
        return await request("/rest/my/students" + qs, { method: "GET" });
    }

    async function getStudentDetail(stuCode) {
        return await request("/rest/my/students/" + encodeURIComponent(stuCode), { method: "GET" });
    }

    // ---------- 新增：公开查询学生列表（无需 token） ----------
    async function getPublicStudents(name) {
        const qs = toQuery({ name });
        return await request("/rest/my/getStudents" + qs, { method: "GET" });
    }

    // ---------- 新增：修改学生（需要 admin） ----------
    async function updateStudent(stuCode, data) {
        return await request("/rest/my/students/" + encodeURIComponent(stuCode), {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        });
    }

    // ---------- 新增：删除学生（需要 admin） ----------
    async function deleteStudent(stuCode) {
        return await request("/rest/my/students/" + encodeURIComponent(stuCode), {
            method: "DELETE"
        });
    }

    // ==================== 专业管理 ====================

    // ---------- 查询所有专业（公开） ----------
    async function listMajors() {
        return await request("/rest/majors", { method: "GET" });
    }

    // ---------- 查询专业详情（公开） ----------
    async function getMajorDetail(id) {
        return await request("/rest/majors/" + encodeURIComponent(id), { method: "GET" });
    }

    // ---------- 新增专业（需要 admin） ----------
    async function addMajor(majorName) {
        return await request("/rest/majors", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ majorName })
        });
    }

    // ---------- 修改专业（需要 admin） ----------
    async function updateMajor(id, majorName) {
        return await request("/rest/majors/" + encodeURIComponent(id), {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ majorName })
        });
    }

    // ---------- 删除专业（需要 admin） ----------
    async function deleteMajor(id) {
        return await request("/rest/majors/" + encodeURIComponent(id), {
            method: "DELETE"
        });
    }

    // ==================== 操作日志 ====================

    // ---------- 查询操作日志（需要 admin） ----------
    async function listLogs() {
        return await request("/rest/logs", { method: "GET" });
    }

    // ==================== 导出 ====================

    window.Api = {
        BASE_URL,
        getToken,
        setToken,
        request,
        hello,
        login,
        addStudent,
        listStudents,
        getStudentDetail,
        // 新增公开查询
        getPublicStudents,
        // 新增增删改
        updateStudent,
        deleteStudent,
        // 专业管理
        listMajors,
        getMajorDetail,
        addMajor,
        updateMajor,
        deleteMajor,
        // 操作日志
        listLogs
    };
})();

