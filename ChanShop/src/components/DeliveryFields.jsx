export default function DeliveryFields({ profile, checkout }) {
  return (
    <div className="grid sm:grid-cols-2 gap-4 text-sm">
      <label>
        Họ và tên
        <input
          className="field"
          name={checkout ? "customerName" : "fullName"}
          autoComplete="name"
          required
          maxLength="120"
          defaultValue={profile.FullName || ""}
        />
      </label>
      <label>
        Số điện thoại
        <input
          className="field"
          name="phone"
          autoComplete="tel"
          required
          type="tel"
          pattern="(0|[+]84)[0-9]{9}"
          placeholder="0901234567"
          defaultValue={profile.Phone || ""}
        />
      </label>
      {checkout && (
        <label className="sm:col-span-2">
          Email
          <input
            className="field"
            type="email"
            name="customerEmail"
            required
            maxLength="255"
            defaultValue={profile.Email}
          />
        </label>
      )}
      <label className="sm:col-span-2">
        Địa chỉ nhận hàng
        <textarea
          className="field"
          name={checkout ? "deliveryAddress" : "address"}
          autoComplete="street-address"
          placeholder="Số nhà, đường, phường/xã, tỉnh/thành phố"
          required
          maxLength="500"
          defaultValue={profile.Address || ""}
        />
      </label>
      {checkout && (
        <label className="sm:col-span-2">
          Ghi chú (tùy chọn)
          <textarea className="field" name="note" maxLength="500" />
        </label>
      )}
    </div>
  );
}
