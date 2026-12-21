import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { resolveAssetUrl } from "../utils/assetUrl";
import { Favorite, Photo } from "./ProductCard";

export default function ProductGallery({ product }) {
  const [photos, setPhotos] = useState([]);
  const [index, setIndex] = useState(0);
  const strip = useRef(null);
  const startX = useRef(null);
  const cover = product.imageUrl;

  useEffect(() => {
    if (!cover?.startsWith("/images/icondenim/")) return;
    const controller = new AbortController();
    fetch(resolveAssetUrl("/images/icondenim/gallery.json"), {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error("Gallery unavailable");
        return response.json();
      })
      .then((gallery) => {
        if (gallery[cover]?.length && !controller.signal.aborted) {
          setPhotos([cover, ...gallery[cover]]);
        }
      })
      .catch(() => {
        // The original product photo remains available without the gallery.
      });
    return () => controller.abort();
  }, [cover]);

  function select(next) {
    const selected = (next + photos.length) % photos.length;
    setIndex(selected);
    const bar = strip.current;
    const item = bar.children[selected];
    bar.scrollLeft = item.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2;
  }

  const multiple = photos.length > 1;
  return (
    <div
      className={`md:sticky top-24 h-fit min-w-0 w-full ${cover?.startsWith("/images/icondenim/") ? "md:mx-auto md:max-w-[max(16rem,calc(75dvh-10.5rem))]" : ""}`}
    >
      <div className="relative overflow-hidden bg-subtle border border-line aspect-3/4 rounded">
        {multiple ? (
          <>
            <img
              src={resolveAssetUrl(photos[index])}
              alt={product.name + " — ảnh " + (index + 1)}
              className="w-full h-full object-contain"
              onTouchStart={(e) => {
                startX.current = e.touches[0].clientX;
              }}
              onTouchEnd={(e) => {
                const delta = e.changedTouches[0].clientX - startX.current;
                if (Math.abs(delta) > 50) select(index + (delta < 0 ? 1 : -1));
              }}
              onError={() => {
                if (index !== 0) setIndex(0);
              }}
            />
            {[-1, 1].map((step) => {
              const Icon = step < 0 ? ChevronLeft : ChevronRight;
              return (
                <button
                  type="button"
                  key={step}
                  aria-label={step < 0 ? "Ảnh trước" : "Ảnh tiếp theo"}
                  className={`absolute top-1/2 -translate-y-1/2 rounded-full p-2.5 bg-surface text-ink hover:text-primary ${step < 0 ? "left-3" : "right-3"}`}
                  onClick={() => select(index + step)}
                >
                  <Icon size={20} />
                </button>
              );
            })}
            <span
              aria-live="polite"
              className="absolute bottom-3 right-3 rounded bg-surface px-2 py-1 text-xs"
            >
              {index + 1} / {photos.length}
            </span>
          </>
        ) : (
          <Photo product={product} />
        )}
        <div className="absolute top-4 right-4">
          <Favorite product={product} />
        </div>
      </div>
      {multiple && (
        <div
          ref={strip}
          aria-label="Thư viện ảnh"
          role="group"
          className="relative mt-3 flex gap-2 overflow-x-auto pb-2"
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            e.preventDefault();
            const next = index + (e.key === "ArrowRight" ? 1 : -1);
            select(next);
            strip.current.children[
              (next + photos.length) % photos.length
            ].focus({ preventScroll: true });
          }}
        >
          {photos.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={"Xem ảnh " + (i + 1)}
              aria-pressed={index === i}
              tabIndex={index === i ? 0 : -1}
              onClick={() => select(i)}
              className={`w-16 aspect-3/4 shrink-0 overflow-hidden rounded border-2 focus-visible:outline-offset-[-4px] ${index === i ? "border-primary" : "border-line hover:border-muted"}`}
            >
              <img
                loading="lazy"
                className="h-full w-full object-cover"
                src={resolveAssetUrl(src)}
                alt=""
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
