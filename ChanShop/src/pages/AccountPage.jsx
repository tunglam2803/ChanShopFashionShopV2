import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import Header from "../components/Header";
import DeliveryFields from "../components/DeliveryFields";
import { useData } from "../hooks/useData";
import api from "../api/axiosClient";
import auth from "../services/authService";

export default function AccountPage() {
  const { data, error, retry } = useData("/Auth/profile");
  async function save(e) {
    e.preventDefault();
    try {
      await api.put(
        "/Auth/profile",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      toast.success("Đã lưu địa chỉ mặc định");
    } catch (err) {
      toast.error(err.response?.data?.message || "Không thể lưu");
    }
  }
  return (
    <>
      <Header />
      <main className="wrap max-w-3xl">
        <h1 className="heading">Tài khoản</h1>
        <div className="flex gap-4 cap mb-6 flex-wrap">
          <Link to="/security">Bảo mật</Link>
          <Link to="/orders">Đơn hàng</Link>
          <Link to="/inbox">Hỗ trợ</Link>
          <button onClick={auth.logout}>Đăng xuất</button>
        </div>
        {data ? (
          <form className="panel space-y-6" onSubmit={save}>
            <p className="break-words">
              {data.Username} · {data.Email}
            </p>
            <DeliveryFields profile={data} />
            <button className="action">Lưu địa chỉ mặc định</button>
          </form>
        ) : (
          <button onClick={retry}>{error ? "Thử lại" : "Đang tải…"}</button>
        )}
      </main>
    </>
  );
}
