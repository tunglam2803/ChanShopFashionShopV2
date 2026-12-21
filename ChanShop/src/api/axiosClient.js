import axios from "axios";

// 1. Khởi tạo instance với cấu hình cơ bản
const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:49266/api",
  timeout: 15000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});
// 2. Interceptor cho Request
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// 3. Interceptor cho Response
axiosClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // Xử lý lỗi 401 (Hết hạn token)
    if (
      error.response &&
      error.response.status === 401 &&
      error.config?.url !== "/Auth/login"
    ) {
      localStorage.removeItem("access_token");
      if (
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/admin")
      ) {
        window.location.href = "/admin/login";
      } else if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }
    if (error.code === "ECONNABORTED") {
      error.message = "Yêu cầu tới máy chủ đã hết thời gian chờ.";
    }
    return Promise.reject(error);
  },
);

export default axiosClient;
