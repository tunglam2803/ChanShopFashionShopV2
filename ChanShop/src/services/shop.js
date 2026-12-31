import { useSyncExternalStore } from "react";
import toast from "react-hot-toast";

export function session() {
  try {
    const data = sessionStorage.access_token
      .split(".")[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const user = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      ),
    );
    return user.exp * 1000 > Date.now() ? user : null;
  } catch {
    return null;
  }
}
const subscribe = (update) => {
  window.addEventListener("storage", update);
  window.addEventListener("shop", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("shop", update);
  };
};
function decode(value) {
  try {
    const data = JSON.parse(value);
    return Array.isArray(data) ? data.filter((item) => item?.id) : [];
  } catch {
    return [];
  }
}
export function useList(key) {
  return decode(
    useSyncExternalStore(subscribe, () => localStorage.getItem(key)),
  );
}
export function save(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
  if (key === "cart") localStorage.removeItem("checkoutKey");
  window.dispatchEvent(new Event("shop"));
}
export const money = (value) => Number(value).toLocaleString("vi-VN") + " ₫";
export const sizes = (product) =>
  product.category?.name === "Phụ kiện" ? ["One Size"] : ["S", "M", "L", "XL"];
export function add(product, size, quantity = 1) {
  if (!sizes(product).includes(size))
    return toast.error("Vui lòng chọn kích cỡ");
  const cart = decode(localStorage.cart);
  const count = cart
    .filter((i) => i.id === product.id)
    .reduce((n, i) => n + i.quantity, 0);
  if (count + quantity > Math.min(product.stockQuantity, 99))
    return toast.error("Số lượng vượt quá hàng có sẵn hoặc giới hạn 99");
  const line = cart.find((i) => i.id === product.id && i.size === size);
  if (!line && cart.length >= 100)
    return toast.error("Giỏ hàng đã đủ 100 dòng");
  if (line) line.quantity += quantity;
  else cart.push({ ...product, size, quantity });
  save("cart", cart);
  toast.success("Đã thêm vào giỏ hàng");
}
export const wishlistKey = () => "favorites-" + (session()?.sub || "guest");
