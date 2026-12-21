import ThemeToggle from "./ThemeToggle";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  ShoppingCart,
  Heart,
  User,
  Menu,
  Search,
  MessageCircle,
  X,
} from "lucide-react";
import { session, useList } from "../services/shop";
import authService from "../services/authService";

export default function Header() {
  const [open, setOpen] = useState(false);
  const user = session();
  const count = useList("cart").reduce((n, i) => n + i.quantity, 0);
  return (
    <header className="shop-header sticky top-0 z-50 bg-surface border-b border-edge font-['Roboto']">
      <div className="header-inner max-w-7xl mx-auto px-4 h-16 flex items-center gap-2 sm:gap-5">
        <button
          className="lg:hidden"
          aria-expanded={open}
          aria-label="Menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <Link
          to="/"
          className="wordmark font-['Montserrat'] text-2xl font-bold tracking-tight mr-auto"
        >
          ChanShop
        </Link>
        <nav
          onClick={() => setOpen(false)}
          className={
            (open ? "flex" : "hidden") +
            " lg:flex absolute lg:static top-full left-0 w-full lg:w-auto bg-surface shadow-lg lg:shadow-none flex-col lg:flex-row gap-5 p-6 lg:p-0 cap text-sm lg:mr-auto"
          }
        >
          {[
            ["/", "Trang chủ"],
            ["/products", "Bộ sưu tập"],
            ["/about", "Giới thiệu"],
            ["/orders", "Đơn hàng"],
            ["/inbox", "Hỗ trợ"],
          ].map(([path, label]) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                isActive ? "" : "text-secondary hover:text-interactive"
              }
            >
              {label}
            </NavLink>
          ))}
          {user?.role === "Admin" && <Link to="/admin">Quản trị</Link>}
          {user && (
            <button
              className="lg:hidden text-left"
              onClick={authService.logout}
            >
              Đăng xuất
            </button>
          )}
        </nav>
        <ThemeToggle />
        <Link to="/products?search=1" aria-label="Tìm kiếm">
          <Search size={19} />
        </Link>
        <Link to="/favorites" aria-label="Yêu thích">
          <Heart size={19} />
        </Link>
        {user && (
          <Link
            to={user.role === "Admin" ? "/admin/inbox" : "/inbox"}
            className="hidden sm:block"
            aria-label="Tin nhắn"
          >
            <MessageCircle size={19} />
          </Link>
        )}
        <Link to="/cart" aria-label="Giỏ hàng" className="relative">
          <ShoppingCart size={20} />
          {count > 0 && (
            <span className="absolute -top-3 -right-2 rounded-full text-[10px] px-1.5 bg-badge text-on-primary">
              {count}
            </span>
          )}
        </Link>
        <Link
          to={user ? "/account" : "/login"}
          className="flex gap-1 items-center cap"
          aria-label={user ? "Tài khoản" : "Đăng nhập"}
        >
          <User size={19} />
          <span className="account-label hidden sm:block truncate max-w-24">
            {user?.name || "Đăng nhập"}
          </span>
        </Link>
      </div>
    </header>
  );
}
