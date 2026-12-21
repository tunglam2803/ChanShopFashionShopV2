import { useState } from "react";
import { useData } from "../hooks/useData";
import { Link } from "react-router-dom";

import { resolveAssetUrl } from "../utils/assetUrl";
import Header from "../components/Header";
import ProductCard from "../components/ProductCard";
import DotField from "../components/DotField";

function CollectionBanner() {
  const { data } = useData("/products?q=Urban%20Stitch");
  const shirt = data?.Data.find(
    (item) => item.imageUrl === "/images/icondenim/1076189948.jpg",
  );
  if (!shirt) return null;
  const photo = (file) =>
    resolveAssetUrl("/images/icondenim/1076189948-" + file);
  return (
    <Link
      className="group grid grid-cols-[55%_45%] md:grid-cols-[42%_29%_29%] h-56 sm:h-72 lg:h-88 overflow-hidden bg-surface"
      to={"/product/" + shirt.id}
      aria-label={"Xem " + shirt.name}
    >
      <div className="relative isolate flex flex-col justify-center items-start px-5 sm:px-10 lg:px-14 text-white bg-black">
        <img
          alt=""
          src={photo("9.jpg")}
          className="absolute inset-0 -z-10 size-full object-cover opacity-75"
        />
        <span className="text-[10px] sm:text-xs uppercase tracking-[.2em]">
          Denim · 100% Cotton
        </span>
        <h2 className="font-['Montserrat'] text-3xl sm:text-5xl lg:text-6xl leading-none font-bold tracking-tight mt-3">
          Urban Stitch
        </h2>
        <span className="mt-6 sm:mt-9 pb-1 border-b text-xs sm:text-sm font-bold group-hover:opacity-80 transition-opacity">
          Xem sản phẩm →
        </span>
      </div>
      <img
        alt=""
        src={photo("10.png")}
        className="size-full min-h-0 object-cover object-[center_14%]"
      />
      <img
        alt=""
        src={photo("11.jpg")}
        className="hidden md:block size-full min-h-0 object-cover"
      />
    </Link>
  );
}

export default function HomePage() {
  const [page, setPage] = useState(1);
  const [previous, setPrevious] = useState([]);
  const { data, error, retry } = useData(`/products?page=${page}&pageSize=4`);
  const products = Array.from(
    new Map(
      [...previous, ...(data?.Data ?? [])].map((product) => [
        product.id,
        product,
      ]),
    ).values(),
  );

  function showMore() {
    setPrevious(products);
    setPage(page + 1);
  }
  return (
    <div className="min-h-screen bg-page font-['Roboto'] text-body selection:bg-primary selection:text-on-primary">
      <Header />

      {/* Hero Section với DotField làm Background phẳng */}
      <section className="collection-hero relative overflow-hidden border-b border-primary bg-subtle py-24 md:py-40 px-4 text-center">
        {/* Layer Nền kỹ thuật số */}
        <div
          aria-hidden="true"
          className="hero-dots absolute inset-0 z-0 pointer-events-none"
        >
          <DotField
            dotRadius={2}
            dotSpacing={16}
            cursorRadius={400}
            bulgeStrength={60}
            waveAmplitude={1.5}
            sparkle={true}
            gradientFrom="rgba(82, 39, 255, 0.25)"
            gradientTo="rgba(255, 159, 252, 0.15)"
            glowColor="rgba(180, 151, 207, 0.2)"
          />
        </div>

        {/* Content Layer phía trên */}
        <div className="relative z-10 max-w-4xl mx-auto">
          <span className="edition text-[14px] font-bold uppercase tracking-[0.2em] text-muted mb-6 block">
            ChanShop Edition 2026
          </span>
          <h1 className="font-['Montserrat'] text-[40px] md:text-[64px] font-black uppercase tracking-tighter text-ink leading-[1.1] mb-8">
            Minimal Design <br className="hidden md:block" /> Maximum Style
          </h1>
          <Link
            to="/products"
            className="collection-link bg-primary text-on-primary px-8 py-4 text-[14px] font-bold uppercase tracking-widest hover:bg-primary-hover active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all shadow-sm"
          >
            Khám phá bộ sưu tập
          </Link>
        </div>
      </section>

      {/* Danh sách sản phẩm nổi bật */}
      <main className="new-arrivals max-w-300 mx-auto pt-6 sm:pt-10 pb-24 px-4 sm:px-6">
        <CollectionBanner />
        <header className="flex flex-col md:flex-row md:justify-between md:items-end mt-10 sm:mt-14 mb-8 border-b border-line pb-6 gap-4">
          <div>
            <h2 className="font-['Montserrat'] text-[24px] md:text-[32px] font-black uppercase tracking-tight text-ink">
              Sản phẩm mới
            </h2>
            <p className="text-[14px] text-muted mt-2">
              Thiết kế tối giản cho mỗi ngày.
            </p>
          </div>
          <Link
            to="/products"
            className="text-[14px] font-bold uppercase tracking-widest text-ink border-b-2 border-transparent hover:border-primary focus:outline-none focus:border-primary transition-all pb-1"
          >
            Xem tất cả →
          </Link>
        </header>

        {error && page === 1 ? (
          <button className="underline" onClick={retry}>
            {error} Thử lại
          </button>
        ) : !data && page === 1 ? (
          <div className="grid-shop">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-4">
                <div className="aspect-3/4 bg-soft animate-pulse border border-line"></div>
                <div className="h-4 w-3/4 bg-stonewash animate-pulse"></div>
                <div className="h-4 w-1/4 bg-stonewash animate-pulse"></div>
              </div>
            ))}
          </div>
        ) : (
          <div id="home-products" className="grid-shop">
            {!products.length && (
              <Link to="/products">Xem danh mục sản phẩm →</Link>
            )}
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
        {products.length > 0 && (!data || page < data.TotalPages) && (
          <div className="mt-10 text-center" aria-live="polite">
            {error && (
              <p role="alert" className="text-red-600 mb-3">
                {error}
              </p>
            )}
            <button
              type="button"
              className="action min-w-44"
              aria-controls="home-products"
              disabled={!data && !error}
              onClick={error ? retry : showMore}
            >
              {error ? "Thử lại" : data ? "Xem thêm" : "Đang tải…"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
