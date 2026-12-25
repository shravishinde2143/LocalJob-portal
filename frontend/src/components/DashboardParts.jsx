import React, { useState } from "react";
import { useLang } from "../i18n";

// Green banner shown once, right after registration
export const SuccessBanner = ({ message }) => {
  const { t } = useLang();
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <div className="flex items-start gap-3 mb-6 px-5 py-4 rounded-2xl bg-green-50 border border-green-200">
      <div className="w-6 h-6 shrink-0 rounded-full bg-green-500 flex items-center justify-center">
        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <p className="flex-1 text-sm font-semibold text-green-800">{message}</p>
      <button
        onClick={() => setVisible(false)}
        className="text-green-600 hover:text-green-800 font-bold"
        aria-label={t("common.close")}
      >
        ×
      </button>
    </div>
  );
};

// One "label: value" line in a details card
export const InfoRow = ({ label, value }) => (
  <div className="flex justify-between gap-4 py-2.5 border-b border-gray-50 last:border-0">
    <span className="text-sm text-gray-400 font-medium">{label}</span>
    <span className="text-sm text-gray-800 font-semibold text-right break-words min-w-0">{value}</span>
  </div>
);

// action: optional element shown on the right of the title (e.g. an Edit link)
export const Card = ({ title, action, children, className = "" }) => (
  <section className={`bg-white rounded-3xl p-6 border border-gray-100 shadow-sm ${className}`}>
    {title && (
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
);

// Checklist that tells the user what happens next
export const NextSteps = ({ steps }) => {
  const { t } = useLang();
  return (
  <Card title={t("dash.nextSteps")}>
    <ol className="space-y-4">
      {steps.map((step, index) => (
        <li key={step.label} className="flex items-start gap-3">
          <span
            className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${
              step.done ? "bg-green-500 text-white" : "bg-gray-100 text-gray-500"
            }`}
          >
            {step.done ? "✓" : index + 1}
          </span>
          <div>
            <p className={`text-sm font-bold ${step.done ? "text-gray-400 line-through" : "text-gray-800"}`}>
              {step.label}
            </p>
            {step.hint && <p className="text-xs text-gray-400 mt-0.5">{step.hint}</p>}
          </div>
        </li>
      ))}
    </ol>
  </Card>
  );
};

// Placeholder for sections whose feature is not built yet
export const EmptyState = ({ icon, title, message }) => (
  <div className="text-center py-10 px-4 rounded-2xl border-2 border-dashed border-gray-100">
    <div className="text-4xl mb-3">{icon}</div>
    <p className="font-bold text-gray-800 mb-1">{title}</p>
    <p className="text-sm text-gray-500 max-w-sm mx-auto">{message}</p>
  </div>
);
