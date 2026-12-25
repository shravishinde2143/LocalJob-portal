import axios from "axios";

const API_BASE = "http://localhost:8000";

const api = axios.create({
  baseURL: API_BASE,
});

// Shop photos come back as paths like "/uploads/shop_photos/abc.jpg"
export const photoUrl = (path) => `${API_BASE}${path}`;

// The login token is kept in the browser so a page refresh doesn't log the user out
const TOKEN_KEY = "localjob_token";

export const saveToken = (token) => {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Storage blocked (e.g. private mode): user stays logged in until refresh
  }
};

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const clearToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing to clear
  }
};

// Send the token with every request
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Backend endpoints read form fields, so send FormData.
// null/undefined fields are left out (e.g. no GPS location set).
// Arrays (e.g. several photo files) are sent as the same field repeated.
const toFormData = (data) => {
  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value === null || value === undefined) return;
    if (Array.isArray(value)) value.forEach((item) => formData.append(key, item));
    else formData.append(key, value);
  });
  return formData;
};

export const registerWorker = async (worker) => {
  const res = await api.post("/workers/register", toFormData(worker));
  return res.data;
};

export const registerShopkeeper = async (shopkeeper) => {
  const res = await api.post("/shopkeepers/register", toFormData(shopkeeper));
  return res.data;
};

// Edit the logged-in user's profile; both return the updated user
export const updateWorkerProfile = async (profile) => {
  const res = await api.put("/workers/me", toFormData(profile));
  return res.data.user;
};

export const updateShopkeeperProfile = async (profile) => {
  const res = await api.put("/shopkeepers/me", toFormData(profile));
  return res.data.user;
};

// Shop check: { electricity_company, consumer_number, bill (File) }; returns the updated shop
export const submitBill = async (details) => {
  const res = await api.post("/shopkeepers/me/verification", toFormData(details));
  return res.data.user;
};

// photos: array of Files; both return the updated shop
export const addShopPhotos = async (photos) => {
  const res = await api.post("/shopkeepers/me/photos", toFormData({ photos }));
  return res.data.user;
};

export const deleteShopPhoto = async (photoId) => {
  const res = await api.delete(`/shopkeepers/me/photos/${photoId}`);
  return res.data.user;
};

// Permanently deletes the logged-in account (role: "worker" or "shopkeeper")
export const deleteMyAccount = async (role) => {
  await api.delete(role === "worker" ? "/workers/me" : "/shopkeepers/me");
};

// Texts a 6-digit code to the phone. purpose: "register" or "login"; role: "worker" or "shopkeeper"
export const sendOtp = async (phone, role, purpose) => {
  const res = await api.post("/auth/send-otp", toFormData({ phone, role, purpose }));
  return res.data;
};

export const login = async (phone, role, otp) => {
  const res = await api.post("/auth/login", toFormData({ phone, role, otp }));
  return res.data;
};

// Returns { role, user } for the saved token
export const getMe = async () => {
  const res = await api.get("/auth/me");
  return res.data;
};

export const logout = async () => {
  await api.post("/auth/logout");
};

// ---- Jobs ----

export const getOpenJobs = async (limit = 20) => {
  const res = await api.get("/jobs", { params: { limit } });
  return res.data.jobs;
};

// filters: { q, category, work_type, gender, lat, lng, max_km, sort, limit, offset };
// returns { jobs, total }. With lat/lng each job has distance_km.
export const searchJobs = async (filters) => {
  const res = await api.get("/jobs", { params: filters });
  return res.data;
};

// Shopkeeper's own jobs (open and closed)
export const getMyJobs = async () => {
  const res = await api.get("/jobs/mine");
  return res.data.jobs;
};

// from: optional { lat, lng, approx } of the visitor, to get distance_km
export const getJob = async (id, from) => {
  const params = from ? { lat: from.lat, lng: from.lng, approx: Boolean(from.approx) } : {};
  const res = await api.get(`/jobs/${id}`, { params });
  return res.data.job;
};

// Area name or pincode -> { lat, lng, name } (rough position, for people without GPS)
export const searchPlace = async (q) => {
  const res = await api.get("/geo/search", { params: { q } });
  return res.data;
};

export const createJob = async (job) => {
  const res = await api.post("/jobs", toFormData(job));
  return res.data.job;
};

export const updateJob = async (id, job) => {
  const res = await api.put(`/jobs/${id}`, toFormData(job));
  return res.data.job;
};

// status: "open" or "closed"
export const setJobStatus = async (id, status) => {
  const res = await api.patch(`/jobs/${id}/status`, toFormData({ status }));
  return res.data.job;
};

export const deleteJob = async (id) => {
  await api.delete(`/jobs/${id}`);
};

// ---- Applications ----

// Worker applies; message is optional
export const applyForJob = async (jobId, message) => {
  const res = await api.post(`/jobs/${jobId}/apply`, toFormData({ message }));
  return res.data.application;
};

// Worker's own applications; pass jobId to check a single job
export const getMyApplications = async (jobId) => {
  const res = await api.get("/applications/mine", { params: jobId ? { job_id: jobId } : {} });
  return res.data.applications;
};

export const withdrawApplication = async (applicationId) => {
  await api.delete(`/applications/${applicationId}`);
};

// Shopkeeper: { job, applications } for one of their jobs
export const getJobApplications = async (jobId) => {
  const res = await api.get(`/jobs/${jobId}/applications`);
  return res.data;
};

// status: "pending", "accepted" or "rejected"
export const setApplicationStatus = async (applicationId, status) => {
  const res = await api.patch(`/applications/${applicationId}/status`, toFormData({ status }));
  return res.data.application;
};

// Turn any axios error into a message we can show the user
export const getErrorMessage = (error) => {
  if (!error.response) {
    return "Cannot reach the server. Please make sure the backend is running.";
  }
  const detail = error.response.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(", ");
  return "Something went wrong. Please try again.";
};
