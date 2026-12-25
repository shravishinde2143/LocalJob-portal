import React from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n';
import { LANGUAGES } from '../i18n/languages';
import ProfileMenu from './ProfileMenu';

const Navbar = ({ currentUser, onLogout, onAccountDeleted }) => {
  const { lang, setLang, t } = useLang();

  return (
    <nav className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 bg-white border-b border-gray-100 sticky top-0 z-50">
      <Link to="/" className="flex items-center gap-2 shrink-0">
        <div className="w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center">
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
          </svg>
        </div>
        {/* Brand name hidden on very small phones to make room for the buttons */}
        <span className="hidden min-[420px]:inline text-xl font-bold text-gray-800">{t('brand')}</span>
      </Link>

      <div className="flex items-center gap-2 sm:gap-4 lg:gap-6">
        <Link
          to="/jobs"
          className="text-gray-600 font-semibold text-xs sm:text-sm hover:text-purple-600 transition-colors"
        >
          {t('nav.jobs')}
        </Link>

        {/* Each language is written in its own script so people can spot theirs */}
        <label className="flex items-center gap-1 bg-gray-100 rounded-full pl-2 pr-1 py-1">
          <span aria-hidden="true" className="text-xs">🌐</span>
          <span className="sr-only">{t('nav.language')}</span>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="bg-transparent text-xs font-bold text-purple-700 outline-none cursor-pointer"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.name}</option>
            ))}
          </select>
        </label>

        {currentUser ? (
          <ProfileMenu currentUser={currentUser} onLogout={onLogout} onAccountDeleted={onAccountDeleted} />
        ) : (
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              className="text-gray-600 font-semibold text-xs sm:text-sm hover:text-purple-600 transition-colors"
            >
              {t('nav.login')}
            </Link>
            <Link
              to="/register"
              className="bg-purple-600 text-white px-3 sm:px-5 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-bold shadow-md hover:bg-purple-700 transition-all active:scale-95"
            >
              {t('nav.register')}
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
