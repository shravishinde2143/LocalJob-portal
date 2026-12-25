import React from 'react';
import { Link } from 'react-router-dom';
import { getCategory, getGender } from '../constants';
import { formatRupees } from '../format';
import { formatDistance } from '../location';
import { photoUrl } from '../services/api';
import { useLang } from '../i18n';

// job: a job from the API (title, shop_name, category, pay_amount, pay_period, ...).
// Jobs with an id open their details page when clicked; the PostJob preview has no id.
const JobCard = ({ job }) => {
  const { t, tv } = useLang();
  const category = getCategory(job.category);
  const gender = getGender(job.gender_preference);
  const cover = job.shop_photos?.[0];

  const card = (
    <div className="h-full bg-white rounded-3xl p-6 shadow-sm border border-gray-100 hover:shadow-xl transition-all duration-300 group cursor-pointer transform hover:-translate-y-1">

      {/* The shop's first photo, so workers can recognise the place */}
      {cover && (
        <div className="relative -mx-2 -mt-2 mb-5 h-32 rounded-2xl overflow-hidden bg-gray-50">
          <img src={photoUrl(cover.url)} alt={job.shop_name} loading="lazy" className="w-full h-full object-cover" />
          {job.shop_verified && (
            <span className="absolute bottom-2 left-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/95 text-green-700 shadow-sm">
              ✓ {t('verify.verifiedBadge')}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 mb-6">
        <div className="w-12 h-12 shrink-0 rounded-2xl bg-gray-50 flex items-center justify-center text-2xl shadow-inner group-hover:bg-purple-50 transition-colors">
          {category.icon}
        </div>

        <span
          className={`text-[10px] font-bold px-2.5 py-1 rounded-md tracking-wider uppercase text-right ${category.color}`}
        >
          {tv('cat', category.name)}
        </span>
      </div>

      <div className="mb-6 min-w-0">
        <h3 className="text-lg font-bold text-gray-900 group-hover:text-purple-700 transition-colors break-words">
          {job.title || t('post.jobTitle')}
        </h3>

        <p className="text-sm text-gray-500 truncate">
          {job.shop_name} •{' '}
          <span className="font-medium">{job.work_type ? tv('wt', job.work_type) : t('f.workType')}</span>
        </p>

        <p className="text-xs text-gray-400 mt-1 truncate">
          📍{' '}
          {job.distance_km != null && (
            <span className="font-bold text-purple-600">
              {t(job.distance_approx ? 'job.awayApprox' : 'job.away', { d: formatDistance(job.distance_km) })} ·{' '}
            </span>
          )}
          {job.location || t('f.location')}
        </p>

        {gender.value !== 'any' && (
          <span className={`inline-block mt-2 text-[11px] font-bold px-2 py-0.5 rounded-full ${gender.color}`}>
            {gender.icon} {t(`gender.${gender.value}`)}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-baseline">
          <span className="text-xl font-bold text-purple-700">
            {formatRupees(job.pay_amount)}
          </span>
          <span className="text-sm text-gray-400 font-medium ml-0.5">
            {t(`per.${job.pay_period}`)}
          </span>
        </div>

        <div className="w-8 h-8 rounded-full bg-purple-50 flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-all">
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              d="M9 5l7 7-7 7"
            />
          </svg>
        </div>
      </div>

    </div>
  );

  return job.id ? <Link to={`/jobs/${job.id}`} className="block h-full">{card}</Link> : card;
};

export default JobCard;
