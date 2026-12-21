import test from "node:test";
import assert from "node:assert/strict";
import { vietQR } from "./vietqr.js";

test("VietQR includes recipient, amount, reference and CRC", () => {
  const bank = { bin: "970407", account: "00000000000000" };
  assert.equal(
    vietQR(bank, 2500000, "HD0012"),
    "00020101021238580010A000000727012800069704070114000000000000000208QRIBFTTA5303704540725000005802VN62100806HD00126304FE57",
  );
  assert.equal(vietQR(bank, 0, "HD0012"), null);
  assert.equal(vietQR(bank, 2500000, ""), null);
});
