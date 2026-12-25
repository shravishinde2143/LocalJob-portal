import React from 'react';
import { useLang } from '../i18n';

// Mobile number box with a fixed "+91" in front. Keeps only digits, at most 10
// (a pasted "+91 98765 43210" or "098765 43210" is trimmed to its 10 digits).
const PhoneField = ({ value, onChange, onEnter, className = '' }) => {
  const { t } = useLang();

  const handleChange = (e) => {
    let digits = e.target.value.replace(/\D/g, '');
    if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
    else if (digits.length > 10 && digits.startsWith('0')) digits = digits.slice(1);
    onChange(digits.slice(0, 10));
  };

  return (
    <div className={`flex items-stretch rounded-xl border border-gray-200 bg-white overflow-hidden focus-within:border-purple-400 ${className}`}>
      <span className="flex items-center px-3 bg-gray-50 border-r border-gray-200 text-sm font-bold text-gray-500 select-none">
        +91
      </span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder={t('f.phonePh')}
        aria-label={t('f.phone')}
        value={value}
        onChange={handleChange}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
        className="flex-1 min-w-0 px-3 py-3 outline-none text-base tracking-wide"
      />
    </div>
  );
};

export default PhoneField;
