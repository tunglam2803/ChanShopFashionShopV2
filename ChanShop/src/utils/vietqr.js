// VietQR / NAPAS247 account transfer, with ASCII-only fields.
function field(id, value) {
  return id + String(value.length).padStart(2, "0") + value;
}
export function vietQR({ bin, account }, amount, reference) {
  if (
    !/^\d{6}$/.test(bin) ||
    !/^[A-Za-z0-9]{1,19}$/.test(account) ||
    !/^[1-9][0-9]{0,12}$/.test(String(amount)) ||
    !/^[A-Za-z0-9]{1,25}$/.test(reference)
  )
    return null;
  const recipient = field("00", bin) + field("01", account);
  const transfer =
    field("00", "A000000727") +
    field("01", recipient) +
    field("02", "QRIBFTTA");
  const raw =
    "000201010212" +
    field("38", transfer) +
    "5303704" +
    field("54", String(amount)) +
    "5802VN" +
    field("62", field("08", reference)) +
    "6304";
  let crc = 0xffff;
  for (const ch of raw) {
    crc ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++)
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return raw + crc.toString(16).toUpperCase().padStart(4, "0");
}
