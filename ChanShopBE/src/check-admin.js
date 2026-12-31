import { checkAdmins } from "./preflight.js";
import { closePool } from "./db.js";
try {
  await checkAdmins();
  console.log(
    "Đã kiểm tra định dạng khóa Admin. Cần thử đăng nhập trên staging.",
  );
} catch (e) {
  console.error(
    e.message?.startsWith("Cần khóa riêng")
      ? e.message
      : "Không kiểm tra được SQL.",
  );
  process.exitCode = 1;
} finally {
  await closePool();
}
