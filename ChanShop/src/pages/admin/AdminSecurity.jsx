import { useState, useEffect } from "react";
import api from "../../api/axiosClient";

export default function AdminSecurity() {
  const [filters, set] = useState({ page: 1 });
  const [data, show] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/admin/security", { params: filters, signal: controller.signal })
      .then(show)
      .catch(() => {
        if (!controller.signal.aborted) show({ error: true });
      });
    return () => controller.abort();
  }, [filters]);
  return (
    <section className="space-y-5 min-w-0">
      <h1 className="heading">Nhật ký bảo mật</h1>
      <form
        className="panel flex flex-wrap gap-3 items-end"
        onSubmit={(e) => {
          e.preventDefault();
          set({
            ...Object.fromEntries(new FormData(e.currentTarget)),
            page: 1,
          });
        }}
      >
        {Object.entries({
          q: "Tìm sự kiện, mã hoặc User ID",
          action: "Loại sự kiện",
          from: "Từ ngày UTC",
          to: "Đến ngày UTC",
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              name={key}
              className="field"
              type={["from", "to"].includes(key) ? "date" : "search"}
            />
          </label>
        ))}
        <label>
          Mức độ
          <select name="severity" className="field">
            <option value="">Tất cả</option>
            <option>info</option>
            <option>warning</option>
            <option>error</option>
          </select>
        </label>
        <button className="cap underline">Lọc / tải lại</button>
      </form>
      {!data ? (
        "Đang tải…"
      ) : data.error ? (
        "Không tải được nhật ký."
      ) : (
        <>
          <p className={data.failures >= 5 ? "text-red-500 font-bold" : ""}>
            {data.failures >= 5 ? "Cảnh báo · " : ""}
            {data.failures} lần đăng nhập thất bại trong 15 phút
          </p>
          <div className="panel overflow-x-auto">
            <table className="text-left text-sm w-full whitespace-nowrap">
              <thead>
                <tr>
                  {[
                    "ID",
                    "UTC",
                    "User",
                    "Sự kiện",
                    "Đối tượng",
                    "HTTP",
                    "Mức độ",
                    "Mã tra cứu",
                  ].map((t) => (
                    <th key={t} className="p-2">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.EventId} className="border-t border-line">
                    {[
                      "EventId",
                      "AtUtc",
                      "UserId",
                      "Action",
                      "ResourceId",
                      "Result",
                      "Severity",
                      "CorrelationId",
                    ].map((k) => (
                      <td key={k} className="p-2">
                        {r[k] ?? "–"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.rows.length && "Không có sự kiện phù hợp."}
          </div>
          <div className="flex gap-4">
            <button
              disabled={filters.page === 1}
              onClick={() => set({ ...filters, page: filters.page - 1 })}
            >
              Trước
            </button>
            Trang {filters.page}
            <button
              disabled={!(data.rows[0]?.Total > filters.page * 25)}
              onClick={() => set({ ...filters, page: filters.page + 1 })}
            >
              Sau
            </button>
          </div>
        </>
      )}
    </section>
  );
}
