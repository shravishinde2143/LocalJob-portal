import React, { useState } from "react";
import { registerWorker, sendOtp } from "../services/api";
import { isValidPhone } from "../validation";
import { WORKER_SKILLS, WORK_TYPES } from "../constants";
import { useLang } from "../i18n";
import OtpStep from "./OtpStep";
import PhoneField from "./PhoneField";

// Shows "123456789012" as "1234 5678 9012"
const formatAadhaar = (digits) => digits.replace(/(\d{4})(?=\d)/g, "$1 ");

const WorkerRegistration = ({ onBack, onRegistered }) => {
  const { t, tv, errorText } = useLang();
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [experience, setExperience] = useState("");
  // 10 digits, without +91
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [aadhaar, setAadhaar] = useState("");

  // Suggested skills are saved in English and shown in the chosen language
  const [skillsList, setSkillsList] = useState(WORKER_SKILLS);
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [newSkill, setNewSkill] = useState("");

  const [workType, setWorkType] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Set once the code is texted: { testMode }
  const [otpStep, setOtpStep] = useState(null);

  const toggleSkill = (skill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill)
        ? prev.filter((s) => s !== skill)
        : [...prev, skill]
    );
  };

  // A newly added skill is selected straight away
  const addSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;

    if (!skillsList.includes(trimmed)) {
      setSkillsList([...skillsList, trimmed]);
    }
    if (!selectedSkills.includes(trimmed)) {
      setSelectedSkills([...selectedSkills, trimmed]);
    }
    setNewSkill("");
  };

  const removeSkill = (skillToRemove) => {
    setSkillsList((prev) =>
      prev.filter((skill) => skill !== skillToRemove)
    );
    setSelectedSkills((prev) =>
      prev.filter((skill) => skill !== skillToRemove)
    );
  };

  const validate = () => {
    if (!fullName.trim()) return t("v.fullName");
    if (!age || age < 14 || age > 100) return t("v.age");
    if (experience === "" || experience < 0) return t("v.experience");
    if (!isValidPhone(phone)) return t("v.phone");
    if (!address.trim()) return t("v.address");
    if (selectedSkills.length === 0) return t("v.skills");
    if (!workType) return t("v.workType");
    if (!/^[2-9][0-9]{11}$/.test(aadhaar)) return t("v.aadhaar");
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
      const data = await sendOtp(phone, "worker", "register");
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
    const data = await registerWorker({
      full_name: fullName,
      age,
      experience_years: experience,
      phone,
      address,
      skills: selectedSkills.join(", "),
      work_types: workType,
      aadhaar,
      otp: code,
    });
    onRegistered(data.worker, data.token);
  };

  if (otpStep) {
    return (
      <OtpStep
        phone={phone}
        testMode={otpStep.testMode}
        submitLabel={t("wreg.otpSubmit")}
        onSubmit={handleVerify}
        onResend={() => sendOtp(phone, "worker", "register")}
        onBack={() => setOtpStep(null)}
        backLabel={`← ${t("wreg.otpBack")}`}
      />
    );
  }

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-purple-500 outline-none text-sm";

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="mb-4 text-center sm:text-left">
        <h1 className="text-2xl font-extrabold text-purple-600 mb-1">
          {t("wreg.title")}
        </h1>
        <p className="text-gray-500 text-sm">
          {t("wreg.subtitle")}
        </p>
      </div>

      <div className="space-y-4">

        {/* 1. Personal Details */}
        <section className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <h2 className="text-lg font-bold text-gray-800 mb-4">
            1. {t("wreg.personal")}
          </h2>

          <div className="space-y-3">
            <input
              type="text"
              placeholder={t("f.fullName")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />

            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                placeholder={t("f.age")}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className={inputClass}
              />
              <input
                type="number"
                placeholder={t("f.experience")}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <PhoneField value={phone} onChange={setPhone} className="rounded-lg" />
              <p className="mt-1 text-xs text-gray-400">{t("reg.phoneNote")}</p>
            </div>
          </div>
        </section>

        {/* 2. Address */}
        <section className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <h2 className="text-lg font-bold text-gray-800 mb-4">
            2. {t("f.address")}
          </h2>

          <textarea
            placeholder={t("f.addressPh")}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={`${inputClass} h-20`}
          />
        </section>

        {/* 3. Skills */}
        <section className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <h2 className="text-lg font-bold text-gray-800 mb-1">
            3. {t("f.skills")}
          </h2>
          <p className="text-xs text-gray-500 mb-3">
            {t("skills.hint")}
          </p>

          <div className="flex flex-wrap gap-2 mb-3">
            {skillsList.map((skill) => (
              <div
                key={skill}
                className={`flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-medium transition ${
                  selectedSkills.includes(skill)
                    ? "bg-purple-600 text-white border-purple-600"
                    : "border-gray-200 text-gray-600 bg-white"
                }`}
              >
                <button type="button" onClick={() => toggleSkill(skill)}>
                  {selectedSkills.includes(skill) ? "✓ " : ""}{tv("skill", skill)}
                </button>

                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  aria-label={t("common.remove")}
                  className="text-red-400 hover:text-red-600 font-bold ml-1"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder={t("skills.addPh")}
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addSkill()}
              className={`flex-1 ${inputClass}`}
            />
            <button
              type="button"
              onClick={addSkill}
              className="px-3 py-2 bg-purple-600 text-white rounded-lg text-sm font-bold hover:bg-purple-700"
            >
              {t("common.add")}
            </button>
          </div>
        </section>

        {/* 4. Work Type */}
        <section className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <h2 className="text-lg font-bold text-gray-800 mb-4">
            4. {t("f.workType")}
          </h2>

          <div className="grid grid-cols-2 gap-2">
            {WORK_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setWorkType(type)}
                className={`py-3 rounded-lg font-semibold text-xs transition ${
                  workType === type
                    ? "bg-yellow-400 text-purple-900"
                    : "border text-gray-700 hover:bg-yellow-100"
                }`}
              >
                {tv("wt", type)}
              </button>
            ))}
          </div>
        </section>

        {/* 5. Identity Verification */}
        <section className="bg-blue-50 rounded-xl p-4 border border-blue-100 shadow-sm">
          <h2 className="text-lg font-bold text-gray-800 mb-1">
            5. {t("wreg.identity")}
          </h2>
          <p className="text-xs text-gray-500 mb-3">
            {t("wreg.aadhaarNote")}
          </p>

          <input
            type="text"
            inputMode="numeric"
            placeholder={t("wreg.aadhaarPh")}
            value={formatAadhaar(aadhaar)}
            onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, "").slice(0, 12))}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-blue-500 outline-none text-sm tracking-wider"
          />
        </section>

        {/* Buttons */}
        <div className="text-center pt-2">
          {error && (
            <p className="mb-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
              {error}
            </p>
          )}

          <p className="mb-3 text-xs text-gray-400">
            {t("reg.codeNote")}
          </p>

          <button
            onClick={handleRegister}
            disabled={loading}
            className="w-full bg-yellow-400 text-purple-900 font-bold py-4 rounded-xl shadow-md hover:bg-yellow-300 transition-all text-sm disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? t("common.sendingCode") : t("wreg.submit")}
          </button>

          <button
            onClick={onBack}
            className="mt-4 text-gray-500 font-semibold text-xs hover:text-purple-600"
          >
            {t("common.cancelBack")}
          </button>
        </div>

      </div>
    </div>
  );
};

export default WorkerRegistration;
