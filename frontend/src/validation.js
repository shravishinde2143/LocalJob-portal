// Indian mobile number typed in any common way ("98765 43210", "+91 98765-43210",
// "098765 43210") -> its 10 digits, or "" if it isn't a valid mobile number.
// The backend does the same check (validators.validate_phone).
export const cleanPhone = (typed) => {
  let digits = (typed || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : '';
};

export const isValidPhone = (typed) => cleanPhone(typed) !== '';
