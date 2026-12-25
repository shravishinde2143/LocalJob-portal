import React, { useRef } from "react";
import { useLang } from "../i18n";

// Common electricity companies, as suggestions (any name can be typed)
const COMPANIES = [
  "MSEDCL (Mahavitaran)",
  "Tata Power",
  "Adani Electricity",
  "BEST",
  "Torrent Power",
  "BESCOM",
  "Tata Power-DDL",
  "BSES",
  "UPPCL",
  "MPEB",
];

// Big button that picks one photo or PDF
const FileButton = ({ file, emptyLabel, emptyIcon, onPick }) => {
  const { t } = useLang();
  const inputRef = useRef(null);
  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 border-dashed text-left text-sm transition ${
          file ? "border-green-300 bg-green-50" : "border-gray-200 hover:border-purple-300"
        }`}
      >
        <span className="text-2xl">{file ? "📄" : emptyIcon}</span>
        <span className="flex-1 min-w-0 truncate font-semibold text-gray-700">{file ? file.name : emptyLabel}</span>
        {file && <span className="text-xs font-bold text-purple-600">{t("bill.change")}</span>}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onPick(picked);
          e.target.value = "";
        }}
      />
    </>
  );
};

// value: { company, consumerNumber, file, rented, agreement } (see shopVerification.js); onChange(newValue)
const BillFields = ({ value, onChange, inputClass }) => {
  const { t } = useLang();
  const set = (field) => (e) => onChange({ ...value, [field]: e.target.value });

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-bold text-gray-700 mb-2">{t("bill.company")}</label>
        <input
          type="text"
          list="electricity-companies"
          value={value.company}
          maxLength={100}
          onChange={set("company")}
          placeholder={t("bill.companyPh")}
          className={inputClass}
        />
        <datalist id="electricity-companies">
          {COMPANIES.map((name) => <option key={name} value={name} />)}
        </datalist>
      </div>

      <div>
        <label className="block text-sm font-bold text-gray-700 mb-2">{t("bill.consumer")}</label>
        <input
          type="text"
          inputMode="numeric"
          value={value.consumerNumber}
          maxLength={30}
          onChange={set("consumerNumber")}
          placeholder={t("bill.consumerPh")}
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-gray-700 mb-2">{t("bill.file")}</label>
        <FileButton
          file={value.file}
          emptyIcon="🧾"
          emptyLabel={t("bill.choose")}
          onPick={(file) => onChange({ ...value, file })}
        />
        <p className="mt-2 text-xs text-gray-500">{t("bill.recent")}</p>
      </div>

      {/* Rented shop: the bill is in the landlord's name, so the rent agreement shows who runs the shop */}
      <div className="rounded-xl border border-gray-200 p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={value.rented}
            onChange={(e) => onChange({ ...value, rented: e.target.checked })}
            className="mt-0.5 w-5 h-5 accent-purple-600"
          />
          <span>
            <span className="block text-sm font-bold text-gray-800">{t("bill.rented")}</span>
            <span className="block text-xs text-gray-500 mt-0.5">{t("bill.rentedHint")}</span>
          </span>
        </label>
        {value.rented && (
          <div className="mt-4">
            <label className="block text-sm font-bold text-gray-700 mb-2">{t("bill.agreement")}</label>
            <FileButton
              file={value.agreement}
              emptyIcon="📝"
              emptyLabel={t("bill.chooseAgreement")}
              onPick={(agreement) => onChange({ ...value, agreement })}
            />
            <p className="mt-2 text-xs text-gray-500">{t("bill.agreementHint")}</p>
          </div>
        )}
      </div>

      <p className="flex gap-2 px-4 py-3 rounded-xl bg-purple-50 text-xs text-purple-900 leading-relaxed">
        <span>🔒</span>
        <span>{t("bill.privacy")}</span>
      </p>
    </div>
  );
};

export default BillFields;
