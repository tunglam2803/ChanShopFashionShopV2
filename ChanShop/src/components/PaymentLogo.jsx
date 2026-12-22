import { HandCoins } from "lucide-react";
import momo from "../assets/payments/momo.svg";
import payos from "../assets/payments/payos.svg";

export default function PaymentLogo({ method, compact = false }) {
  const name = method?.toLowerCase();
  const cash = name === "cod";
  const logo = name === "payos" ? payos : ["checkout", "momo"].includes(name) ? momo : null;
  if (!cash && !logo) return null;
  return (
    <span
      aria-hidden="true"
      data-payment-logo={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-md border border-edge bg-white ${compact ? "h-7 w-11 p-1" : "h-10 w-14 p-1.5"}`}
    >
      {cash ? (
        <HandCoins className="text-emerald-700" size={compact ? 18 : 25} />
      ) : (
        <img src={logo} alt="" className="h-full w-full object-contain" />
      )}
    </span>
  );
}
