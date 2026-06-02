(function () {
    "use strict";

    function $(id) {
        return document.getElementById(id);
    }

    function setStatus(text, detail, kind) {
        const statusText = $("statusText");
        const statusDetail = $("statusDetail");
        const alertEl = statusText ? statusText.closest(".alert") : null;

        if (statusText) statusText.textContent = text || "";
        if (statusDetail) statusDetail.textContent = detail || "";

        if (alertEl) {
            alertEl.classList.remove("alert-info", "alert-success", "alert-warning", "alert-danger");
            if (kind === "success") alertEl.classList.add("alert-success");
            else if (kind === "warning") alertEl.classList.add("alert-warning");
            else if (kind === "danger") alertEl.classList.add("alert-danger");
            else alertEl.classList.add("alert-info");
        }
    }

    function refreshTokenUI() {
        const token = window.Api.getToken();
        $("tokenText").textContent = token ? token : "(none)";
        $("logoutBtn").style.display = token ? "inline-block" : "none";
    }

    function normalizeStudents(data) {
        if (Array.isArray(data)) return data;
        if (data && typeof data === "object") return [data];
        return [];
    }

    function renderStudentsTable(students) {
        const tbody = $("studentTable").querySelector("tbody");
        tbody.innerHTML = "";

        if (!students.length) {
            const tr = document.createElement("tr");
            tr.innerHTML = `<td colspan="4" class="text-muted">暂无数据</td>`;
            tbody.appendChild(tr);
            return;
        }

        students.forEach((stu) => {
            const tr = document.createElement("tr");
            const name = stu.stuName ?? "";
            const code = stu.stuCode ?? "";
            const age = stu.stuAge ?? "";
            tr.innerHTML = `
                <td>${escapeHtml(String(name))}</td>
                <td class="mono">${escapeHtml(String(code))}</td>
                <td>${escapeHtml(String(age))}</td>
                <td>
                    <button type="button" class="btn btn-sm btn-outline-secondary" data-action="detail" data-code="${escapeAttr(String(code))}">详情</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    function escapeHtml(s) {
        return s
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function escapeAttr(s) {
        return escapeHtml(s);
    }

    function showDetail(payload) {
        $("detailJson").textContent = JSON.stringify(payload, null, 2);
        $("detailCard").style.display = "block";
    }

    function hideDetail() {
        $("detailCard").style.display = "none";
        $("detailJson").textContent = "";
    }

    async function doHello() {
        setStatus("请求中", "GET /rest/my/hello", "info");
        try {
            const env = await window.Api.hello();
            setStatus("正常", "hello = " + String(env.data), "success");
        } catch (e) {
            setStatus("失败", e.message, "danger");
        }
    }

    async function doLogin(stuCode, stuName) {
        setStatus("登录中", "POST /rest/my/login", "info");
        try {
            const env = await window.Api.login(stuCode, stuName);
            refreshTokenUI();
            setStatus("登录成功", env.message || "登录成功", "success");
            // 可选：展示登录返回 student
            if (env.data && env.data.student) {
                showDetail({ loginStudent: env.data.student, token: env.data.token });
            }
        } catch (e) {
            refreshTokenUI();
            setStatus("登录失败", e.message, "danger");
        }
    }

    async function doLogout() {
        window.Api.setToken("");
        refreshTokenUI();
        setStatus("已退出", "token 已清除", "info");
    }

    async function queryStudents(filter) {
        setStatus("查询中", "GET /rest/my/students", "info");
        hideDetail();
        try {
            const env = await window.Api.listStudents(filter);
            const students = normalizeStudents(env.data);
            renderStudentsTable(students);
            setStatus("查询成功", env.message || ("共 " + students.length + " 条"), "success");
        } catch (e) {
            renderStudentsTable([]);
            setStatus("查询失败", e.message, "danger");
        }
    }

    async function fetchStudentDetail(stuCode) {
        if (!stuCode) {
            setStatus("无法查看详情", "stuCode 为空", "warning");
            return;
        }
        setStatus("加载详情中", "GET /rest/my/students/{stuCode}", "info");
        try {
            const env = await window.Api.getStudentDetail(stuCode);
            setStatus("详情获取成功", env.message || "OK", "success");
            showDetail(env.data);
        } catch (e) {
            setStatus("详情获取失败", e.message, "danger");
        }
    }

    async function doAddStudent(student) {
        setStatus("新增中", "POST /rest/my/addStudent", "info");
        try {
            const env = await window.Api.addStudent(student);
            setStatus("新增成功", env.message || "新增成功", "success");
            await queryStudents({ name: $("filterName").value, code: $("filterCode").value });
        } catch (e) {
            setStatus("新增失败", e.message, "danger");
        }
    }

    function bindEvents() {
        $("helloBtn").addEventListener("click", doHello);
        $("logoutBtn").addEventListener("click", doLogout);
        $("closeDetailBtn").addEventListener("click", hideDetail);

        $("loginForm").addEventListener("submit", (ev) => {
            ev.preventDefault();
            const code = $("loginStuCode").value.trim();
            const name = $("loginStuName").value.trim();
            if (!code || !name) {
                setStatus("登录失败", "请填写学号与姓名", "warning");
                return;
            }
            doLogin(code, name);
        });

        $("filterForm").addEventListener("submit", (ev) => {
            ev.preventDefault();
            queryStudents({ name: $("filterName").value, code: $("filterCode").value });
        });

        $("addStudentForm").addEventListener("submit", (ev) => {
            ev.preventDefault();
            const stuCode = $("stuCode").value.trim();
            const stuName = $("stuName").value.trim();
            const ageRaw = $("stuAge").value.trim();
            const stuAge = Number(ageRaw);
            if (!stuCode || !stuName || !ageRaw || Number.isNaN(stuAge)) {
                setStatus("校验失败", "请完整填写学号/姓名/年龄（年龄为数字）", "warning");
                return;
            }
            doAddStudent({ stuCode, stuName, stuAge });
        });

        // Table delegation for detail buttons
        $("studentTable").addEventListener("click", (ev) => {
            const target = ev.target;
            if (!(target instanceof HTMLElement)) return;
            const btn = target.closest("button[data-action='detail']");
            if (!btn) return;
            const code = btn.getAttribute("data-code") || "";
            fetchStudentDetail(code);
        });
    }

    window.addEventListener("DOMContentLoaded", () => {
        refreshTokenUI();
        bindEvents();
        // Initial query
        queryStudents({});
    });
})();


