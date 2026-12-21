import { Mail, Phone, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="shop-footer bg-page border-t border-divider pt-16 pb-8 font-['Roboto']">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
          {/* Cột 1: Brand */}
          <div className="col-span-1 md:col-span-1">
            <h2 className="font-['Montserrat'] text-2xl font-bold tracking-tighter text-ink mb-4">
              CHAN<span className="font-light">SHOP</span>
            </h2>
            <p className="text-secondary text-sm leading-relaxed mb-6">
              Nâng tầm phong cách cá nhân với triết lý tối giản. Chúng tôi tin
              rằng cái đẹp thực sự đến từ sự tinh tế và chất lượng bền bỉ.
            </p>
          </div>

          {/* Cột 2: Khám phá */}
          <div>
            <h3 className="font-['Montserrat'] text-sm font-bold uppercase tracking-widest text-ink mb-6">
              Khám phá
            </h3>
            <ul className="space-y-4 text-sm text-detail">
              <li>
                <a
                  href="/products"
                  className="hover:text-interactive hover:translate-x-1 transition-all inline-block"
                >
                  Bộ sưu tập mới
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  className="hover:text-interactive hover:translate-x-1 transition-all inline-block"
                >
                  Về ChanShop
                </a>
              </li>
              <li>
                <a
                  href="/account"
                  className="hover:text-interactive hover:translate-x-1 transition-all inline-block"
                >
                  Tài khoản
                </a>
              </li>
            </ul>
          </div>

          {/* Cột 3: Liên hệ (Lucide Icons) */}
          <div>
            <h3 className="font-['Montserrat'] text-sm font-bold uppercase tracking-widest text-ink mb-6">
              Liên hệ
            </h3>
            <ul className="space-y-4 text-sm text-detail">
              <li className="flex items-start gap-3 group">
                <MapPin
                  size={18}
                  className="text-faded group-hover:text-red-500 transition-colors shrink-0"
                />
                <span>Quận Hai Bà Trưng, Hà Nội</span>
              </li>
              <li className="flex items-center gap-3 group">
                <Phone
                  size={18}
                  className="text-faded group-hover:text-green-500 transition-colors shrink-0"
                />
                <a
                  href="tel:0901234567"
                  className="hover:text-interactive transition-colors"
                >
                  090 123 4567
                </a>
              </li>
              <li className="flex items-center gap-3 group">
                <Mail
                  size={18}
                  className="text-faded group-hover:text-blue-500 transition-colors shrink-0"
                />
                <a
                  href="mailto:contact@chanshop.vn"
                  className="hover:text-interactive transition-colors"
                >
                  contact@chanshop.vn
                </a>
              </li>
            </ul>
          </div>

          {/* Cột 4: Social (React Icons - Fa6) */}
          <div>
            <h3 className="font-['Montserrat'] text-sm font-bold uppercase tracking-widest text-ink mb-6">
              Hỗ trợ
            </h3>
            <div className="grid gap-4 text-sm text-detail">
              <Link to="/orders">Theo dõi đơn hàng</Link>
              <Link to="/inbox">Nhắn tin cho ChanShop</Link>
              <Link to="/favorites">Sản phẩm yêu thích</Link>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-inset text-center">
          <p className="text-[10px] text-faded uppercase tracking-[0.2em]">
            © 2026 CHANSHOP.
          </p>
        </div>
      </div>
    </footer>
  );
}
