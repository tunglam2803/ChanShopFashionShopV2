import {
  Link,
  useSearchParams,
  useParams,
  useNavigate,
} from "react-router-dom";
import Header from "../components/Header";
import ProductCard from "../components/ProductCard";
import { useData } from "../hooks/useData";
import { useList, wishlistKey } from "../services/shop";
import toast from "react-hot-toast";

export default function CategoryPage({ favorites = false }) {
  const [params] = useSearchParams();
  const { category } = useParams();
  const navigate = useNavigate();
  const categories = useData("/products/categories");
  const list = categories.data?.Data || [];
  const name =
    { pants: "Quần Nam", shirts: "Áo Nam", accessories: "Phụ kiện" }[
      category
    ] || category;
  const query = new URLSearchParams(params);
  if (category)
    query.set("categoryId", list.find((c) => c.Name === name)?.Id || "0");
  query.set("pageSize", "12");
  const saved = useList(wishlistKey());
  const results = useData(
    favorites
      ? saved.length
        ? "/products?pageSize=100&ids=" +
          saved
            .slice(0, 100)
            .map((i) => i.id)
            .join(",")
        : null
      : "/products?" + query,
  );
  const data = results.data;
  const products = favorites && !saved.length ? [] : data?.Data;
  function search(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (
      form.get("maxPrice") &&
      Number(form.get("minPrice")) > Number(form.get("maxPrice"))
    )
      return toast.error("Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu");
    navigate(
      "/products?" + new URLSearchParams([...form].filter(([, v]) => v)),
    );
  }
  function page(n) {
    query.set("page", n);
    navigate("/products?" + query);
  }
  return (
    <>
      <Header />
      <main className="catalog wrap">
        <h1 className="heading text-[48px] tracking-tighter">
          {favorites ? "Yêu thích" : name || "Bộ sưu tập"}
        </h1>
        {!favorites && (
          <form
            key={query.toString() + list.length}
            onSubmit={search}
            className="catalog-filters grid grid-cols-2 lg:grid-cols-6 gap-3 mb-8 items-end"
          >
            <input
              autoFocus={params.has("search")}
              name="q"
              maxLength="120"
              aria-label="Tìm kiếm"
              placeholder="Tên sản phẩm"
              defaultValue={query.get("q") || ""}
              className="field col-span-2"
            />
            <select
              name="categoryId"
              aria-label="Danh mục"
              defaultValue={query.get("categoryId") || ""}
              className="field"
            >
              <option value="">Mọi danh mục</option>
              {list.map((c) => (
                <option key={c.Id} value={c.Id}>
                  {c.Name}
                </option>
              ))}
            </select>
            {["minPrice", "maxPrice"].map((k, i) => (
              <input
                key={k}
                name={k}
                type="number"
                min="0"
                max="100000000000"
                placeholder={i ? "Đến (₫)" : "Từ (₫)"}
                aria-label={i ? "Giá tối đa" : "Giá tối thiểu"}
                defaultValue={query.get(k) || ""}
                className="field"
              />
            ))}
            <select
              name="sort"
              aria-label="Sắp xếp"
              defaultValue={query.get("sort") || ""}
              className="field"
            >
              <option value="">Mới nhất</option>
              <option value="asc">Giá tăng dần</option>
              <option value="desc">Giá giảm dần</option>
              <option value="name">Tên A – Z</option>
            </select>
            <label className="text-sm self-center">
              <input
                name="available"
                type="checkbox"
                value="1"
                defaultChecked={query.has("available")}
              />{" "}
              Còn hàng
            </label>
            <button className="action">Tìm kiếm</button>
            <Link to="/products" className="text-sm underline self-center">
              Bỏ lọc
            </Link>
          </form>
        )}
        {categories.error && (
          <button className="underline" onClick={categories.retry}>
            Thử tải lại danh mục
          </button>
        )}
        {results.error ? (
          <button onClick={results.retry}>{results.error} Thử lại</button>
        ) : !products ? (
          <p>Đang tải…</p>
        ) : products.length ? (
          <>
            <p className="mb-5 cap text-secondary">
              {products && favorites ? products.length : data.TotalItems} sản
              phẩm
            </p>
            <div className="grid-shop">
              {products.map((p) => (
                <ProductCard product={p} key={p.id} />
              ))}
            </div>
          </>
        ) : (
          <div className="panel">
            Chưa có sản phẩm.{" "}
            <Link className="underline" to="/products">
              Xem bộ sưu tập
            </Link>
          </div>
        )}
        {data?.TotalPages > 1 && (
          <div className="flex justify-center gap-5 items-center mt-10">
            <button
              className="action"
              disabled={data.CurrentPage === 1}
              onClick={() => page(data.CurrentPage - 1)}
            >
              Trước
            </button>
            {data.CurrentPage} / {data.TotalPages}
            <button
              className="action"
              disabled={data.CurrentPage >= data.TotalPages}
              onClick={() => page(data.CurrentPage + 1)}
            >
              Sau
            </button>
          </div>
        )}
      </main>
    </>
  );
}
