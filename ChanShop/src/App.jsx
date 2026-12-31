import AdminSecurity from "./pages/admin/AdminSecurity";
import SecurityPage from "./pages/SecurityPage";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import OrderSuccessPage from "./pages/OrderSuccessPage";
import PaymentResultPage from "./pages/PaymentResultPage";
import AdminOrders from "./pages/admin/AdminOrders";
import OrdersPage from "./pages/OrdersPage";
import AccountPage from "./pages/AccountPage";
import { session } from "./services/shop";
import { Toaster } from "react-hot-toast";
import { useEffect } from "react";
import AboutPage from "./pages/AboutPage";
import CategoryPage from "./pages/CategoryPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminInbox from "./pages/admin/AdminInbox";
import InboxPage from "./pages/InboxPage";

import Footer from "./components/Footer";

function App() {
  const location = useLocation();
  const hideFooter =
    location.pathname === "/inbox" || location.pathname.startsWith("/admin");
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname, location.search]);
  const protect = (element) =>
    session() ? (
      element
    ) : (
      <Navigate
        replace
        to="/login"
        state={{ from: location.pathname + location.search }}
      />
    );

  return (
    <>
      <Toaster position="top-center" toastOptions={{ className: "shop-toast" }} />
      <Routes>
        <Route path="/security" element={<SecurityPage/>}/>
        {/* ===== User Routes ===== */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={protect(<CheckoutPage />)} />
        <Route path="/orders/:orderId?" element={protect(<OrdersPage />)} />
        <Route path="/account" element={protect(<AccountPage />)} />
        <Route path="/favorites" element={<CategoryPage favorites />} />
        <Route path="/products" element={<CategoryPage />} />
        <Route path="/order-success" element={<OrderSuccessPage />} />
        <Route path="/payment/result" element={<PaymentResultPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/category/:category" element={<CategoryPage />} />
        <Route path="/product/:id" element={<ProductDetailPage />} />
        <Route
          path="/inbox"
          element={
            session()?.role === "Admin" ? (
              <Navigate replace to="/admin/inbox" />
            ) : (
              protect(<InboxPage />)
            )
          }
        />

        {/* ===== Admin Routes ===== */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" />} />
          <Route path="security" element={<AdminSecurity/>}/>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="inbox" element={<AdminInbox />} />
        </Route>

        {/* ===== Fallback ===== */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>

      {!hideFooter && <Footer />}
    </>
  );
}

export default App;
