import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Header from "../components/Header";
import { Photo } from "../components/ProductCard";
import { useList, save, money } from "../services/shop";
import { useData } from "../hooks/useData";
import api from "../api/axiosClient";
import DeliveryFields from "../components/DeliveryFields";

export default function CartPage({ checkout = false }) {
  const cart = useList("cart");
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState("cod");
  const methods = useData(checkout ? "/payments/methods" : null);
  const profile = useData(checkout ? "/Auth/profile" : null);
  const navigate = useNavigate();
  const ids = [...new Set(cart.map((p) => p.id))];
  const { data, error, retry } = useData(
    ids.length ? "/products?pageSize=100&ids=" + ids.join(",") : null,
  );
  const lines = cart.map((line) => {
    const product = data?.Data.find((p) => p.id === line.id);
    const count = cart
      .filter((p) => p.id === line.id)
      .reduce((n, p) => n + p.quantity, 0);
    const limit = Math.min(product?.stockQuantity || 0, 99);
    return {
      ...line,
      ...product,
      limit,
      count,
      invalid: count > limit,
      changed: product && product.price !== line.price,
    };
  });
  const total = lines.reduce((n, i) => n + i.price * i.quantity, 0);
  const blocked = !data || lines.some((i) => i.invalid || i.changed);
  function adjust(index, delta) {
    save(
      "cart",
      delta
        ? cart.map((v, i) =>
            i === index ? { ...v, quantity: v.quantity + delta } : v,
          )
        : cart.filter((_, i) => i !== index),
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (busy || blocked) return;
    setBusy(true);
    try {
      const requestKey = (localStorage.checkoutKey ||= Array.from(
        crypto.getRandomValues(new Uint8Array(16)),
        (v) => v.toString(16).padStart(2, "0"),
      ).join(""));
      const { orderId, payUrl, message } = await api.post(
        "/payments/" + method,
        {
          ...Object.fromEntries(new FormData(e.currentTarget)),
          requestKey,
          items: lines.map(({ id, quantity, size, price }) => ({
            id,
            quantity,
            size,
            price,
          })),
        },
        { timeout: 45000 },
      );
      if (localStorage.checkoutKey === requestKey) save("cart", []);
      if (payUrl) {
        window.location.assign(payUrl);
        return;
      }
      if (message && (method === "checkout" || method === "zalopay"))
        toast.error(message);
      else
        toast.success(
          method === "bank" || method === "payos"
            ? "Đã tạo đơn. Vui lòng chuyển khoản theo mã QR."
            : "Đặt hàng thành công",
        );
      navigate("/orders?order=" + orderId, { replace: true });
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          "Chưa xác nhận được đơn. Kiểm tra Đơn hàng trước khi thử lại.",
      );
      retry();
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header />
      <main className="wrap">
        <h1 className="heading text-[32px]">
          {checkout ? "Thanh toán" : "Giỏ hàng"}
        </h1>
        {!cart.length ? (
          <div className="panel">
            Giỏ hàng còn trống.{" "}
            <Link to="/products" className="underline">
              Tiếp tục mua sắm
            </Link>
          </div>
        ) : (
          <form
            onSubmit={submit}
            className="grid lg:grid-cols-[1.5fr_1fr] gap-8 items-start"
          >
            <div>
              {checkout && (
                <section className="panel mb-6">
                  <h2 className="cap mb-5 font-['Montserrat'] text-[16px] font-black">
                    Thông tin nhận hàng
                  </h2>
                  {profile.data ? (
                    <DeliveryFields profile={profile.data} checkout />
                  ) : (
                    <button type="button" onClick={profile.retry}>
                      {profile.error ? "Thử tải lại thông tin" : "Đang tải…"}
                    </button>
                  )}
                </section>
              )}
              {error && (
                <button type="button" className="underline" onClick={retry}>
                  {error} Thử lại
                </button>
              )}
              {lines.map((line, index) => (
                <div
                  key={line.id + line.size}
                  className="flex gap-4 py-5 border-b border-edge"
                >
                  <Link
                    className="w-20 h-26 shrink-0"
                    to={"/product/" + line.id}
                  >
                    <Photo product={line} />
                  </Link>
                  <div className="grow text-sm min-w-0">
                    <div className="flex justify-between flex-wrap gap-1">
                      <b className="font-['Montserrat'] uppercase tracking-tight">
                        {line.name}
                      </b>
                      <b className="font-['PT_Mono']">
                        {money(line.price * line.quantity)}
                      </b>
                    </div>
                    <p className="text-secondary my-2">
                      {line.size} · {money(line.price)} × {line.quantity}
                    </p>
                    {data && line.invalid && (
                      <p className="text-red-700">
                        Còn tối đa {line.limit} sản phẩm. Vui lòng sửa giỏ hàng.
                      </p>
                    )}
                    {line.changed && (
                      <p className="text-amber-800">
                        Giá mới • {money(line.price)}
                      </p>
                    )}
                    {!checkout && (
                      <div className="flex gap-3 items-center">
                        <button
                          type="button"
                          className="border border-field w-8 h-8"
                          disabled={line.quantity <= 1}
                          onClick={() => adjust(index, -1)}
                        >
                          −
                        </button>
                        {line.quantity}
                        <button
                          type="button"
                          className="border border-field w-8 h-8"
                          disabled={line.count >= line.limit}
                          onClick={() => adjust(index, 1)}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          aria-label="Xóa"
                          className="ml-auto"
                          onClick={() => adjust(index, 0)}
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <aside className="panel space-y-5 lg:sticky lg:top-24">
              <h2 className="cap font-['Montserrat'] text-[16px] font-black">
                Tóm tắt đơn hàng
              </h2>
              <div className="flex justify-between text-sm">
                Vận chuyển <span>Miễn phí</span>
              </div>
              <div className="flex justify-between border-t border-edge pt-5 font-bold">
                <span className="font-['Montserrat'] font-black uppercase tracking-tight">
                  Tổng cộng
                </span>
                <span className="font-['PT_Mono'] text-[20px]">
                  {money(total)}
                </span>
              </div>
              {checkout && (
                <fieldset disabled={busy} className="space-y-2">
                  <legend className="font-['Montserrat'] font-bold mb-3">
                    Phương thức thanh toán
                  </legend>
                  {[
                    [
                      "cod",
                      "Thanh toán khi nhận hàng",
                      "Trả tiền mặt khi nhận hàng.",
                      true,
                    ],
                    [
                      "payos",
                      "payOS · QR ngân hàng",
                      "Quét mã trong 15 phút. Tự động xác nhận khi nhận đủ tiền.",
                      methods.data?.payos,
                    ],
                    [
                      "bank",
                      "Chuyển khoản VietQR",
                      "Quét mã sau khi đặt đơn. Cửa hàng kiểm tra giao dịch.",
                      methods.data?.bank,
                    ],
                    [
                      "checkout",
                      "Ví MoMo" +
                        (methods.data?.momo === "sandbox"
                          ? " (thử nghiệm)"
                          : ""),
                      "Chuyển đến MoMo để thanh toán.",
                      methods.data?.momo,
                    ],
                    [
                      "zalopay",
                      "Ví ZaloPay" +
                        (methods.data?.zalopay === "sandbox"
                          ? " (thử nghiệm)"
                          : ""),
                      "Chuyển đến ZaloPay để thanh toán.",
                      methods.data?.zalopay,
                    ],
                  ].map(([value, label, hint, enabled]) => (
                    <label
                      key={value}
                      className={
                        "flex items-start gap-3 rounded border p-3 text-sm " +
                        (method === value ? "border-badge" : "border-edge") +
                        (enabled ? " cursor-pointer" : " text-secondary")
                      }
                    >
                      <input
                        type="radio"
                        name="payment"
                        className="mt-1 accent-badge"
                        disabled={!enabled}
                        value={value}
                        checked={method === value}
                        onChange={() => setMethod(value)}
                      />
                      <span>
                        <b>{label}</b>
                        <span className="block text-xs leading-5 mt-1 text-detail">
                          {enabled
                            ? hint
                            : methods.data
                              ? "Chưa khả dụng"
                              : methods.error
                                ? "Không tải được phương thức"
                                : "Đang kiểm tra…"}
                        </span>
                      </span>
                    </label>
                  ))}
                  {methods.error && (
                    <button
                      type="button"
                      className="underline"
                      onClick={methods.retry}
                    >
                      Thử tải lại phương thức
                    </button>
                  )}
                </fieldset>
              )}
              {!checkout && lines.some((i) => i.changed) && (
                <button
                  type="button"
                  className="underline"
                  onClick={() =>
                    save(
                      "cart",
                      cart.map((v, i) => ({ ...v, price: lines[i].price })),
                    )
                  }
                >
                  Chấp nhận giá mới
                </button>
              )}
              {checkout ? (
                <button
                  disabled={busy || blocked || !profile.data}
                  className="action w-full"
                >
                  {busy
                    ? "Đang xử lý…"
                    : method === "bank" || method === "payos"
                      ? "Đặt hàng và nhận mã QR"
                      : method === "zalopay"
                        ? "Thanh toán với ZaloPay"
                        : method === "checkout"
                          ? "Thanh toán với MoMo"
                          : "Đặt hàng"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={blocked}
                  onClick={() => navigate("/checkout")}
                  className="action w-full"
                >
                  Thanh toán
                </button>
              )}
              <Link
                className="block text-center text-sm underline"
                to={checkout ? "/cart" : "/products"}
              >
                {checkout ? "Sửa giỏ hàng" : "Tiếp tục mua sắm"}
              </Link>
            </aside>
          </form>
        )}
      </main>
    </>
  );
}
