import ThemeToggle from "../components/ThemeToggle";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import authService from "../services/authService";

export default function LoginPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  // State lưu trữ form, lỗi và trạng thái loading
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Xử lý thay đổi input
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError(""); // Xoá lỗi khi người dùng nhập lại
  };

  // Xử lý khi bấm nút Đăng nhập
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.username || !form.password) {
      setError("Vui lòng nhập đủ thông tin.");
      return;
    }

    setLoading(true);
    setError(""); // Clear previous errors

    try {
      await authService.login(form.username, form.password);
      navigate(state?.from || "/", { replace: true });
    } catch (err) {
      // Bắt lỗi từ backend trả về
      const msg =
        err?.response?.data?.message ||
        err?.response?.data ||
        err?.message ||
        "Vui lòng kiểm tra tài khoản và mật khẩu.";

      const errorMsg = typeof msg === "string" ? msg : "Đăng nhập thất bại.";

      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center flex items-center justify-center p-4 font-sans relative"
      style={{ backgroundImage: "url('/backgr.jpg')" }}
    >
      <div className="absolute inset-0 bg-auth-veil backdrop-blur-[3px]"></div>

      <div className="auth-card relative z-10 w-full max-w-85 bg-surface border border-line p-8 shadow-xl">
        <ThemeToggle />
        <header className="mb-8 text-center">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink uppercase">
            Đăng nhập
          </h1>
          <div className="h-1 w-12 bg-primary mx-auto mt-2"></div>
        </header>

        <form className="space-y-5" onSubmit={handleSubmit}>
          {/* Hiển thị lỗi nếu có */}
          {error && (
            <div className="text-[11px] text-red-600 bg-red-50 border border-red-200 px-3 py-2 text-center uppercase tracking-wide">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1 ml-1">
              Email hoặc tên đăng nhập
            </label>
            <input
              type="text" // Đổi thành text để linh hoạt nhập email hoặc username
              name="username"
              value={form.username}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-control focus:border-primary focus:ring-0 outline-none transition-colors placeholder:text-gray-300"
              placeholder="name@company.com"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1 ml-1">
              Mật khẩu
            </label>
            <input
              type="password" autoComplete="current-password"
              name="password"
              value={form.password}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-control focus:border-primary focus:ring-0 outline-none transition-colors placeholder:text-gray-300"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-primary hover:bg-primary-hover disabled:bg-disabled text-on-primary text-xs font-bold uppercase tracking-[0.2em] transition-all active:scale-[0.98] shadow-sm"
          >
            {loading ? "Đang đăng nhập…" : "Đăng nhập"}
          </button>
        </form>
        <Link className="text-sm underline" to="/security">Quên mật khẩu?</Link>

        <footer className="mt-8 pt-6 border-t border-soft text-center">
          <Link to="/">ChanShop</Link>
          <Link
            to="/register"
            state={state}
            className="text-[11px] text-hint hover:text-primary transition-colors uppercase tracking-tighter ml-4"
          >
            Tạo tài khoản
          </Link>
        </footer>
      </div>
    </div>
  );
}
