(function () {
    "use strict";

    const TOKEN_KEY = "student_token";
    const INFO_KEY = "student_info";

    function $(id) { return document.getElementById(id); }

    // ======================== 存储工具 ========================

    function getToken() {
        try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (_) { return ""; }
    }

    function getSavedStudent() {
        try {
            const raw = localStorage.getItem(INFO_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_) { return null; }
    }

    function clearAuth() {
        try {
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(INFO_KEY);
        } catch (_) { /* ignore */ }
        if (window.Api && typeof window.Api.setToken === "function") {
            window.Api.setToken("");
        }
    }

    function redirectToLogin() { window.location.href = "./login.html"; }

    // ======================== UI 工具 ========================

    function setStatus(text, detail, kind) {
        const el = $("statusText");
        const detailEl = $("statusDetail");
        const alertEl = $("statusAlert");
        if (el) el.textContent = text || "";
        if (detailEl) detailEl.textContent = detail || "";
        if (alertEl) {
            alertEl.classList.remove("alert-info", "alert-success", "alert-warning", "alert-danger");
            if (kind === "success") alertEl.classList.add("alert-success");
            else if (kind === "warning") alertEl.classList.add("alert-warning");
            else if (kind === "danger") alertEl.classList.add("alert-danger");
            else alertEl.classList.add("alert-info");
        }
    }

    function escapeHtml(s) {
        return String(s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function renderRoleBadge(role) {
        if (role === "admin") return '<span class="badge badge-role-admin">admin</span>';
        return '<span class="badge badge-role-user">user</span>';
    }

    function isUnauthorizedError(e) {
        const msg = (e && e.message ? String(e.message) : "");
        const payloadMsg = (e && e.payload && e.payload.message) ? String(e.payload.message) : "";
        const s = (msg + " " + payloadMsg).toLowerCase();
        return s.includes("未登录") || s.includes("token") || s.includes("unauthorized") || s.includes("403") || s.includes("401");
    }

    async function safeCall(fn) {
        try { return await fn(); } catch (e) {
            if (isUnauthorizedError(e)) {
                clearAuth();
                alert("登录已过期或 token 无效，请重新登录");
                redirectToLogin();
                return null;
            }
            throw e;
        }
    }

    // ======================== 角色和权限 ========================

    let currentRole = "user";

    function refreshAuthUI() {
        $("tokenText").textContent = getToken() ? getToken() : "(none)";
        const stu = getSavedStudent();
        currentRole = (stu && stu.role) || "user";
        const roleEl = $("roleText");
        if (roleEl) {
            roleEl.innerHTML = renderRoleBadge(currentRole);
        }
    }

    function isAdmin() { return currentRole === "admin"; }

    // ======================== 专业下拉框填充 ========================

    async function populateMajorSelects() {
        try {
            const env = await window.Api.listMajors();
            const majors = Array.isArray(env.data) ? env.data : [];
            const selects = ["addMajorId", "editMajorId"];
            selects.forEach(function (id) {
                const sel = $(id);
                if (!sel) return;
                const currentVal = sel.value;
                sel.innerHTML = '<option value="">-- 请选择 --</option>';
                majors.forEach(function (m) {
                    const opt = document.createElement("option");
                    opt.value = m.id;
                    opt.textContent = m.majorName;
                    sel.appendChild(opt);
                });
                if (currentVal) sel.value = currentVal;
            });
            return majors;
        } catch (e) {
            return [];
        }
    }

    // ======================== 学生表格渲染 ========================

    function normalizeStudents(data) {
        if (Array.isArray(data)) return data;
        if (data && typeof data === "object") return [data];
        return [];
    }

    function renderStudentsTable(students) {
        const tbody = $("studentTable").querySelector("tbody");
        tbody.innerHTML = "";

        if (!students.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-muted">暂无数据</td></tr>';
            return;
        }

        students.forEach(function (stu) {
            const tr = document.createElement("tr");
            const code = stu.stuCode || "";
            tr.innerHTML = [
                '<td>' + escapeHtml(stu.stuName || "") + '</td>',
                '<td class="mono">' + escapeHtml(code) + '</td>',
                '<td>' + escapeHtml(stu.stuAge != null ? String(stu.stuAge) : "") + '</td>',
                '<td>' + escapeHtml(stu.majorName || "") + '</td>',
                '<td>' + escapeHtml(stu.phone || "") + '</td>',
                '<td>' + renderRoleBadge(stu.role) + '</td>',
                '<td class="table-actions">',
                '<button class="btn btn-sm btn-outline-secondary" data-action="detail" data-code="' + escapeHtml(code) + '">详情</button>',
                '<button class="btn btn-sm btn-outline-primary ms-1" data-action="edit" data-code="' + escapeHtml(code) + '">编辑</button>',
                '<button class="btn btn-sm btn-outline-danger ms-1" data-action="delete" data-code="' + escapeHtml(code) + '">删除</button>',
                '</td>'
            ].join("");
            tbody.appendChild(tr);
        });
    }

    // ======================== 详情 ========================

    function showDetail(payload) {
        $("detailJson").textContent = JSON.stringify(payload, null, 2);
        $("detailCard").style.display = "block";
    }

    function hideDetail() {
        $("detailCard").style.display = "none";
        $("detailJson").textContent = "";
    }

    // ======================== API 调用：学生 ========================

    async function queryStudents(filter) {
        setStatus("查询中", "GET /rest/my/students", "info");
        hideDetail();
        try {
            const env = await safeCall(function () { return window.Api.listStudents(filter); });
            if (!env) return;
            const students = normalizeStudents(env.data);
            renderStudentsTable(students);
            setStatus("查询成功", env.message || ("共 " + students.length + " 条"), "success");
        } catch (e) {
            renderStudentsTable([]);
            setStatus("查询失败", e.message, "danger");
        }
    }

    async function fetchStudentDetail(stuCode) {
        if (!stuCode) { setStatus("无法查看详情", "stuCode 为空", "warning"); return; }
        setStatus("加载详情中", "GET /rest/my/students/{stuCode}", "info");
        try {
            const env = await safeCall(function () { return window.Api.getStudentDetail(stuCode); });
            if (!env) return;
            setStatus("详情获取成功", env.message || "OK", "success");
            showDetail(env.data);
        } catch (e) {
            setStatus("详情获取失败", e.message, "danger");
        }
    }

    async function doPublicQuery() {
        setStatus("公开查询中", "GET /rest/my/getStudents", "info");
        hideDetail();
        try {
            const env = await window.Api.getPublicStudents($("filterName").value);
            const students = normalizeStudents(env.data);
            renderStudentsTable(students);
            setStatus("公开查询成功", env.message || ("共 " + students.length + " 条"), "success");
        } catch (e) {
            renderStudentsTable([]);
            setStatus("公开查询失败", e.message, "danger");
        }
    }

    // ======================== 新增学生 ========================

    async function doAddStudent(student) {
        if (!isAdmin()) {
            setStatus("权限不足", "仅管理员可新增学生", "warning");
            return;
        }
        setStatus("新增中", "POST /rest/my/addStudent", "info");
        try {
            const env = await safeCall(function () { return window.Api.addStudent(student); });
            if (!env) return;
            setStatus("新增成功", env.message || "新增成功", "success");
            $("addStudentForm").reset();
            await queryStudents({ name: $("filterName").value, code: $("filterCode").value });
            await populateMajorSelects();
        } catch (e) {
            setStatus("新增失败", e.message, "danger");
        }
    }

    // ======================== 编辑学生 ========================

    let editingStuCode = null;

    async function openEditModal(stuCode) {
        if (!isAdmin()) {
            setStatus("权限不足", "仅管理员可编辑学生", "warning");
            return;
        }
        try {
            const env = await safeCall(function () { return window.Api.getStudentDetail(stuCode); });
            if (!env || !env.data) return;
            const stu = env.data;
            editingStuCode = stu.stuCode;
            $("editStuCode").value = stu.stuCode || "";
            $("editStuName").value = stu.stuName || "";
            $("editStuAge").value = stu.stuAge || "";
            $("editPhone").value = stu.phone || "";
            $("editRole").value = stu.role || "user";
            // Load majors and set selected
            await populateMajorSelects();
            if (stu.majorId) $("editMajorId").value = stu.majorId;

            // Show modal using Bootstrap 5 API
            var modal = new bootstrap.Modal($("editModal"));
            modal.show();
        } catch (e) {
            setStatus("加载编辑信息失败", e.message, "danger");
        }
    }

    async function doEditStudent() {
        if (!editingStuCode) return;
        const data = {
            stuName: $("editStuName").value.trim(),
            majorId: $("editMajorId").value ? Number($("editMajorId").value) : undefined,
            stuAge: $("editStuAge").value ? Number($("editStuAge").value) : undefined,
            phone: $("editPhone").value.trim() || undefined,
            role: $("editRole").value
        };
        if (!data.stuName) { setStatus("校验失败", "姓名不能为空", "warning"); return; }

        setStatus("保存中", "PUT /rest/my/students/{stuCode}", "info");
        try {
            const env = await safeCall(function () { return window.Api.updateStudent(editingStuCode, data); });
            if (!env) return;
            setStatus("修改成功", env.message || "修改成功", "success");
            // Close modal
            var modalEl = $("editModal");
            var modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
            editingStuCode = null;
            await queryStudents({ name: $("filterName").value, code: $("filterCode").value });
        } catch (e) {
            setStatus("修改失败", e.message, "danger");
        }
    }

    // ======================== 删除学生 ========================

    async function doDeleteStudent(stuCode) {
        if (!isAdmin()) {
            setStatus("权限不足", "仅管理员可删除学生", "warning");
            return;
        }
        if (!confirm("确定要删除学号为 " + stuCode + " 的学生吗？")) return;
        setStatus("删除中", "DELETE /rest/my/students/{stuCode}", "info");
        try {
            const env = await safeCall(function () { return window.Api.deleteStudent(stuCode); });
            if (!env) return;
            setStatus("删除成功", env.message || "删除成功", "success");
            await queryStudents({ name: $("filterName").value, code: $("filterCode").value });
        } catch (e) {
            setStatus("删除失败", e.message, "danger");
        }
    }

    // ======================== 探活 ========================

    async function doHello() {
        setStatus("请求中", "GET /rest/my/hello", "info");
        try {
            const env = await safeCall(function () { return window.Api.hello(); });
            if (!env) return;
            setStatus("正常", "hello = " + String(env.data), "success");
        } catch (e) {
            setStatus("失败", e.message, "danger");
        }
    }

    // ======================== 专业管理 ========================

    async function loadMajors() {
        try {
            const env = await safeCall(function () { return window.Api.listMajors(); });
            if (!env) return;
            const majors = Array.isArray(env.data) ? env.data : [];
            const tbody = $("majorTable").querySelector("tbody");
            tbody.innerHTML = "";
            majors.forEach(function (m) {
                const tr = document.createElement("tr");
                tr.innerHTML = [
                    '<td class="mono">' + escapeHtml(String(m.id)) + '</td>',
                    '<td>' + escapeHtml(m.majorName || "") + '</td>',
                    '<td class="table-actions">',
                    '<button class="btn btn-sm btn-outline-primary" data-major-action="edit" data-major-id="' + m.id + '" data-major-name="' + escapeHtml(m.majorName || "") + '">编辑</button>',
                    '<button class="btn btn-sm btn-outline-danger ms-1" data-major-action="delete" data-major-id="' + m.id + '">删除</button>',
                    '</td>'
                ].join("");
                tbody.appendChild(tr);
            });
            return majors;
        } catch (e) {
            setStatus("加载专业失败", e.message, "danger");
            return [];
        }
    }

    async function doAddMajor() {
        if (!isAdmin()) { setStatus("权限不足", "仅管理员可新增专业", "warning"); return; }
        const name = $("newMajorName").value.trim();
        if (!name) { setStatus("校验失败", "专业名称不能为空", "warning"); return; }
        setStatus("新增专业中", "POST /rest/majors", "info");
        try {
            const env = await safeCall(function () { return window.Api.addMajor(name); });
            if (!env) return;
            setStatus("新增专业成功", env.message || "新增成功", "success");
            $("newMajorName").value = "";
            await loadMajors();
            await populateMajorSelects();
        } catch (e) {
            setStatus("新增专业失败", e.message, "danger");
        }
    }

    let editingMajorId = null;

    function openEditMajorModal(id, name) {
        if (!isAdmin()) { setStatus("权限不足", "仅管理员可编辑专业", "warning"); return; }
        editingMajorId = id;
        $("editMajorName").value = name;
        var modal = new bootstrap.Modal($("editMajorModal"));
        modal.show();
    }

    async function doEditMajor() {
        if (!editingMajorId) return;
        const name = $("editMajorName").value.trim();
        if (!name) { setStatus("校验失败", "专业名称不能为空", "warning"); return; }
        setStatus("修改专业中", "PUT /rest/majors/{id}", "info");
        try {
            const env = await safeCall(function () { return window.Api.updateMajor(editingMajorId, name); });
            if (!env) return;
            setStatus("修改专业成功", env.message || "修改成功", "success");
            var modalEl = $("editMajorModal");
            var modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
            editingMajorId = null;
            await loadMajors();
            await populateMajorSelects();
        } catch (e) {
            setStatus("修改专业失败", e.message, "danger");
        }
    }

    async function doDeleteMajor(id) {
        if (!isAdmin()) { setStatus("权限不足", "仅管理员可删除专业", "warning"); return; }
        if (!confirm("确定要删除该专业吗？")) return;
        setStatus("删除专业中", "DELETE /rest/majors/{id}", "info");
        try {
            const env = await safeCall(function () { return window.Api.deleteMajor(id); });
            if (!env) return;
            setStatus("删除专业成功", env.message || "删除成功", "success");
            await loadMajors();
            await populateMajorSelects();
        } catch (e) {
            setStatus("删除专业失败", e.message, "danger");
        }
    }

    // ======================== 操作日志 ========================

    let logsVisible = false;

    async function loadLogs() {
        if (!isAdmin()) { setStatus("权限不足", "仅管理员可查看日志", "warning"); return; }
        setStatus("加载日志中", "GET /rest/logs", "info");
        try {
            const env = await safeCall(function () { return window.Api.listLogs(); });
            if (!env) return;
            const logs = Array.isArray(env.data) ? env.data : [];
            const tbody = $("logsTable").querySelector("tbody");
            tbody.innerHTML = "";
            logs.forEach(function (log) {
                const tr = document.createElement("tr");
                tr.innerHTML = [
                    '<td class="mono">' + escapeHtml(log.operator || "") + '</td>',
                    '<td>' + escapeHtml(log.operation || "") + '</td>',
                    '<td>' + escapeHtml(log.result || "") + '</td>',
                    '<td class="small">' + escapeHtml(log.createTime || "") + '</td>'
                ].join("");
                tbody.appendChild(tr);
            });
            setStatus("日志加载完成", "共 " + logs.length + " 条", "success");
        } catch (e) {
            setStatus("加载日志失败", e.message, "danger");
        }
    }

    function toggleLogs() {
        logsVisible = !logsVisible;
        $("logsBody").style.display = logsVisible ? "block" : "none";
        $("toggleLogsBtn").textContent = logsVisible ? "折叠" : "展开";
        if (logsVisible) loadLogs();
    }

    // ======================== 验证工具 ========================

    function validateAddForm(stuCode, stuName, ageRaw) {
        if (!stuCode || !stuName) {
            setStatus("校验失败", "请填写学号和姓名", "warning");
            return false;
        }
        if (stuCode.length !== 11) {
            setStatus("校验失败", "学号必须为11位", "warning");
            return false;
        }
        if (ageRaw) {
            const age = Number(ageRaw);
            if (Number.isNaN(age) || age < 17 || age > 25) {
                setStatus("校验失败", "年龄必须在17-25之间", "warning");
                return false;
            }
        }
        return true;
    }

    // ======================== 事件绑定 ========================

    function bindEvents() {
        // 探活
        $("helloBtn").addEventListener("click", doHello);
        $("publicQueryBtn").addEventListener("click", doPublicQuery);
        $("closeDetailBtn").addEventListener("click", hideDetail);

        // 退出
        $("logoutBtn").addEventListener("click", function () {
            clearAuth();
            redirectToLogin();
        });

        // 查询
        $("filterForm").addEventListener("submit", function (ev) {
            ev.preventDefault();
            queryStudents({ name: $("filterName").value, code: $("filterCode").value });
        });

        // 新增学生
        $("addStudentForm").addEventListener("submit", function (ev) {
            ev.preventDefault();
            var stuCode = $("addStuCode").value.trim();
            var stuName = $("addStuName").value.trim();
            var ageRaw = $("addStuAge").value.trim();
            if (!validateAddForm(stuCode, stuName, ageRaw)) return;

            var student = { stuCode: stuCode, stuName: stuName };
            if (ageRaw) student.stuAge = Number(ageRaw);
            var majorId = $("addMajorId").value;
            if (majorId) student.majorId = Number(majorId);
            var phone = $("addPhone").value.trim();
            if (phone) student.phone = phone;

            doAddStudent(student);
        });

        // 学生表格事件委托
        $("studentTable").addEventListener("click", function (ev) {
            var target = ev.target;
            if (!(target instanceof HTMLElement)) return;
            var btn = target.closest("button[data-action]");
            if (!btn) return;
            var action = btn.getAttribute("data-action");
            var code = btn.getAttribute("data-code") || "";
            if (action === "detail") fetchStudentDetail(code);
            else if (action === "edit") openEditModal(code);
            else if (action === "delete") doDeleteStudent(code);
        });

        // 编辑学生表单
        $("editStudentForm").addEventListener("submit", function (ev) {
            ev.preventDefault();
            doEditStudent();
        });

        // 专业管理 - 新增
        $("addMajorBtn").addEventListener("click", doAddMajor);
        // Enter 键快速新增专业
        $("newMajorName").addEventListener("keydown", function (ev) {
            if (ev.key === "Enter") { ev.preventDefault(); doAddMajor(); }
        });

        // 专业表格事件委托
        $("majorTable").addEventListener("click", function (ev) {
            var target = ev.target;
            if (!(target instanceof HTMLElement)) return;
            var btn = target.closest("button[data-major-action]");
            if (!btn) return;
            var action = btn.getAttribute("data-major-action");
            var id = Number(btn.getAttribute("data-major-id"));
            if (action === "edit") {
                var name = btn.getAttribute("data-major-name") || "";
                openEditMajorModal(id, name);
            } else if (action === "delete") {
                doDeleteMajor(id);
            }
        });

        // 编辑专业表单
        $("editMajorForm").addEventListener("submit", function (ev) {
            ev.preventDefault();
            doEditMajor();
        });

        // 日志
        $("toggleLogsBtn").addEventListener("click", toggleLogs);
        $("refreshLogsBtn").addEventListener("click", function () {
            if (logsVisible) loadLogs();
            else { logsVisible = true; $("logsBody").style.display = "block"; $("toggleLogsBtn").textContent = "折叠"; loadLogs(); }
        });
    }

    // ======================== 启动 ========================

    window.addEventListener("DOMContentLoaded", function () {
        // Auth guard
        var token = getToken();
        if (!token) {
            alert("请先登录！");
            redirectToLogin();
            return;
        }

        // Sync token to Api.js store
        if (window.Api && typeof window.Api.setToken === "function") {
            window.Api.setToken(token);
        }

        refreshAuthUI();
        bindEvents();
        populateMajorSelects();
        loadMajors();
        queryStudents({});
    });
})();
