import Reviews from "../components/Reviews";
import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ShoppingCart, ChevronDown, ChevronLeft } from "lucide-react";
import ProductGallery from "../components/ProductGallery";
import { add, sizes as getSizes, money } from "../services/shop";
import axiosClient from "../api/axiosClient";
import Header from "../components/Header";

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState("");
  const [isSizeDropdownOpen, setIsSizeDropdownOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);

  const sizes = product ? getSizes(product) : [];

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      try {
        const data = await axiosClient.get(`/products/${id}`);
        const foundProduct = data.data ?? data.Data;
        setProduct(foundProduct);
        setSelectedSize(getSizes(foundProduct).length === 1 ? "One Size" : "");
        setQuantity(1);
      } catch (err) {
        console.error("Không tải được sản phẩm:", err);
        setProduct(null);
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  const handleAddToCart = () => add(product, selectedSize, quantity);

  if (loading) {
    return (
      <div className="min-h-screen bg-page font-['Roboto'] text-body">
        <Header />
        <div className="max-w-7xl mx-auto py-24 px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            {/* Image Skeleton */}
            <div className="aspect-3/4 bg-soft animate-pulse rounded border border-line"></div>

            {/* Content Skeleton */}
            <div className="space-y-6">
              <div className="h-8 w-1/3 bg-stonewash animate-pulse rounded"></div>
              <div className="h-6 w-1/4 bg-stonewash animate-pulse rounded"></div>
              <div className="h-10 w-1/3 bg-stonewash animate-pulse rounded"></div>

              <div className="space-y-2">
                <div className="h-4 w-full bg-stonewash animate-pulse rounded"></div>
                <div className="h-4 w-5/6 bg-stonewash animate-pulse rounded"></div>
                <div className="h-4 w-4/5 bg-stonewash animate-pulse rounded"></div>
              </div>

              <div className="h-12 w-full bg-stonewash animate-pulse rounded"></div>
              <div className="h-12 w-full bg-stonewash animate-pulse rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-page font-['Roboto'] text-body">
        <Header />
        <div className="max-w-7xl mx-auto py-24 px-6 text-center">
          <p className="text-muted mb-6">Sản phẩm không được tìm thấy</p>
          <Link
            to="/"
            className="inline-block px-6 py-3 bg-primary text-on-primary font-bold uppercase tracking-widest hover:bg-primary-hover transition-colors rounded"
          >
            Quay lại trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-page font-['Roboto'] text-body">
      <Header />

      {/* Breadcrumb */}
      <div className="border-b border-line px-6 py-4">
        <div className="crumbs max-w-7xl mx-auto flex items-center gap-2 text-[13px]">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1 text-muted hover:text-primary transition-colors"
          >
            <ChevronLeft size={16} />
            Quay lại
          </button>
          <span className="text-stonewash">•</span>
          <span className="text-muted">{product.category.name}</span>
          <span className="text-stonewash">•</span>
          <span className="font-bold text-ink">{product.name}</span>
        </div>
      </div>

      {/* Product Details */}
      <main className="max-w-7xl mx-auto py-16 px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          <ProductGallery key={product.id} product={product} />

          <div className="product-info min-w-0 break-words space-y-8">
            {/* Header */}
            <div>
              <p className="text-[13px] text-muted uppercase tracking-widest font-bold mb-2">
                {product.category.name}
              </p>
              <h1 className="font-['Montserrat'] text-[40px] md:text-[48px] font-black uppercase tracking-tighter text-ink leading-[1.1] mb-4">
                {product.name}
              </h1>
              <span className="text-[28px] font-['PT_Mono'] font-bold text-ink">
                {money(product.price)}
              </span>
            </div>

            {/* Description */}
            <div className="space-y-3 border-t border-b border-line py-6">
              <h3 className="font-['Montserrat'] text-[14px] font-bold uppercase tracking-widest text-ink">
                Mô Tả Sản Phẩm
              </h3>
              <p className="text-[14px] leading-relaxed text-muted whitespace-pre-line">
                {product.description ||
                  `Khám phá ${product.name} - một sản phẩm chất lượng cao từ bộ sưu tập ${product.category.name.toLowerCase()} của ChanShop. Thiết kế tối giản với chất liệu thoải mái, phù hợp cho mọi dịp. Sản phẩm được chọn lọc kỹ càng để đảm bảo độ bền và thẩm mỹ.`}
              </p>
            </div>

            {/* Size Selection */}
            <div className="space-y-3">
              <label className="font-['Montserrat'] text-[14px] font-bold uppercase tracking-widest text-ink">
                Chọn Kích Cỡ
              </label>
              <div className="relative">
                <button
                  onClick={() => setIsSizeDropdownOpen(!isSizeDropdownOpen)}
                  className="w-full px-4 py-3 border border-line rounded text-[14px] font-bold uppercase tracking-wide text-ink flex items-center justify-between hover:border-primary transition-colors bg-surface"
                >
                  <span>{selectedSize || "Chọn kích cỡ"}</span>
                  <ChevronDown
                    size={18}
                    className={`transition-transform ${
                      isSizeDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Size Dropdown */}
                {isSizeDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-surface border border-line rounded shadow-lg z-10">
                    {sizes.map((size) => (
                      <button
                        key={size}
                        onClick={() => {
                          setSelectedSize(size);
                          setIsSizeDropdownOpen(false);
                        }}
                        className={`w-full px-4 py-3 text-[14px] font-bold uppercase tracking-wide text-left hover:bg-subtle transition-colors border-b border-line last:border-b-0 ${
                          selectedSize === size
                            ? "size-active bg-primary text-on-primary"
                            : "text-ink"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Size Guide */}
              <p className="text-[12px] text-muted font-bold uppercase tracking-widest">
                Còn {product.stockQuantity} sản phẩm
              </p>
            </div>

            {/* Quantity Selection */}
            <div className="space-y-3">
              <label className="font-['Montserrat'] text-[14px] font-bold uppercase tracking-widest text-ink">
                Số Lượng
              </label>
              <div className="flex items-center gap-3 border border-line rounded w-fit">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="px-4 py-3 text-muted hover:text-primary transition-colors font-bold"
                >
                  −
                </button>
                <span className="px-6 py-3 font-bold text-ink min-w-[60px] text-center border-l border-r border-line">
                  {quantity}
                </span>
                <button
                  disabled={quantity >= Math.min(product.stockQuantity, 99)}
                  onClick={() => setQuantity(quantity + 1)}
                  className="px-4 py-3 text-muted hover:text-primary transition-colors font-bold"
                >
                  +
                </button>
              </div>
            </div>

            {/* Add to Cart Button */}
            <button
              disabled={!product.stockQuantity}
              onClick={handleAddToCart}
              className="w-full px-6 py-4 bg-primary text-on-primary font-['Montserrat'] font-bold uppercase text-[14px] tracking-widest rounded flex items-center justify-center gap-3 hover:bg-primary-hover transition-colors"
            >
              <ShoppingCart size={20} />
              {product.stockQuantity ? "Thêm vào giỏ hàng" : "Hết hàng"}
            </button>

            {/* Additional Info */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-line">
              <div className="text-center">
                <p className="text-[12px] text-muted uppercase font-bold tracking-widest mb-2">
                  Miễn Phí
                </p>
                <p className="text-[13px] font-bold text-ink">
                  Vận Chuyển
                </p>
              </div>
              <div className="text-center border-l border-r border-line">
                <p className="text-[12px] text-muted uppercase font-bold tracking-widest mb-2">
                  30 Ngày
                </p>
                <p className="text-[13px] font-bold text-ink">Đổi Trả</p>
              </div>
              <div className="text-center">
                <p className="text-[12px] text-muted uppercase font-bold tracking-widest mb-2">
                  Hỗ Trợ
                </p>
                <p className="text-[13px] font-bold text-ink">24/7</p>
              </div>
            </div>
            <Reviews key={id} id={id} />
          </div>
        </div>
      </main>
    </div>
  );
}
