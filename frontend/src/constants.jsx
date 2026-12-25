// Stored values (sent to / saved by the backend) stay in English.
// Their labels in each language are in src/i18n (e.g. "cat.Delivery", "wt.Full-time").

// Shopkeeper's type of business (registration and edit profile); labels: "biz.*"
export const BUSINESS_CATEGORIES = [
  'Retail & Grocery',
  'Clothing & Fashion',
  'Electronics & Mobile',
  'Restaurant / Food',
  'Hotel / Lodge',
  'Construction',
  'Salon / Beauty Parlour',
  'Medical / Pharmacy',
  'Delivery Service',
  'Transportation',
  'Manufacturing',
  'Office / Consultancy',
  'Other',
];

// Keep the names in sync with JOB_CATEGORIES in backend/router/job.py; labels: "cat.*"
export const JOB_CATEGORIES = [
  { name: 'Shop Helper / Sales', icon: '🛍️', color: 'bg-blue-100 text-blue-600' },
  { name: 'Cashier / Billing', icon: '🧾', color: 'bg-green-100 text-green-600' },
  { name: 'Cook / Kitchen', icon: '🍳', color: 'bg-orange-100 text-orange-600' },
  { name: 'Waiter / Service', icon: '☕', color: 'bg-amber-100 text-amber-700' },
  { name: 'Delivery', icon: '🛵', color: 'bg-red-100 text-red-600' },
  { name: 'Driver', icon: '🚗', color: 'bg-slate-100 text-slate-600' },
  { name: 'Security Guard', icon: '🛡️', color: 'bg-indigo-100 text-indigo-600' },
  { name: 'Cleaning / Housekeeping', icon: '🧹', color: 'bg-teal-100 text-teal-600' },
  { name: 'Loading / Labour', icon: '📦', color: 'bg-yellow-100 text-yellow-700' },
  { name: 'Office / Computer', icon: '💻', color: 'bg-cyan-100 text-cyan-700' },
  { name: 'Beauty / Salon', icon: '💇', color: 'bg-pink-100 text-pink-600' },
  { name: 'Tailoring', icon: '🧵', color: 'bg-purple-100 text-purple-600' },
  { name: 'Other', icon: '💼', color: 'bg-gray-100 text-gray-600' },
];

export const getCategory = (name) =>
  JOB_CATEGORIES.find((c) => c.name === name) || JOB_CATEGORIES[JOB_CATEGORIES.length - 1];

// Labels: "wt.*"
export const WORK_TYPES = ['Full-time', 'Part-time', 'Daily Wage', 'Contract'];

// Who the shopkeeper prefers for the job (shown as a label; nobody is blocked from applying).
// Labels: "gender.*" and "genderDetail.*"
export const GENDER_OPTIONS = [
  { value: 'any', icon: '👥', color: 'bg-gray-100 text-gray-600' },
  { value: 'women', icon: '👩', color: 'bg-pink-100 text-pink-700' },
  { value: 'men', icon: '👨', color: 'bg-sky-100 text-sky-700' },
];

export const getGender = (value) => GENDER_OPTIONS.find((g) => g.value === value) || GENDER_OPTIONS[0];

// Application status; labels: "status.worker.*" and "status.shopkeeper.*"
export const APPLICATION_STATUS = {
  pending: { icon: '⏳', color: 'bg-yellow-100 text-yellow-800' },
  accepted: { icon: '✅', color: 'bg-green-100 text-green-700' },
  rejected: { icon: '❌', color: 'bg-gray-200 text-gray-600' },
};

// Labels: "period.*" (Per hour) and "per.*" (/hr)
export const PAY_PERIODS = ['hour', 'day', 'month'];

// Skill suggestions; labels: "skill.*" (skills typed by users show as typed)
export const WORKER_SKILLS = ['Cashier', 'Security', 'Cooking', 'Retail'];
export const JOB_SKILLS = ['Customer Handling', 'Cashier', 'Cooking', 'Driving', 'Computer', 'Hindi', 'English', 'Marathi'];
