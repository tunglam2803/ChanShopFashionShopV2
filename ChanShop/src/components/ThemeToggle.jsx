import { useState } from "react";
import { Spin } from "./Spin";

export default function ThemeToggle() {
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );
  const label = dark
    ? "Chuyển sang giao diện sáng"
    : "Chuyển sang giao diện tối";

  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setDark(!dark);
    try {
      localStorage.setItem("chanshop:theme", next);
    } catch {
      // Still allow switching for the current page when storage is disabled.
    }
  }

  return (
    <Spin
      toggled={dark}
      className="theme-toggle"
      onClick={toggle}
      aria-label={label}
      title={label}
    />
  );
}
