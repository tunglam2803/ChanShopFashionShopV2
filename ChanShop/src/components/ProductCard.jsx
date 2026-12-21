import toast from "react-hot-toast";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, ShoppingCart, Shirt } from "lucide-react";
import { resolveAssetUrl } from "../utils/assetUrl";
import {
  add,
  money,
  save,
  sizes,
  useList,
  wishlistKey,
} from "../services/shop";

export function Photo({ product, alt = product.name }) {
  const [failed, setFailed] = useState("");
  const src = resolveAssetUrl(product.imageUrl || product.image);
  return src && failed !== src ? (
    <img
      loading="lazy"
      src={src}
      alt={alt}
      className="w-full h-full object-cover"
      onError={() => setFailed(src)}
    />
  ) : (
    <div className="missing-photo bg-chip text-faded w-full h-full grid place-items-center">
      <Shirt size="32%" strokeWidth={1} />
    </div>
  );
}
export function Favorite({ product }) {
  const key = wishlistKey();
  const list = useList(key);
  const liked = list.some((p) => p.id === product.id);
  return (
    <button
      aria-label="Yêu thích"
      aria-pressed={liked}
      onClick={() =>
        !liked && list.length >= 100
          ? toast.error("Đã lưu tối đa 100 sản phẩm")
          : save(
              key,
              liked
                ? list.filter((p) => p.id !== product.id)
                : [product, ...list],
            )
      }
      className="favorite-button p-2 rounded-full bg-surface hover:text-red-600"
    >
      <Heart size={18} fill={liked ? "currentColor" : "none"} />
    </button>
  );
}
export default function ProductCard({ product }) {
  const options = sizes(product);
  const [size, setSize] = useState(options.length === 1 ? options[0] : "");
  return (
    <article className="product-card relative flex flex-col group min-w-0">
      <Link to={"/product/" + product.id} className="grow">
        <div className="product-media aspect-3/4 overflow-hidden border border-edge rounded grayscale group-hover:grayscale-0 transition duration-500">
          <Photo product={product} />
        </div>
        <div className="flex flex-wrap justify-between gap-1 mt-4 text-xs">
          <span className="cap text-secondary">{product.category?.name}</span>
          <b className="font-['PT_Mono'] text-[14px] font-bold">{money(product.price)}</b>
        </div>
        <h3 className="mt-2 mb-4 font-['Montserrat'] text-[14px] uppercase font-bold tracking-tight leading-snug break-words">
          {product.name}
        </h3>
      </Link>
      <div className="absolute top-2 right-2">
        <Favorite product={product} />
      </div>
      {product.stockQuantity > 0 ? (
        <>
          <select
            aria-label="Kích cỡ"
            className="field mb-2 text-[13px] font-bold uppercase tracking-wide"
            value={size}
            onChange={(e) => setSize(e.target.value)}
          >
            {options.length > 1 && <option value="">Chọn kích cỡ</option>}
            {options.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button className="action px-1" onClick={() => add(product, size)}>
            <ShoppingCart size={15} />
            Thêm vào giỏ
          </button>
        </>
      ) : (
        <button className="action" disabled>
          Hết hàng
        </button>
      )}
    </article>
  );
}
