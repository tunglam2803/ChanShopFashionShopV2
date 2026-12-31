import ThemeToggle from "../../components/ThemeToggle";
import { session } from "../../services/shop";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import authService from "../../services/authService";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await authService.login(form.username, form.password);

      const role = session()?.role;
      if (role !== "Admin") {
        await authService.logout(null, false);
        setError(`Tài khoản không có quyền Admin. Role hiện tại: "${role}"`);
        return;
      }

      navigate("/admin/dashboard");
    } catch {
      setError("Sai tài khoản hoặc mật khẩu.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-subtle flex items-center justify-center px-4 font-sans">
      <div className="auth-card relative w-full max-w-sm bg-surface border border-line p-8 shadow-sm">
        <ThemeToggle />
        <h1 className="font-display text-[22px] font-black uppercase tracking-tight text-ink text-center mb-2">
          Admin Panel
        </h1>
        <p className="text-[11px] text-muted uppercase tracking-widest text-center mb-8">
          ChanShop
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="text-[11px] text-red-600 bg-red-50 border border-red-200 px-3 py-2 text-center tracking-wide">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1">
              Tài khoản
            </label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-control focus:border-primary outline-none transition-colors"
              placeholder="admin"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1">
              Mật khẩu
            </label>
            <input
              type="password" autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-control focus:border-primary outline-none transition-colors"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-primary hover:bg-primary-hover disabled:bg-disabled text-on-primary text-xs font-bold uppercase tracking-widest transition-all"
          >
            {loading ? "Đang xác thực..." : "Đăng nhập"}
          </button>
        </form>
      </div>
    </div>
  );
}
