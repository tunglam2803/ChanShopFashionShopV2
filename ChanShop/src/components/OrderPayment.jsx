import { useRef, useState, useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { CircleCheck } from "lucide-react";
import toast from "react-hot-toast";
import api from "../api/axiosClient";
import { money } from "../services/shop";
function PayOSPayment({ order, admin, download, canvas }) {
  const [now, setNow] = useState(Date.now);
  const remaining = Math.max(
    0,
    Math.ceil((Date.parse(order.paymentExpiresAt) - now) / 1000),
  );
  const running = remaining > 0;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  if (!running)
    return (
      <p className="text-amber-800">
        Mã payOS đã hết hạn. Vui lòng không chuyển thêm tiền. Đơn đang chờ đối
        soát.
      </p>
    );
  return (
    <>
      <div className="flex flex-wrap justify-between gap-2 font-bold">
        <span>payOS · {money(order.totalAmount)}</span>
        <span className="tabular-nums text-primary" role="timer">
          Còn {String(Math.floor(remaining / 60)).padStart(2, "0")}:
          {String(remaining % 60).padStart(2, "0")}
        </span>
      </div>
      {!admin && order.payosQr && order.payosUrl && (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
          <div className="w-full max-w-[220px] shrink-0 text-center">
            <QRCodeCanvas
              ref={canvas}
              value={order.payosQr}
              level="M"
              marginSize={4}
              size={540}
              style={{ width: "100%", height: "auto" }}
              aria-label={"QR payOS đơn " + order.id}
            />
            <button type="button" className="underline mt-2" onClick={download}>
              Tải mã QR
            </button>
          </div>
          <div className="space-y-4">
            <p>
              Quét mã bằng ứng dụng ngân hàng hoặc mở trang thanh toán payOS.
              Kiểm tra người nhận và giữ nguyên số tiền, nội dung chuyển khoản.
            </p>
            <a className="action" href={order.payosUrl}>
              Mở payOS
            </a>
          </div>
        </div>
      )}
      <p className="text-detail" role="status">
        Chờ xác nhận tự động. Nếu đã chuyển tiền, vui lòng không chuyển lại.
      </p>
    </>
  );
}

export default function OrderPayment({ order: o, admin, refresh }) {
  const qrCanvas = useRef(null);
  function downloadQR() {
    const link = document.createElement("a");
    link.download = "ChanShop-" + o.paymentReference + ".png";
    link.href = qrCanvas.current.toDataURL("image/png");
    link.click();
  }
  const [busy, setBusy] = useState(false);
  if (!o.paymentReference) return null;
  const wallet = o.paymentMethod;
  async function openWallet() {
    setBusy(true);
    try {
      const { payUrl } = await api.post(
        "/payments/orders/" + o.id + "/momo",
        {},
        { timeout: 45000 },
      );
      window.location.assign(payUrl);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Chưa mở được " + wallet + ".",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="my-4 border border-edge rounded p-4 space-y-3">
      {o.gatewayMode === "sandbox" && (
        <p className="font-bold text-amber-800">
          {wallet} thử nghiệm · Không giao hàng thật
        </p>
      )}
      {o.paidAt ? (
        <>
          <b
            className="text-green-800 inline-flex items-center gap-2"
            role="status"
          >
            {o.paymentMethod === "payOS" && (
              <CircleCheck
                className="payos-success shrink-0"
                aria-hidden="true"
              />
            )}
            Đã thanh toán · {new Date(o.paidAt).toLocaleString("vi-VN")}
          </b>
          {o.transactionId && (
            <p className="break-all">Giao dịch {o.transactionId}</p>
          )}
          {o.status === "Cancelled" && (
            <p className="text-red-700">
              Thanh toán đến sau khi hủy đơn. Liên hệ cửa hàng để đối soát và
              hoàn tiền.
            </p>
          )}
        </>
      ) : o.status === "Cancelled" ? (
        <b>Đơn đã hủy. Vui lòng không chuyển tiền.</b>
      ) : o.paymentMethod === "payOS" ? (
        <PayOSPayment
          order={o}
          admin={admin}
          download={downloadQR}
          canvas={qrCanvas}
        />
      ) : o.paymentMethod === "MoMo" ? (
        <>
          <p className="break-words">
            Chờ {wallet} xác nhận · {o.paymentReference}
          </p>
          {!admin && (
            <button className="action" disabled={busy} onClick={openWallet}>
              {busy ? "Đang mở…" : "Tiếp tục trên " + wallet}
            </button>
          )}
        </>
      ) : (
        <p>Phương thức này đã ngừng hỗ trợ. Vui lòng liên hệ cửa hàng nếu đã thanh toán.</p>
      )}
      {!o.paidAt && o.status === "Pending" && (
        <button type="button" className="block underline" onClick={refresh}>
          Kiểm tra trạng thái
        </button>
      )}
    </section>
  );
}
