import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../api/axiosClient";
import { session } from "../services/shop";
import Header from "../components/Header";

export default function SecurityPage() {
  const [busy, setBusy] = useState(false);
  const forms = session()
    ? [
        ["send-verification", "Gửi mã xác minh email", []],
        ["verify", "Xác minh email", ["code"]],
        ["change-password", "Đổi mật khẩu", ["current", "password"]],
      ]
    : [
        ["forgot", "Gửi mã khôi phục", ["email"]],
        ["reset", "Đặt lại mật khẩu", ["code", "password"]],
      ];
  const labels = {
    email: "Email đã xác minh",
    code: "Mã trong email",
    current: "Mật khẩu hiện tại",
    password: "Mật khẩu mới từ 15 ký tự",
  };
  async function submit(event, path) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    try {
      await api.post("/Auth/" + path, Object.fromEntries(new FormData(form)));
      form.reset();
      toast.success(
        path === "forgot"
          ? "Nếu email hợp lệ, bạn sẽ nhận được mã."
          : "Đã tiếp nhận yêu cầu.",
      );
      if (["change-password", "reset"].includes(path)) {
        sessionStorage.removeItem("access_token");
        sessionStorage.removeItem("csrf");
        window.location.replace("/login");
      }
    } catch (e) {
      toast.error(
        e.response?.data?.message || "Hãy kiểm tra thông tin và thời hạn mã.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header />
      <main className="wrap max-w-3xl space-y-6">
        <h1 className="heading">Bảo mật tài khoản</h1>
        {forms.map(([path, title, fields]) => (
          <form
            key={path}
            className="panel space-y-4"
            onSubmit={(e) => submit(e, path)}
          >
            {fields.map((name) => (
              <label key={name} className="block">
                {labels[name]}
                <input
                  required
                  className="field"
                  name={name}
                  autoComplete={
                    {
                      password: "new-password",
                      current: "current-password",
                      code: "one-time-code",
                      email: "email",
                    }[name]
                  }
                  type={
                    name === "email"
                      ? "email"
                      : name === "code"
                        ? "text"
                        : "password"
                  }
                />
              </label>
            ))}
            <button disabled={busy} className="cap underline">
              {title}
            </button>
          </form>
        ))}
        <Link to={session() ? "/account" : "/login"}>Quay lại</Link>
      </main>
    </>
  );
}
