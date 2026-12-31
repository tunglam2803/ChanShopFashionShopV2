import auth from "../../services/authService";
import ThemeToggle from "../../components/ThemeToggle";
import { session } from "../../services/shop";
import {
  Navigate,
  Link,
  useLocation,

  Outlet,
} from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  LogOut,
  Shield, MessageCircle,
} from "lucide-react";

export default function AdminLayout() {

  const location = useLocation();

  if (session()?.role !== "Admin")
    return <Navigate to="/admin/login" replace />;

  const handleLogout = () => {
    auth.logout("/admin/login");
  };

  const navItems = [
    {path:"/admin/security",label:"Nhật ký bảo mật",icon:Shield},
    { path: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/admin/products", label: "Sản phẩm", icon: Package },
    { path: "/admin/orders", label: "Đơn hàng", icon: ShoppingBag },
    { path: "/admin/inbox", label: "Inbox", icon: MessageCircle },
  ];

  return (
    <div className="admin-shell min-h-screen bg-subtle font-sans md:flex">
      {/* Sidebar */}
      <aside className="admin-rail md:w-56 bg-rail text-rail-ink flex flex-col md:fixed md:h-full">
        <div className="relative px-6 py-6 border-b border-rail-edge">
          <ThemeToggle />
          <p className="font-display text-lg font-black uppercase tracking-tight">
            ChanShop
          </p>
          <p className="text-[10px] text-rail-subtle uppercase tracking-widest mt-0.5">
            Admin Panel
          </p>
        </div>

        <nav className="flex flex-wrap md:block md:flex-1 px-3 py-4">
          {navItems.map(({ path, label, icon: Icon }) => (
            <Link
              key={path}
              to={path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded text-[13px] font-bold uppercase tracking-wider transition-colors ${
                location.pathname === path
                  ? "bg-rail-active text-rail-selected"
                  : "text-rail-muted hover:bg-rail-hover hover:text-rail-selected"
              }`}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-6 py-4 text-[12px] font-bold uppercase tracking-widest text-rail-subtle hover:text-red-400 transition-colors border-t border-rail-edge"
        >
          <LogOut size={16} />
          Đăng xuất
        </button>
      </aside>

      {/* Main content */}
      <main className="md:ml-56 min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
