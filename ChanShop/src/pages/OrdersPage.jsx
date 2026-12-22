import PaymentLogo from "../components/PaymentLogo";
import OrderPayment from "../components/OrderPayment";
import { ReviewForm } from "../components/Reviews";
import { useState, useEffect } from "react";
import { Link, useSearchParams, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { money } from "../services/shop";
import { useData } from "../hooks/useData";
import api from "../api/axiosClient";
import Header from "../components/Header";
import { Photo } from "../components/ProductCard";

const labels = {
  Pending: "Chờ xác nhận",
  Confirmed: "Đã xác nhận",
  Shipping: "Đang giao",
  Delivered: "Đã giao",
  Cancelled: "Đã hủy",
  Paid: "Đã thanh toán",
};
const next = {
  Pending: "Confirmed",
  Confirmed: "Shipping",
  Paid: "Shipping",
  Shipping: "Delivered",
};
const actions = {
  Confirmed: "Xác nhận đơn",
  Shipping: "Bắt đầu giao",
  Delivered: "Hoàn tất giao hàng",
};
export default function OrdersPage({ admin = false }) {
  const { data, error, retry } = useData(
    admin ? "/admin/orders" : "/payments/orders",
  );
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [search] = useSearchParams();
  const { orderId } = useParams();
  const target = orderId || search.get("order");
  const orders = data?.data.filter(
    (o) =>
      (!filter || o.status === filter) &&
      [
        o.id,
        o.paymentReference,
        o.transactionId,
        o.customerName,
        o.phone,
        ...o.items.map((i) => i.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const active =
    !admin &&
    data?.data.find(
      (o) =>
        String(o.id) === target &&
        ["payOS", "MoMo"].includes(o.paymentMethod) &&
        o.paymentReference &&
        !o.paidAt &&
        o.status === "Pending",
    );
  useEffect(() => {
    if (!active) return;
    let checking = false;
    const ctrl = new AbortController();
    const timer = setInterval(
      async () => {
        if (document.hidden || checking) return;
        checking = true;
        try {
          const payment = await api.get(
            "/payments/orders/" + active.id + "/status",
            { signal: ctrl.signal },
          );
          if (payment.paidAt || payment.status !== "Pending") retry();
        } catch {
          // Retry after a temporary network interruption.
        } finally {
          checking = false;
        }
      },
      active.paymentMethod === "payOS" ? 5000 : 10000,
    );
    return () => {
      clearInterval(timer);
      ctrl.abort();
    };
  }, [active, retry]);
  useEffect(() => {
    const pending = data?.data.filter(
      (o) =>
        o.paymentMethod === "payOS" &&
        !o.paidAt &&
        o.status === "Pending" &&
        o.id !== active?.id,
    );
    if (!pending?.length) return;
    const ctrl = new AbortController();
    let checking = false;
    const timer = setInterval(async () => {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const result = await api.get(
          admin ? "/admin/orders" : "/payments/orders",
          { signal: ctrl.signal },
        );
        if (
          result.data.some(
            (o) =>
              (o.paidAt || o.status !== "Pending") &&
              pending.some((item) => item.id === o.id),
          )
        )
          retry();
      } catch {
        // Retry on the next interval after a connectivity interruption.
      } finally {
        checking = false;
      }
    }, 15000);
    return () => {
      clearInterval(timer);
      ctrl.abort();
    };
  }, [active, data, admin, retry]);
  async function change(id, status) {
    const prepaid =
      status === "Cancelled" &&
      orders.find((o) => o.id === id)?.paymentReference;
    const warning = prepaid
      ? admin
        ? " Kiểm tra giao dịch trước khi hủy."
        : " Chỉ hủy nếu bạn chưa chuyển tiền."
      : "";
    if (!confirm((actions[status] || "Hủy đơn") + " #" + id + "?" + warning))
      return;
    setBusy(true);
    try {
      await api.put(
        admin
          ? "/admin/orders/" + id + "/status"
          : "/payments/orders/" + id + "/cancel",
        { status },
      );
      toast.success("Đã cập nhật đơn #" + id);
    } catch (err) {
      toast.error(err.response?.data?.message || "Không thể cập nhật đơn");
    } finally {
      retry();
      setBusy(false);
    }
  }
  return (
    <>
      {!admin && <Header />}
      <main className={admin ? "" : "wrap max-w-4xl"}>
        <h1 className="heading">
          {admin ? "Quản lý đơn hàng" : "Đơn hàng của tôi"}
        </h1>
        <div className="flex flex-wrap sm:flex-nowrap gap-3 mb-6">
          <input
            className="field"
            placeholder="Tìm mã đơn, mã thanh toán, người nhận…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Trạng thái"
            className="field sm:w-56"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Mọi trạng thái</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        {error ? (
          <button onClick={retry}>{error} Thử lại</button>
        ) : !orders ? (
          "Đang tải…"
        ) : !orders.length ? (
          "Chưa có đơn hàng phù hợp."
        ) : (
          orders.map((o) => (
            <details
              key={o.id}
              className="panel mb-4 text-sm"
              open={String(o.id) === target}
            >
              <summary className="list-none flex flex-wrap items-center gap-3">
                <b>#{o.id}</b>
                <span>{new Date(o.orderDate).toLocaleDateString("vi-VN")}</span>
                <span className="mr-auto">{o.customerName}</span>
                <b className="font-['PT_Mono']">{money(o.totalAmount)}</b>
                <span className="bg-chip px-3 py-2 rounded">
                  {labels[o.status] || o.status}
                </span>
                {o.paymentReference && (
                  <span className="font-bold">
                    {o.gatewayMode === "sandbox" ? "Thử nghiệm · " : ""}
                    {o.paidAt
                      ? o.status === "Cancelled"
                        ? "Cần hoàn tiền"
                        : "Đã thanh toán"
                      : o.status === "Pending"
                        ? "Chờ thanh toán"
                        : ""}
                  </span>
                )}
                <span className="underline">Chi tiết</span>
              </summary>
              <div className="my-5 space-y-3 border-y border-edge py-4">
                {o.items.map((i, n) => (
                  <div className="flex items-center gap-3" key={n}>
                    <div className="w-12 h-16 shrink-0">
                      <Photo product={i} />
                    </div>
                    <div className="grow min-w-0 break-words">
                      {i.name}
                      <p className="text-secondary">
                        {i.size} × {i.quantity}
                      </p>
                    </div>
                    <b className="font-['PT_Mono']">
                      {money(i.priceAtPurchase * i.quantity)}
                    </b>
                  </div>
                ))}
              </div>
              <div className="leading-6 break-words">
                {o.customerName} · {o.phone} · {o.customerEmail}
                <br />
                {o.deliveryAddress}
                <br />
                <span className="inline-flex items-center gap-2 align-middle">
                  <PaymentLogo method={o.paymentMethod} compact />
                  {o.paymentMethod === "Bank" ? "Chuyển khoản (đơn cũ)" : o.paymentMethod}
                </span>
                {o.note && " · " + o.note}
              </div>
              <OrderPayment order={o} admin={admin} refresh={retry} />
              {!admin &&
                o.status === "Delivered" &&
                o.items
                  .filter(
                    (item, index) =>
                      o.items.findIndex(
                        (i) => i.productId === item.productId,
                      ) === index,
                  )
                  .map((item) => (
                    <div key={item.productId} className="mt-4">
                      <b>{item.name}</b>
                      <ReviewForm id={item.productId} />
                    </div>
                  ))}
              <div className="flex flex-wrap gap-4 mt-5">
                {admin &&
                  next[o.status] &&
                  (!o.paymentReference || o.paidAt) && (
                    <button
                      className="action"
                      disabled={busy}
                      onClick={() => change(o.id, next[o.status])}
                    >
                      {actions[next[o.status]]}
                    </button>
                  )}
                {!o.paidAt &&
                  (o.status === "Pending" ||
                    (admin && o.status === "Confirmed")) && (
                    <button
                      className="text-red-700 underline"
                      disabled={busy}
                      onClick={() => change(o.id, "Cancelled")}
                    >
                      Hủy đơn
                    </button>
                  )}
                {!admin && (
                  <Link to="/inbox" className="underline">
                    Nhắn tin cho cửa hàng
                  </Link>
                )}
              </div>
            </details>
          ))
        )}
        {!admin && (
          <Link to="/products" className="block mt-8 underline">
            Tiếp tục mua sắm
          </Link>
        )}
      </main>
    </>
  );
}
