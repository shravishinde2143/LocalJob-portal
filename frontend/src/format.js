// ₹12,000 (Indian digit grouping)
export const formatRupees = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

// "+919876543210" (as saved) -> "+91 98765 43210"
export const formatPhone = (phone) => {
  const digits = (phone || '').replace(/\D/g, '').slice(-10);
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : phone || '';
};

// Opens a WhatsApp chat with the number (wa.me wants the digits with the country code)
export const whatsappLink = (phone) => `https://wa.me/${(phone || '').replace(/\D/g, '')}`;

// "Ravi Kumar" -> "RK" (for round profile icons)
export const initialsOf = (name) =>
  (name || '').split(' ').filter(Boolean).map((p) => p[0].toUpperCase()).slice(0, 2).join('') || '?';
