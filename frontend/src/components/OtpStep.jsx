import React, { useEffect, useRef, useState } from "react";
import { useLang } from "../i18n";
import { formatPhone } from "../format";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

// "We sent a code to your phone" screen with 6 boxes, resend and back link.
// onSubmit(code) and onResend() may throw; their errors are shown here.
const OtpStep = ({ phone, testMode, submitLabel, onSubmit, onResend, onBack, backLabel }) => {
  const { t, errorText } = useLang();
  const [digits, setDigits] = useState(Array(CODE_LENGTH).fill(""));
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const inputs = useRef([]);

  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const code = digits.join("");

  const handleChange = (index, value) => {
    // Pasting the whole code into any box fills all boxes
    const typed = value.replace(/\D/g, "");
    if (typed.length > 1) {
      const pasted = typed.slice(0, CODE_LENGTH).split("");
      setDigits([...pasted, ...Array(CODE_LENGTH - pasted.length).fill("")]);
      inputs.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = typed;
    setDigits(next);
    if (typed && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
    if (e.key === "Enter") handleSubmit();
  };

  const handleSubmit = async () => {
    if (code.length !== CODE_LENGTH) {
      setError(t("otp.enterCode"));
      return;
    }
    setError("");
    setInfo("");
    setLoading(true);
    try {
      await onSubmit(code);
    } catch (err) {
      setError(errorText(err));
      setDigits(Array(CODE_LENGTH).fill(""));
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setInfo("");
    try {
      await onResend();
      setInfo(t("otp.resent"));
      setSecondsLeft(RESEND_SECONDS);
      setDigits(Array(CODE_LENGTH).fill(""));
      inputs.current[0]?.focus();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-[32px] p-8 sm:p-10 shadow-2xl shadow-purple-100 border border-gray-100 text-center">
        <div className="w-16 h-16 mx-auto mb-5 bg-purple-100 rounded-2xl flex items-center justify-center">
          <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <rect x="7" y="2" width="10" height="20" rx="2" strokeWidth="2" />
            <path strokeLinecap="round" strokeWidth="2" d="M11 18h2" />
          </svg>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-2">{t("otp.title")}</h1>
        <p className="text-gray-500 text-sm mb-6">
          {t("otp.sentTo")}<br />
          <span className="font-bold text-gray-800 whitespace-nowrap">{formatPhone(`+91${phone}`)}</span>
        </p>

        {testMode && (
          <p className="mb-6 px-4 py-3 rounded-xl bg-yellow-50 border border-yellow-200 text-yellow-800 text-xs font-medium text-left">
            <b>{t("otp.testModeLabel")}</b> {t("otp.testModeText")}
          </p>
        )}

        <div className="grid grid-cols-6 gap-2 mb-6">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => (inputs.current[index] = el)}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              maxLength={CODE_LENGTH}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className="aspect-square w-full text-center rounded-xl bg-gray-50 border border-gray-300 text-xl font-bold text-purple-600 focus:border-purple-500 focus:bg-white outline-none"
            />
          ))}
        </div>

        {error && (
          <p className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
            {error}
          </p>
        )}
        {info && !error && (
          <p className="mb-4 px-4 py-3 rounded-xl bg-green-50 border border-green-200 text-green-700 text-sm font-medium">
            {info}
          </p>
        )}

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full bg-purple-600 text-white font-bold py-4 rounded-2xl shadow-md hover:bg-purple-700 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? t("otp.verifying") : submitLabel}
        </button>

        <p className="mt-5 text-sm text-gray-500">
          {t("otp.noCode")}{" "}
          {secondsLeft > 0 ? (
            <span className="font-semibold text-gray-400">{t("otp.resendIn", { n: secondsLeft })}</span>
          ) : (
            <button onClick={handleResend} className="font-bold text-purple-600 hover:underline">
              {t("otp.resend")}
            </button>
          )}
        </p>

        <button
          onClick={onBack}
          className="mt-4 text-xs font-bold text-gray-400 hover:text-purple-600 transition-colors"
        >
          {backLabel}
        </button>
      </div>
    </div>
  );
};

export default OtpStep;
