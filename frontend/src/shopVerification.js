// Shop photos and electricity bill check (same limits as backend/photos.py and bill_check.py)

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_MB = 8;
export const MAX_BILL_MB = 10;

// rented: the bill is in the landlord's name, so the rent agreement proves who runs the shop
export const EMPTY_BILL = { company: "", consumerNumber: "", file: null, rented: false, agreement: null };

// Consumer number: 6 to 20 letters/digits once spaces and dashes are removed.
// Returns an error key for t(), or ""
export const validateBill = ({ company, consumerNumber, file, rented, agreement }) => {
  if (!company.trim()) return "v.billCompany";
  if (!/^[A-Za-z0-9]{6,20}$/.test(consumerNumber.replace(/[\s\-/.]/g, ""))) return "v.consumer";
  if (!file) return "v.billFile";
  if (file.size > MAX_BILL_MB * 1024 * 1024) return "v.billSize";
  if (rented && !agreement) return "v.agreementFile";
  if (rented && agreement.size > MAX_BILL_MB * 1024 * 1024) return "v.agreementSize";
  return "";
};

// The fields the API expects
export const billFormData = ({ company, consumerNumber, file, rented, agreement }) => ({
  electricity_company: company,
  consumer_number: consumerNumber,
  bill: file,
  rent_agreement: rented ? agreement : null,
});
