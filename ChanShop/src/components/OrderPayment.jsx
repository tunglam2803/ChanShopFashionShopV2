import { useRef, useState, useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Copy, CircleCheck } from "lucide-react";
import toast from "react-hot-toast";
import api from "../api/axiosClient";
import { money } from "../services/shop";
import { vietQR } from "../utils/vietqr";

function CopyField({ label, value, display }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(String(value));
      toast.success("Đã sao chép");
    } catch {
      toast.error("Hãy chọn và sao chép thông tin trực tiếp.");
    }
  }
  return (
    <div className="flex justify-between items-center gap-2">
      <div className="min-w-0">
        <dt className="text-detail text-xs">{label}</dt>
        <dd className="font-['PT_Mono'] font-bold break-all select-all">
          {display || value}
        </dd>
      </div>
      <button
        type="button"
        aria-label={"Sao chép " + label}
        onClick={copy}
        className="p-2 hover:bg-chip rounded"
      >
        <Copy size={16} />
      </button>
    </div>
  );
}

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
  const bank = o.receiver;
  const qr = bank && vietQR(bank, o.totalAmount, o.paymentReference);
  async function confirmBank(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    if (
      !window.confirm(
        "Bạn đã kiểm tra sao kê và nhận đủ " +
          money(o.totalAmount) +
          " cho đơn #" +
          o.id +
          "?",
      )
    )
      return;
    setBusy(true);
    try {
      await api.put("/admin/orders/" + o.id + "/bank-payment", {
        reference: o.paymentReference,
        amount: Number(fields.get("amount")),
        transaction: fields.get("transaction").trim(),
      });
      toast.success("Đã ghi nhận thanh toán");
      refresh();
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Không ghi nhận được giao dịch.",
      );
    } finally {
      setBusy(false);
    }
  }
  const wallet = o.paymentMethod === "ZaloPay" ? "ZaloPay" : "MoMo";
  async function openWallet() {
    setBusy(true);
    try {
      const { payUrl } = await api.post(
        "/payments/orders/" + o.id + "/" + wallet.toLowerCase(),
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
      ) : o.paymentMethod === "Bank" && bank ? (
        <>
          <b className="font-['Montserrat']">Chuyển khoản ngân hàng · VietQR</b>
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            {!admin && qr && (
              <div className="w-full max-w-[220px] mx-auto text-center">
                <QRCodeCanvas
                  ref={qrCanvas}
                  value={qr}
                  level="M"
                  marginSize={4}
                  size={540}
                  style={{ width: "100%", height: "auto" }}
                  aria-label={"VietQR đơn " + o.id}
                />
                <button
                  type="button"
                  className="underline"
                  onClick={downloadQR}
                >
                  Tải mã QR
                </button>
              </div>
            )}
            <dl className="grow space-y-3 min-w-0">
              <div>
                <dt className="text-detail text-xs">{bank.name}</dt>
                <dd className="break-words font-bold">{bank.holder}</dd>
              </div>
              <CopyField label="Số tài khoản" value={bank.account} />
              <CopyField
                label="Số tiền"
                value={o.totalAmount}
                display={money(o.totalAmount)}
              />
              <CopyField
                label="Nội dung chuyển khoản"
                value={o.paymentReference}
              />
            </dl>
          </div>
          {admin ? (
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={confirmBank}>
              <label>
                Số tiền thực nhận (₫)
                <input
                  required
                  type="number"
                  min="1"
                  name="amount"
                  className="field"
                />
              </label>
              <label>
                Mã giao dịch trên sao kê
                <input
                  required
                  name="transaction"
                  maxLength="60"
                  className="field"
                />
              </label>
              <button className="action sm:col-span-2" disabled={busy}>
                Xác nhận đã nhận tiền
              </button>
            </form>
          ) : (
            <p className="text-detail">
              Kiểm tra đúng tên người nhận và giữ nguyên nội dung chuyển khoản.
              Nếu đã chuyển, vui lòng chờ cửa hàng đối soát và không chuyển thêm
              lần nữa.
            </p>
          )}
        </>
      ) : (
        <>
          {o.paymentExpiresAt && (
            <p>
              Liên kết ZaloPay hết hạn lúc{" "}
              {new Date(o.paymentExpiresAt).toLocaleString("vi-VN")}. Nếu đã trả
              tiền, hãy kiểm tra trạng thái trước khi thử lại.
            </p>
          )}
          <p className="break-words">
            Chờ {wallet} xác nhận · {o.paymentReference}
          </p>
          {!admin && (
            <button className="action" disabled={busy} onClick={openWallet}>
              {busy ? "Đang mở…" : "Tiếp tục trên " + wallet}
            </button>
          )}
        </>
      )}
      {!o.paidAt && o.status === "Pending" && (
        <button type="button" className="block underline" onClick={refresh}>
          Kiểm tra trạng thái
        </button>
      )}
    </section>
  );
}
