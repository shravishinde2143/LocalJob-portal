import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SuccessBanner, Card, NextSteps, EmptyState } from "./DashboardParts";
import JobCard from "./JobCard";
import StatusBadge from "./StatusBadge";
import NearMeBox from "./NearMeBox";
import ContactLinks from "./ContactLinks";
import { getOpenJobs, searchJobs, getMyApplications } from "../services/api";
import { loadMyLocation, distanceOrigin } from "../location";
import { getCategory } from "../constants";
import { formatRupees } from "../format";
import { useLang } from "../i18n";

// One application in "My applications"
const ApplicationRow = ({ application }) => {
  const { t, ago } = useLang();
  const { job } = application;
  const category = getCategory(job.category);

  return (
    <div className="p-4 rounded-2xl border border-gray-100">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 shrink-0 rounded-xl bg-gray-50 flex items-center justify-center text-xl">
          {category.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link to={`/jobs/${job.id}`} className="font-bold text-gray-900 break-words hover:text-purple-600 hover:underline">
              {job.title}
            </Link>
            <StatusBadge status={application.status} viewer="worker" />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {job.shop_name} ·{" "}
            <span className="font-semibold text-purple-700">
              {formatRupees(job.pay_amount)}{t(`per.${job.pay_period}`)}
            </span>
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            {t("app.applied", { time: ago(application.created_at) })}
            {job.status !== "open" && ` · ${t("app.jobClosed")}`}
          </p>
        </div>
      </div>

      {application.status === "accepted" && (
        <div className="mt-3 p-3 rounded-xl bg-green-50 border border-green-200 text-sm text-green-800">
          🎉 {t("app.acceptedContact")}
          <ContactLinks phone={application.shop_phone} />
        </div>
      )}
    </div>
  );
};

// notice: optional { key, params } shown as a green banner.
// The worker's own details are on the profile page (navbar icon).
const WorkerDashboard = ({ worker, justRegistered, notice }) => {
  const { t, tn, tv } = useLang();
  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  // null while loading
  const [applications, setApplications] = useState(null);
  // Where to measure distances from: GPS / typed area, else the worker's address
  const [savedLocation, setSavedLocation] = useState(loadMyLocation);
  const origin = distanceOrigin(savedLocation, { role: "worker", data: worker });
  const coordKey = origin ? `${origin.lat},${origin.lng},${origin.approx ? 1 : 0}` : "";

  useEffect(() => {
    getMyApplications()
      .then(setApplications)
      .catch(() => setApplications([]));
  }, []);

  // Nearest jobs first when a location is known, otherwise the newest
  useEffect(() => {
    const [lat, lng, approx] = coordKey ? coordKey.split(",") : [];
    const request = coordKey
      ? searchJobs({ lat, lng, approx: approx === "1", sort: "distance", limit: 6 }).then((data) => data.jobs)
      : getOpenJobs(6);
    request
      .then(setJobs)
      .catch(() => setJobs([]))
      .finally(() => setLoadingJobs(false));
  }, [coordKey]);

  const firstName = worker.full_name.split(" ")[0];
  const initials = worker.full_name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase())
    .slice(0, 2)
    .join("");

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
      {justRegistered && <SuccessBanner message={t("wdash.registered")} />}
      {notice && <SuccessBanner key={notice.key} message={t(notice.key, notice.params)} />}

      {/* Welcome header */}
      <section className="bg-gradient-to-br from-purple-600 to-purple-800 rounded-[32px] p-6 sm:p-8 text-white shadow-lg mb-6">
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-3xl bg-yellow-400 text-purple-900 flex items-center justify-center text-2xl sm:text-3xl font-extrabold">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-purple-200 text-xs font-bold tracking-widest uppercase mb-1">
              {t("wdash.label")}
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">
              {t(justRegistered ? "dash.welcome" : "dash.welcomeBack", { name: firstName })}
            </h1>
            <p className="text-purple-100 text-sm mt-1">
              {tv("wt", worker.work_types)} · {tn("f.expYears", worker.experience_years)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: applications + jobs */}
        <div className="lg:col-span-2 space-y-6">
          <Card title={t("wdash.myApplications")}>
            {applications === null ? (
              <div className="py-10 flex justify-center">
                <div className="w-8 h-8 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
              </div>
            ) : applications.length === 0 ? (
              <EmptyState
                icon="📄"
                title={t("wdash.noApplications")}
                message={t("wdash.noApplicationsText")}
              />
            ) : (
              <div className="space-y-3">
                {applications.map((application) => (
                  <ApplicationRow key={application.id} application={application} />
                ))}
              </div>
            )}
          </Card>

          <Card title={origin ? t("wdash.nearestJobs") : t("wdash.latestJobs")}>
            <div className="mb-4 p-4 rounded-2xl bg-yellow-50 border border-yellow-200">
              {!origin && <p className="text-sm text-yellow-900 mb-3">{t("wdash.nearPrompt")}</p>}
              <NearMeBox origin={origin} onChange={setSavedLocation} />
            </div>

            {loadingJobs ? (
              <div className="py-10 flex justify-center">
                <div className="w-8 h-8 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
              </div>
            ) : jobs.length === 0 ? (
              <EmptyState
                icon="🔍"
                title={t("wdash.noJobs")}
                message={t("wdash.noJobsText")}
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {jobs.map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
                <div className="text-center mt-5">
                  <Link to="/jobs" className="text-sm font-bold text-purple-600 hover:underline">
                    {t("common.viewAllJobs")} →
                  </Link>
                </div>
              </>
            )}
          </Card>
        </div>

        {/* Right: next steps */}
        <div className="space-y-6">
          <NextSteps
            steps={[
              { label: t("wdash.step1"), done: true },
              { label: t("wdash.step2"), hint: t("wdash.step2hint"), done: Boolean(applications?.length) },
              {
                label: t("wdash.step3"),
                hint: t("wdash.step3hint"),
                done: Boolean(applications?.some((a) => a.status === "accepted")),
              },
            ]}
          />
        </div>
      </div>
    </main>
  );
};

export default WorkerDashboard;
