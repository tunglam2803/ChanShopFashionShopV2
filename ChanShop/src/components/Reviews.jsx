import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../api/axiosClient";
import { useData } from "../hooks/useData";
import { session } from "../services/shop";

export function ReviewForm({ id, onSaved }) {
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    try {
      await api.put("/products/" + id + "/review", {
        rating: Number(values.get("rating")),
        comment: values.get("comment"),
      });
      form.reset();
      form.closest("details").open = false;
      onSaved?.();
      toast.success("Đã lưu đánh giá");
    } catch (err) {
      toast.error(err.response?.data?.message || "Không thể lưu đánh giá");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="my-2">
      <summary className="underline">Viết đánh giá</summary>
      <form className="mt-4" onSubmit={submit}>
        <label>
          Chất lượng sản phẩm
          <select className="field" name="rating">
            {[5, 4, 3, 2, 1].map((n) => (
              <option value={n} key={n}>
                {n} sao
              </option>
            ))}
          </select>
        </label>
        <textarea
          required
          className="field mb-3"
          name="comment"
          placeholder="Cảm nhận của bạn về sản phẩm"
          aria-label="Nhận xét"
          maxLength="1000"
        />
        <p className="text-xs text-secondary mb-4">
          Mỗi tài khoản có một đánh giá cho sản phẩm này. Gửi lại để cập nhật.
        </p>
        <button disabled={busy} className="action">
          Gửi đánh giá
        </button>
      </form>
    </details>
  );
}

export default function Reviews({ id }) {
  const { data, error, retry } = useData("/products/" + id + "/reviews");
  if (!data)
    return error ? <button onClick={retry}>Thử tải lại đánh giá</button> : null;
  return (
    <section className="text-sm border-t border-edge pt-6">
      <h2 className="cap mb-3">Đánh giá từ người mua ({data.total})</h2>
      {data.total > 0 ? (
        <strong>{data.average.toFixed(1)} / 5 ★</strong>
      ) : (
        <p>Chưa có đánh giá.</p>
      )}
      {session() ? (
        <ReviewForm id={id} onSaved={retry} />
      ) : (
        <Link
          className="underline"
          to="/login"
          state={{ from: "/product/" + id }}
        >
          Đăng nhập để đánh giá sau khi nhận hàng
        </Link>
      )}
      {data.items.map((r, index) => (
        <article key={index} className="border-b border-divider py-4">
          <div className="flex flex-wrap items-center gap-3">
            <b>{r.author}</b>
            {"★".repeat(r.rating)}
            <span className="text-secondary">
              {new Date(r.updatedAt).toLocaleDateString("vi-VN")}
            </span>
          </div>
          <p className="mt-2 break-words">{r.comment}</p>
        </article>
      ))}
    </section>
  );
}
