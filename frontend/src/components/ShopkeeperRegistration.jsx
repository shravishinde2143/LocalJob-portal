import React, { useState } from "react";
import { registerShopkeeper, sendOtp } from "../services/api";
import { isValidPhone } from "../validation";
import { useLang } from "../i18n";
import OtpStep from "./OtpStep";
import LocationPicker from "./LocationPicker";
import PhoneField from "./PhoneField";
import { BUSINESS_CATEGORIES } from "../constants";

// Quick sign-up with the basic details only. Shop photos and the electricity bill
// are added afterwards on /verify (the dashboard shows a "Verify your shop" button).
const ShopkeeperRegistration = ({ onBack, onRegistered }) => {
  const { t, tv, errorText } = useLang();
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  // 10 digits, without +91
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("");
  const [address, setAddress] = useState("");
  // GPS position of the shop: { lat, lng } or null
  const [coords, setCoords] = useState(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Set once the code is texted: { testMode }
  const [otpStep, setOtpStep] = useState(null);

  const validate = () => {
    if (!shopName.trim()) return t("v.shopName");
    if (!ownerName.trim()) return t("v.ownerName");
    if (!isValidPhone(phone)) return t("v.phone");
    if (!category) return t("v.businessCategory");
    if (!address.trim()) return t("v.shopAddress");
    return "";
  };

  // Step 1: check the form, then text a code to the phone
  const handleRegister = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setLoading(true);
    try {
      const data = await sendOtp(phone, "shopkeeper", "register");
      setOtpStep({ testMode: data.test_mode });
      window.scrollTo(0, 0);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  // Step 2: the account is created only after the code is confirmed
  const handleVerify = async (code) => {
    const data = await registerShopkeeper({
      shop_name: shopName,
      owner_name: ownerName,
      phone,
      category,
      address,
      latitude: coords?.lat,
      longitude: coords?.lng,
      otp: code,
    });
    onRegistered(data.shopkeeper, data.token);
  };

  if (otpStep) {
    return (
      <OtpStep
        phone={phone}
        testMode={otpStep.testMode}
        submitLabel={t("sreg.otpSubmit")}
        onSubmit={handleVerify}
        onResend={() => sendOtp(phone, "shopkeeper", "register")}
        onBack={() => setOtpStep(null)}
        backLabel={`← ${t("sreg.otpBack")}`}
      />
    );
  }

  const inputClass = "w-full px-4 py-3.5 rounded-xl border border-gray-200 outline-none focus:border-purple-400";

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="mb-10 text-center sm:text-left">
        <h1 className="text-3xl font-extrabold text-purple-600 mb-2">
          {t("sreg.title")}
        </h1>
        <p className="text-gray-500">
          {t("sreg.subtitle")}
        </p>
      </div>

      <div className="bg-white rounded-[32px] p-1 shadow-sm border border-gray-100">
        <div className="p-6 sm:p-8 space-y-8">

          {/* Business Details */}
          <section>
            <h2 className="text-xl font-bold text-gray-800 mb-6">
              {t("f.businessDetails")}
            </h2>

            <div className="space-y-5">

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  {t("f.shopName")}
                </label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder={t("f.shopNamePh")}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  {t("f.ownerName")}
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder={t("f.ownerNamePh")}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  {t("f.phone")}
                </label>
                <PhoneField value={phone} onChange={setPhone} className="py-0.5" />
                <p className="mt-1 text-xs text-gray-400">{t("reg.phoneNote")}</p>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  {t("f.businessCategory")}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`${inputClass} bg-white`}
                >
                  <option value="">{t("f.selectBusiness")}</option>
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {tv("biz", cat)}
                    </option>
                  ))}
                </select>
              </div>

            </div>
          </section>

          {/* Location */}
          <section>
            <h2 className="text-xl font-bold text-gray-800 mb-6">
              {t("f.location")}
            </h2>

            <textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t("f.shopAddressPh")}
              className={`${inputClass} h-28`}
            />

            <p className="text-sm font-bold text-gray-700 mt-5 mb-1">{t("sreg.mapTitle")}</p>
            <p className="text-xs text-gray-500 mb-3">
              {t("sreg.mapHint")}
            </p>
            <LocationPicker value={coords} onChange={setCoords} />
          </section>

          {/* What happens next */}
          <p className="px-4 py-3 rounded-xl bg-purple-50 border border-purple-100 text-sm text-purple-900">
            🛡️ {t("sreg.verifyLater")}
          </p>

          {/* Buttons */}
          <div className="pt-8 text-center">

            {error && (
              <p className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
                {error}
              </p>
            )}

            <button
              onClick={handleRegister}
              disabled={loading}
              className="w-full bg-yellow-400 text-purple-900 font-bold py-5 rounded-2xl shadow-xl hover:bg-yellow-300 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? t("common.sendingCode") : t("sreg.submit")}
            </button>

            <p className="mt-3 text-xs text-gray-400">
              {t("reg.codeNote")}
            </p>

            <button
              onClick={onBack}
              className="mt-6 text-gray-500 font-bold text-sm hover:text-purple-600 transition-colors"
            >
              {t("common.cancelBack")}
            </button>

          </div>

        </div>
      </div>
    </div>
  );
};

export default ShopkeeperRegistration;
