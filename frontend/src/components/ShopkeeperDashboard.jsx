import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SuccessBanner, Card, NextSteps, EmptyState } from "./DashboardParts";
import VerificationBanner from "./VerificationBanner";
import { getMyJobs, setJobStatus, deleteJob } from "../services/api";
import { getCategory, getGender } from "../constants";
import { formatRupees } from "../format";
import { useLang } from "../i18n";

// One row in "My job posts"
// hidden: the shop isn't verified yet, so workers can't see the job
const MyJobRow = ({ job, hidden, onEdit, onToggleStatus, onDelete, busy }) => {
  const { t, tn, tv, ago } = useLang();
  const category = getCategory(job.category);
  const gender = getGender(job.gender_preference);
  const isOpen = job.status === "open";

  return (
    <div className={`p-4 rounded-2xl border transition ${isOpen ? "border-gray-100 bg-white" : "border-gray-100 bg-gray-50"}`}>
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 shrink-0 rounded-xl bg-gray-50 flex items-center justify-center text-xl">
          {category.icon}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/jobs/${job.id}`}
              className={`font-bold break-words hover:text-purple-600 hover:underline ${isOpen ? "text-gray-900" : "text-gray-400"}`}
            >
              {job.title}
            </Link>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                isOpen ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-500"
              }`}
            >
              {isOpen ? t("job.open") : t("job.closed")}
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            <span className="font-semibold text-purple-700">
              {formatRupees(job.pay_amount)}{t(`per.${job.pay_period}`)}
            </span>
            {" · "}{tv("wt", job.work_type)}
            {" · "}{tn("job.openings", job.openings)}
            {" · "}{gender.icon} {t(`gender.${gender.value}`)}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">{t("job.posted", { time: ago(job.created_at) })}</p>
          {hidden && isOpen && (
            <p className="text-xs font-bold text-orange-600 mt-1">🙈 {t("verify.hiddenJobs")}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mt-3 sm:pl-14">
        <Link
          to={`/jobs/${job.id}/applicants`}
          className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-bold hover:bg-purple-700"
        >
          {tn("sdash.applicants", job.applicant_count ?? 0)}
          {job.pending_count > 0 && (
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-yellow-400 text-purple-900 text-[10px]">
              {t("sdash.newCount", { n: job.pending_count })}
            </span>
          )}
        </Link>
        <Link
          to={`/jobs/${job.id}`}
          className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-600 hover:border-purple-300 hover:text-purple-600"
        >
          {t("common.view")}
        </Link>
        <button
          onClick={() => onEdit(job)}
          disabled={busy}
          className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-600 hover:border-purple-300 hover:text-purple-600 disabled:opacity-50"
        >
          {t("common.edit")}
        </button>
        <button
          onClick={() => onToggleStatus(job)}
          disabled={busy}
          className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-600 hover:border-purple-300 hover:text-purple-600 disabled:opacity-50"
        >
          {isOpen ? t("sdash.close") : t("sdash.reopen")}
        </button>
        <button
          onClick={() => onDelete(job)}
          disabled={busy}
          className="px-3 py-1.5 rounded-lg border border-red-100 text-xs font-bold text-red-500 hover:bg-red-50 disabled:opacity-50"
        >
          {t("common.delete")}
        </button>
      </div>
    </div>
  );
};

// notice: optional { key, params } shown as a green banner
// onUpdated(user): called when the shop check finishes
const ShopkeeperDashboard = ({ shopkeeper, justRegistered, notice, onUpdated }) => {
  const { t, tv, errorText } = useLang();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [busyJobId, setBusyJobId] = useState(null);

  useEffect(() => {
    getMyJobs()
      .then(setJobs)
      .catch((err) => setJobsError(errorText(err)))
      .finally(() => setLoadingJobs(false));
  // Load once; errorText only translates the message
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCount = jobs.filter((j) => j.status === "open").length;
  const verified = shopkeeper.verification_status === "verified";

  const handleToggleStatus = async (job) => {
    setBusyJobId(job.id);
    setJobsError("");
    try {
      const updated = await setJobStatus(job.id, job.status === "open" ? "closed" : "open");
      // Keep the applicant counts, which only /jobs/mine returns
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? { ...j, ...updated } : j)));
    } catch (err) {
      setJobsError(errorText(err));
    } finally {
      setBusyJobId(null);
    }
  };

  const handleDelete = async (job) => {
    if (!window.confirm(t("sdash.confirmDelete", { title: job.title }))) return;
    setBusyJobId(job.id);
    setJobsError("");
    try {
      await deleteJob(job.id);
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
    } catch (err) {
      setJobsError(errorText(err));
    } finally {
      setBusyJobId(null);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
      {justRegistered && (
        <SuccessBanner message={t("sdash.registered", { shop: shopkeeper.shop_name })} />
      )}
      {notice && <SuccessBanner key={notice.key} message={t(notice.key, notice.params)} />}

      <VerificationBanner shopkeeper={shopkeeper} onUpdated={onUpdated} />

      {/* Until the shop has an exact (GPS) position, ask for it */}
      {shopkeeper.location_source !== "gps" && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6 px-5 py-4 rounded-2xl bg-yellow-50 border border-yellow-200">
          <p className="flex-1 text-sm font-semibold text-yellow-900">
            📍 {shopkeeper.location_source === "address" ? t("sdash.locationApprox") : t("sdash.addLocation")}
          </p>
          <Link
            to="/profile/edit"
            className="shrink-0 text-center px-4 py-2 rounded-xl bg-yellow-400 text-purple-900 text-sm font-bold hover:bg-yellow-300"
          >
            {t("sdash.addLocationBtn")}
          </Link>
        </div>
      )}

      {/* Welcome header */}
      <section className="bg-gradient-to-br from-orange-500 to-orange-700 rounded-[32px] p-6 sm:p-8 text-white shadow-lg mb-6">
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-3xl bg-white text-orange-600 flex items-center justify-center text-3xl">
            🏪
          </div>
          <div className="min-w-0">
            <p className="text-orange-100 text-xs font-bold tracking-widest uppercase mb-1">
              {t("sdash.label")}
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight break-words">
              {shopkeeper.shop_name}
            </h1>
            {verified && (
              <span className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-green-700">
                ✓ {t("verify.verifiedBadge")}
              </span>
            )}
            <p className="text-orange-100 text-sm mt-1">
              {t(justRegistered ? "dash.welcome" : "dash.welcomeBack", { name: shopkeeper.owner_name })}
              {" · "}{tv("biz", shopkeeper.category)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: post job + job posts */}
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-yellow-50 rounded-3xl p-6 border border-yellow-200 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <h2 className="text-lg font-bold text-gray-900 mb-1">{t("sdash.needHelp")}</h2>
              <p className="text-sm text-gray-600">
                {t("sdash.needHelpText", { shop: shopkeeper.shop_name })}
              </p>
            </div>
            <button
              onClick={() => navigate("/jobs/new")}
              className="bg-yellow-400 text-purple-900 font-bold px-6 py-3 rounded-2xl shadow-md hover:bg-yellow-300 transition-all active:scale-95"
            >
              + {t("sdash.postJob")}
            </button>
          </section>

          <Card>
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-gray-900">{t("sdash.myJobs")}</h2>
              {jobs.length > 0 && (
                <span className="text-xs font-bold text-gray-400">
                  {t("sdash.counts", { open: openCount, closed: jobs.length - openCount })}
                </span>
              )}
            </div>

            {jobsError && (
              <p className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
                {jobsError}
              </p>
            )}

            {loadingJobs ? (
              <div className="py-10 flex justify-center">
                <div className="w-8 h-8 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
              </div>
            ) : jobs.length === 0 ? (
              <EmptyState
                icon="📋"
                title={t("sdash.noJobs")}
                message={t("sdash.noJobsText")}
              />
            ) : (
              <div className="space-y-3">
                {jobs.map((job) => (
                  <MyJobRow
                    key={job.id}
                    job={job}
                    hidden={!verified}
                    busy={busyJobId === job.id}
                    onEdit={(j) => navigate(`/jobs/${j.id}/edit`)}
                    onToggleStatus={handleToggleStatus}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: next steps (business details are on the profile page) */}
        <div className="space-y-6">
          <NextSteps
            steps={[
              { label: t("sdash.step1"), done: true },
              { label: t("sdash.stepVerify"), done: verified },
              { label: t("sdash.step2"), done: jobs.length > 0 },
              {
                label: t("sdash.step3"),
                hint: t("sdash.step3hint"),
                done: jobs.some((j) => j.applicant_count > j.pending_count),
              },
            ]}
          />
        </div>
      </div>
    </main>
  );
};

export default ShopkeeperDashboard;
