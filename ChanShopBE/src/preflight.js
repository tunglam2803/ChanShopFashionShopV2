import { TOTP, Secret } from "otpauth";
import { getPool } from "./db.js";

export async function checkAdmins() {
  const { recordset } = await (
    await getPool()
  )
    .request()
    .query(
      "SELECT u.Id FROM Users u JOIN Roles r ON u.RoleId=r.Id WHERE r.Name='Admin'",
    );
  const used = new Set();
  for (const { Id } of recordset) {
    const key = process.env["ADMIN_TOTP_" + Id];
    try {
      const secret = Secret.fromBase32(key || "");
      if (secret.bytes.length < 20 || used.has(secret.base32)) throw Error();
      new TOTP({ secret }).generate();
      used.add(secret.base32);
    } catch {
      throw Error(
        "Cần khóa riêng ADMIN_TOTP_" + Id + " (Base32, tối thiểu 20 byte)",
      );
    }
  }
}
