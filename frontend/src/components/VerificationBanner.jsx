import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMe } from "../services/api";
import { useLang } from "../i18n";
import { SuccessBanner } from "./DashboardParts";

const POLL_MS = 4000;

// What went wrong with the last bill check, in the chosen language
export const ReasonList = ({ reasons }) => {
  const { t } = useLang();
  if (!reasons?.length) return null;
  return (
    <ul className="mt-2 space-y-1">
      {reasons.map((code) => (
        <li key={code} className="flex gap-2 text-sm">
          <span>•</span>
          <span>{t(`reason.${code}`)}</span>
        </li>
      ))}
    </ul>
  );
};

// Shop check status on the shopkeeper's dashboard. While the bill is being checked
// it asks the server every few seconds, and passes the updated shop to onUpdated.
const VerificationBanner = ({ shopkeeper, onUpdated }) => {
  const { t } = useLang();
  const status = shopkeeper.verification_status;
  // True once a check finishes while this page is open, to say "verified!"
  const [justVerified, setJustVerified] = useState(false);

  useEffect(() => {
    if (status !== "checking") return undefined;
    const timer = setInterval(() => {
      getMe()
        .then(({ user }) => {
          if (user.verification_status === "checking") return;
          setJustVerified(user.verification_status === "verified");
          onUpdated(user);
        })
        .catch(() => {});  // try again on the next tick
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [status, onUpdated]);

  if (status === "verified") {
    return justVerified ? <SuccessBanner message={t("verify.justVerified")} /> : null;
  }

  if (status === "checking") {
    return (
      <div className="flex items-start gap-3 mb-6 px-5 py-4 rounded-2xl bg-blue-50 border border-blue-200">
        <div className="w-6 h-6 shrink-0 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin" />
        <div>
          <p className="text-sm font-bold text-blue-900">{t("verify.checkingTitle")}</p>
          <p className="text-sm text-blue-800 mt-0.5">{t("verify.checkingText")}</p>
        </div>
      </div>
    );
  }

  const rejected = status === "rejected";
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center gap-3 mb-6 px-5 py-4 rounded-2xl border ${
      rejected ? "bg-red-50 border-red-200 text-red-900" : "bg-yellow-50 border-yellow-200 text-yellow-900"
    }`}>
      <div className="flex-1">
        <p className="text-sm font-bold">
          {rejected ? "⚠️ " : "🛡️ "}
          {t(rejected ? "verify.rejectedTitle" : "verify.unsubmittedTitle")}
        </p>
        <p className="text-sm mt-0.5">{t(rejected ? "verify.rejectedText" : "verify.unsubmittedText")}</p>
        <ReasonList reasons={shopkeeper.verification_reasons} />
      </div>
      <Link
        to="/verify"
        className="shrink-0 text-center px-4 py-2 rounded-xl bg-yellow-400 text-purple-900 text-sm font-bold hover:bg-yellow-300"
      >
        {t(rejected ? "verify.tryAgain" : "verify.button")}
      </Link>
    </div>
  );
};

export default VerificationBanner;
