// Đường dẫn này trỏ về thư mục api chứa file axiosClient.js của bạn
import axiosClient from "../api/axiosClient";

const authService = {
  login: async (username, password) => {
    const url = "/Auth/login";
    let response;
    try {
      response = await axiosClient.post(url, { username, password });
    } catch (error) {
      if (!error.response?.data?.mfa) throw error;
      const otp = window.prompt("Nhập 6 chữ số từ ứng dụng xác thực Admin");
      if (!otp) throw error;
      response = await axiosClient.post(url, { username, password, otp });
    }
    sessionStorage.setItem("csrf", response.csrf);
    const token = response?.Token ?? response?.token;
    if (token) {
      sessionStorage.setItem("access_token", token);
    }
    return response;
  },

  register: async (username, phoneNumber, email, password) => {
    const url = "/Auth/register";
    const response = await axiosClient.post(url, {
      username,
      phoneNumber,
      email,
      password,
    });
    return response;
  },

  getProfile: () => {
    const url = "/Auth/profile";
    return axiosClient.get(url);
  },

  logout: async (target, redirect = true) => {
    try {
      await axiosClient.post("/Auth/logout");
    } catch {
      window.alert("Không thể xác nhận thu hồi phiên trên máy chủ.");
    }
    sessionStorage.removeItem("csrf");
    sessionStorage.removeItem("access_token");
    if (redirect) window.location.href = typeof target === "string" ? target : "/login";
  },
};

export default authService;
