import { useState, useEffect } from "react";
import axiosClient from "../../api/axiosClient";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { Photo } from "../../components/ProductCard";

const EMPTY_FORM = {
  stockQuantity: 0,
  name: "",
  description: "",
  price: "",
  categoryId: "",
  imageUrl: "",
};

export default function AdminProducts() {
  const [query, setQuery] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [categories, setCategories] = useState([]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const data = await axiosClient.get("/products?pageSize=100");
      for (let page = 2; page <= data.TotalPages; page++) {
        const more = await axiosClient.get(
          "/products?pageSize=100&page=" + page,
        );
        data.Data.push(...more.Data);
      }
      let list = Array.isArray(data)
        ? data
        : Array.isArray(data.data)
          ? data.data
          : Array.isArray(data.Data)
            ? data.Data
            : [];
      list = list.map((p) => ({
        ...p,
        category: p.category?.name || "General",
      }));
      setProducts(list);
    } catch {
      toast.error("Không tải được danh sách sản phẩm");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(fetchProducts);
    axiosClient
      .get("/products/categories")
      .then((data) => setCategories(data.Data || []))
      .catch(() => toast.error("Không tải được danh mục sản phẩm"));
  }, []);

  const openCreate = () => {
    setEditProduct(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (p) => {
    setEditProduct(p);
    setForm({
      name: p.name,
      description: p.description,
      stockQuantity: p.stockQuantity,
      price: p.price,
      categoryId: p.categoryId,
      imageUrl: p.imageUrl,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    const price = Number(form.price);
    const categoryId = Number(form.categoryId);
    if (!form.name.trim() || !form.description.trim()) {
      toast.error("Vui lòng nhập tên và mô tả sản phẩm!");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      toast.error("Giá sản phẩm phải lớn hơn 0!");
      return;
    }
    if (!Number.isInteger(categoryId) || categoryId < 1) {
      toast.error("Vui lòng chọn danh mục!");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        price,
        categoryId,
        previousStock: editProduct?.stockQuantity,
      };
      if (editProduct) {
        await axiosClient.put(`/admin/products/${editProduct.id}`, payload);
        toast.success("Đã cập nhật sản phẩm!");
      } else {
        await axiosClient.post("/admin/products", payload);
        toast.success("Đã thêm sản phẩm!");
      }
      setShowModal(false);
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || "Lưu thất bại!");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Ngừng bán sản phẩm này? Đơn hàng đã đặt vẫn được giữ lại."))
      return;
    try {
      await axiosClient.delete(`/admin/products/${id}`);
      toast.success("Đã ngừng bán sản phẩm!");
      fetchProducts();
    } catch {
      toast.error("Xóa thất bại!");
    }
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    setUploading(true);
    try {
      const data = await axiosClient.post("/products/upload-image", formData, {
        headers: { "Content-Type": undefined },
      });
      setForm((current) => ({ ...current, imageUrl: data.ImageUrl }));
      toast.success("Đã tải ảnh lên!");
    } catch (error) {
      toast.error(error.response?.data?.Message || "Tải ảnh thất bại!");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  return (
    <div>
      <div className="inventory-header flex items-center justify-between mb-8">
        <h1 className="font-['Montserrat'] text-[24px] font-black uppercase tracking-tight text-ink">
          Sản phẩm
        </h1>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-on-primary text-[12px] font-bold uppercase tracking-widest rounded hover:bg-primary-hover transition-colors"
        >
          <Plus size={16} /> Thêm sản phẩm
        </button>
      </div>

      <div className="flex flex-wrap gap-4 items-center mb-6">
        <input
          type="search"
          className="field max-w-md"
          placeholder="Tìm theo tên sản phẩm…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="text-sm">
          <input
            type="checkbox"
            checked={lowStock}
            onChange={(e) => setLowStock(e.target.checked)}
          />{" "}
          Tồn kho từ 5 trở xuống
        </label>
      </div>
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-16 bg-soft animate-pulse rounded-lg"
            />
          ))}
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-line bg-subtle">
                <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-muted">
                  Ảnh
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-muted">
                  Tên
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-muted">
                  Danh mục
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-muted">
                  Giá
                </th>
                <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-widest text-muted">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {products
                .filter(
                  (p) =>
                    (!lowStock || p.stockQuantity <= 5) &&
                    p.name.toLowerCase().includes(query.trim().toLowerCase()),
                )
                .map((p, i) => (
                  <tr
                    key={p.id}
                    className={`border-b border-line last:border-0 ${i % 2 === 0 ? "" : "bg-stripe"}`}
                  >
                    <td className="px-4 py-3">
                      <div className="w-10 h-12 bg-soft rounded overflow-hidden">
                        <Photo product={p} />
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-[13px] text-ink">
                      {p.name}
                      <p className="font-normal text-secondary">
                        Tồn kho · {p.stockQuantity}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[12px] text-muted">
                      {p.category}
                    </td>
                    <td className="px-4 py-3 font-['PT_Mono'] font-bold text-[13px] text-ink">
                      {(p.price / 1000).toLocaleString()}K
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEdit(p)}
                          className="p-1.5 text-muted hover:text-primary transition-colors"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="p-1.5 text-muted hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal thêm/sửa */}
      {showModal && (
        <div className="product-modal fixed inset-0 bg-veil flex items-center justify-center z-50 px-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleSave();
            }}
            className="bg-surface rounded-lg w-full max-w-md max-h-[calc(100vh-32px)] overflow-y-auto p-6 shadow-xl"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-['Montserrat'] text-[16px] font-black uppercase tracking-tight text-ink">
                {editProduct ? "Sửa sản phẩm" : "Thêm sản phẩm"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-muted hover:text-primary"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              {[
                { label: "Tên sản phẩm", key: "name", type: "text" },
                { label: "Tồn kho", key: "stockQuantity", type: "number" },
                { label: "Giá (VNĐ)", key: "price", type: "number" },
              ].map(({ label, key, type }) => (
                <div key={key}>
                  <label
                    htmlFor={`product-${key}`}
                    className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1"
                  >
                    {label}
                  </label>
                  <input
                    id={`product-${key}`}
                    type={type}
                    min={key === "stockQuantity" ? 0 : 1}
                    required
                    value={form[key]}
                    onChange={(e) =>
                      setForm({ ...form, [key]: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-control focus:border-primary outline-none transition-colors rounded"
                  />
                </div>
              ))}

              <div>
                <label
                  htmlFor="product-category"
                  className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1"
                >
                  Danh mục
                </label>
                <select
                  id="product-category"
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm({ ...form, categoryId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-control focus:border-primary outline-none transition-colors rounded"
                >
                  <option value="">Chọn danh mục</option>
                  {categories.map((category) => (
                    <option key={category.Id} value={category.Id}>
                      {category.Name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1">
                  Ảnh sản phẩm
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  disabled={uploading}
                  className="w-full text-sm file:mr-3 file:border-0 file:bg-primary file:px-3 file:py-2 file:text-on-primary file:text-xs file:font-bold file:uppercase"
                />
                <p className="mt-1 text-[11px] text-muted">
                  JPG, PNG hoặc WebP, tối đa 5 MB.
                </p>
                {form.imageUrl && (
                  <div className="mt-3 h-32 w-24 overflow-hidden rounded border border-line">
                    <Photo product={form} alt="Xem trước ảnh sản phẩm" />
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="product-description"
                  className="block text-[10px] font-bold uppercase tracking-widest text-muted mb-1"
                >
                  Mô tả
                </label>
                <textarea
                  id="product-description"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  rows={3}
                  className="w-full px-3 py-2 text-sm border border-control focus:border-primary outline-none transition-colors rounded resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 py-2.5 border border-line text-ink text-[12px] font-bold uppercase tracking-widest rounded hover:bg-subtle transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="flex-1 py-2.5 bg-primary text-on-primary text-[12px] font-bold uppercase tracking-widest rounded hover:bg-primary-hover disabled:bg-disabled transition-colors"
              >
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
