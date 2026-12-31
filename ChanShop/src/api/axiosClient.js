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
localStorage.removeItem("access_token");
let pending;
async function refresh() {
  const csrf = sessionStorage.getItem("csrf");
  const { data } = await axios.post(
    axiosClient.defaults.baseURL + "/Auth/refresh-token",
    {},
    {
      headers: { "X-CSRF-TOKEN": csrf },
      withCredentials: true,
      timeout: 12000,
    },
  );
  if (csrf !== sessionStorage.getItem("csrf")) return;
  sessionStorage.setItem("access_token", data.Token);
  window.dispatchEvent(new Event("session-refreshed"));
}
function renew() {
  if (!pending)
    pending = refresh().finally(() => {
      pending = null;
    });
  return pending;
}
setInterval(() => {
  if (
    sessionStorage.getItem("access_token") &&
    sessionStorage.getItem("csrf") &&
    !document.hidden
  )
    renew().catch(() => {});
}, 10 * 60000);
// 2. Interceptor cho Request
axiosClient.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem("access_token");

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
  async (error) => {
    // Xử lý lỗi 401 (Hết hạn token)
    if (
      error.response &&
      error.response.status === 401 &&
      error.config?.url !== "/Auth/login"
    ) {
      if (
        !error.config?.retried &&
        sessionStorage.getItem("csrf") &&
        error.config?.url !== "/Auth/logout"
      ) {
        try {
          await renew();
          return axiosClient({ ...error.config, retried: true });
        } catch {
          /* Yêu cầu đăng nhập lại */
        }
      }
      sessionStorage.removeItem("csrf");
      sessionStorage.removeItem("access_token");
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
