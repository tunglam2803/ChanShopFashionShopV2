import ThemeToggle from "../components/ThemeToggle";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import authService from "../services/authService";

export default function RegisterPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    phoneNumber: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError("");
    setSuccess("");
  };

  const validate = () => {
    if (!form.username || !form.phoneNumber || !form.email || !form.password) {
      return "Vui lòng nhập đủ thông tin.";
    }
    if (form.password !== form.confirmPassword) {
      return "Mật khẩu xác nhận chưa khớp.";
    }
    if (
      form.password.length < 10 ||
      !/[a-z]/.test(form.password) ||
      !/[A-Z]/.test(form.password) ||
      !/[0-9]/.test(form.password) ||
      !/[^a-zA-Z0-9]/.test(form.password)
    ) {
      return "Mật khẩu cần ít nhất 10 ký tự gồm chữ hoa, chữ thường, số và ký tự đặc biệt.";
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    try {
      await authService.register(
        form.username,
        form.phoneNumber,
        form.email,
        form.password,
      );
      setSuccess("Đã tạo tài khoản. Đang chuyển đến đăng nhập…");
      setTimeout(() => navigate("/login", { state }), 1800);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data ||
        "Registration failed. Please try again.";
      setError(typeof msg === "string" ? msg : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center flex items-center justify-center p-4 font-['Roboto'] relative"
      style={{ backgroundImage: "url('/backgr.jpg')" }}
    >
      <div className="absolute inset-0 bg-auth-veil backdrop-blur-[3px]"></div>

      <div className="auth-card relative z-10 w-full max-w-95 bg-surface border border-line p-8 shadow-xl">
        <ThemeToggle />
        <header className="mb-8 text-center">
          <h1 className="font-['Montserrat'] text-2xl font-bold tracking-tight text-ink uppercase">
            Tạo tài khoản
          </h1>
          <div className="h-1 w-12 bg-primary mx-auto mt-2"></div>
        </header>

        <form className="space-y-4" onSubmit={handleSubmit}>
          {/* Feedback Banners */}
          {error && (
            <div className="text-[11px] text-red-600 bg-red-50 border border-red-200 px-3 py-2 text-center uppercase tracking-wide">
              {error}
            </div>
          )}
          {success && (
            <div className="text-[11px] text-green-600 bg-green-50 border border-green-200 px-3 py-2 text-center uppercase tracking-wide">
              {success}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1 ml-1">
              Tên đăng nhập
            </label>
            <input
              type="text"
              name="username"
              value={form.username}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-control focus:border-primary focus:ring-0 outline-none transition-colors placeholder:text-gray-300"
              placeholder="Tên đăng nhập"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1 ml-1">
              Số điện thoại
            </label>
            <input
              type="tel"
              name="phoneNumber"
              value={form.phoneNumber}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-control focus:border-primary focus:ring-0 outline-none transition-colors placeholder:text-gray-300"
              placeholder="090 123 4567"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1 ml-1">
              Email
            </label>
            <input
              type="email"
              name="email"
              value={form.email}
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
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-control focus:border-primary focus:ring-0 outline-none transition-colors placeholder:text-gray-300"
              placeholder="••••••••"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1 ml-1">
              Xác nhận mật khẩu
            </label>
            <input
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-control focus:border-primary focus:ring-0 outline-none transition-colors placeholder:text-gray-300"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 mt-2 bg-primary hover:bg-primary-hover disabled:bg-disabled text-on-primary text-xs font-bold uppercase tracking-[0.2em] transition-all active:scale-[0.98] shadow-sm"
          >
            {loading ? "Đang đăng ký…" : "Đăng ký"}
          </button>
        </form>

        <footer className="mt-8 pt-6 border-t border-soft text-center">
          <span className="text-[11px] text-hint uppercase tracking-tighter">
            Bạn đã có tài khoản?{" "}
          </span>
          <Link
            to="/login"
            state={state}
            className="text-[11px] text-ink font-bold hover:underline transition-colors uppercase tracking-tighter"
          >
            Đăng nhập
          </Link>
        </footer>
      </div>
    </div>
  );
}
