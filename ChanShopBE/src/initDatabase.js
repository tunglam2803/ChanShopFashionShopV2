import { closePool, initializeDatabase } from "./db.js";

initializeDatabase()
  .then(() => console.log("Khởi tạo cơ sở dữ liệu thành công."))
  .finally(closePool)
  .catch((error) => {
    console.error("Khởi tạo cơ sở dữ liệu thất bại:", error);
    process.exitCode = 1;
  });
