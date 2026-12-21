import { useData } from "../../hooks/useData";
import { money } from "../../services/shop";
import { Link } from "react-router-dom";
import { Package, ShoppingBag, DollarSign, Users } from "lucide-react";

export default function AdminDashboard() {
  const { data: stats, error, retry } = useData("/admin/dashboard");
  if (error) return <button onClick={retry}>{error} Thử lại</button>;
  if (!stats) return <p>Đang tải…</p>;
  const cards = [
    {
      label: "Tổng đơn hàng",
      value: stats?.totalOrders ?? 0,
      icon: ShoppingBag,
      color: "bg-blue-50  text-blue-600",
    },
    {
      label: "Sản phẩm",
      value: stats?.totalProducts ?? 0,
      icon: Package,
      color: "bg-green-50 text-green-600",
    },
    {
      label: "Người dùng",
      value: stats?.totalUsers ?? 0,
      icon: Users,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "Doanh thu",
      value: money(stats.totalRevenue),
      icon: DollarSign,
      color: "bg-purple-50 text-purple-600",
    },
  ];

  return (
    <div>
      <h1 className="font-['Montserrat'] text-[24px] font-black uppercase tracking-tight text-ink mb-8">
        Tổng quan
      </h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="bg-surface border border-line rounded-lg p-6"
          >
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center mb-4 ${color}`}
            >
              <Icon size={20} />
            </div>
            <p className="text-[11px] text-muted uppercase tracking-widest font-bold mb-1">
              {label}
            </p>
            <p className="font-['Montserrat'] text-xl break-words font-black text-ink">
              {value}
            </p>
          </div>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-4 mt-6">
        <Link className="panel" to="/admin/orders">
          <b>{stats.pending}</b> đơn chờ xác nhận →
        </Link>
        <Link className="panel" to="/admin/products">
          <b>{stats.lowStock}</b> sản phẩm tồn kho từ 5 trở xuống →
        </Link>
      </div>
    </div>
  );
}
