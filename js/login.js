(function () {
    "use strict";

    const TOKEN_KEY = "student_token";
    const INFO_KEY = "student_info";

    function $(id) {
        return document.getElementById(id);
    }

    function setStatus(text, isError) {
        const el = $("status");
        el.textContent = text;
        el.classList.toggle("text-danger", Boolean(isError));
        el.classList.toggle("text-muted", !isError);
    }

    function getToken() {
        try {
            return localStorage.getItem(TOKEN_KEY) || "";
        } catch (_) {
            return "";
        }
    }

    function saveAuth(token, student) {
        try {
            localStorage.setItem(TOKEN_KEY, token);
            localStorage.setItem(INFO_KEY, JSON.stringify(student || null));
        } catch (_) {
            // ignore
        }
        // Also sync to Api token store so Api.js can attach X-Token
        if (window.Api && typeof window.Api.setToken === "function") {
            window.Api.setToken(token);
        }
    }



    function redirectToStudents() {
        window.location.href = "./students.html";
    }

    // 实现跳转界面的功能
    window.addEventListener("DOMContentLoaded", () => {
        // Already logged in? Go to protected page.
        const existing = getToken();
        if (existing) {
            if (window.Api && typeof window.Api.setToken === "function") {
                window.Api.setToken(existing);
            }
            redirectToStudents();
            return;
        }



        const form = $("loginForm");
        const btn = $("loginBtn");

        form.addEventListener("submit", async (ev) => {
            ev.preventDefault();
            const stuCode = $("stuCode").value.trim();
            const stuName = $("stuName").value.trim();
            if (!stuCode || !stuName) {
                setStatus("请填写学号与姓名", true);
                return;
            }

            try {
                btn.disabled = true;
                setStatus("登录中...", false);

                const env = await window.Api.login(stuCode, stuName);
                const token = env && env.data ? env.data.token : "";
                const student = env && env.data ? env.data.student : null;
                if (!token) {
                    setStatus("登录失败：未返回 token", true);
                    return;
                }

                saveAuth(token, student);
                setStatus("登录成功，正在跳转...", false);
                redirectToStudents();
            } catch (e) {
                setStatus("登录失败：" + e.message, true);
            } finally {
                btn.disabled = false;
            }
        });
    });
})();

