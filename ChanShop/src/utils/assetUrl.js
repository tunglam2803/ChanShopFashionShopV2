const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:49266/api";

const apiOrigin =
  apiBaseUrl.startsWith("http")
    ? new URL(apiBaseUrl).origin
    : window.location.origin;

export const resolveAssetUrl = (url) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${apiOrigin}${url.startsWith("/") ? url : `/${url}`}`;
};
