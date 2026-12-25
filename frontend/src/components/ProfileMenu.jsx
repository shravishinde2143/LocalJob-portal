import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import DeleteAccountDialog from './DeleteAccountDialog';
import { useLang } from '../i18n';
import { formatPhone, initialsOf } from '../format';

// Round profile icon in the navbar; tap it for profile, edit, logout and delete account
const ProfileMenu = ({ currentUser, onLogout, onAccountDeleted }) => {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef(null);

  const isWorker = currentUser.role === 'worker';
  const name = isWorker ? currentUser.data.full_name : currentUser.data.shop_name;

  // Close when tapping outside the menu or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => menuRef.current && !menuRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const itemClass = 'flex items-center gap-3 w-full px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-purple-50 hover:text-purple-700 text-left';

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('menu.open')}
        aria-expanded={open}
        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-sm font-extrabold transition ring-2 ${
          open ? 'ring-purple-300' : 'ring-transparent hover:ring-purple-200'
        } ${isWorker ? 'bg-purple-600 text-white' : 'bg-orange-500 text-white'}`}
      >
        {initialsOf(name)}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="font-bold text-gray-900 truncate">{name}</p>
            <p className="text-xs text-gray-400 truncate">{formatPhone(currentUser.data.phone)}</p>
            <span className={`inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${
              isWorker ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'
            }`}>
              {t(`role.${currentUser.role}`)}
            </span>
          </div>

          <div className="py-1" onClick={() => setOpen(false)}>
            <Link to="/profile" className={itemClass}>👤 {t('menu.profile')}</Link>
            <Link to="/profile/edit" className={itemClass}>✏️ {t('menu.edit')}</Link>
            <Link to="/dashboard" className={itemClass}>📋 {t('nav.myDashboard')}</Link>
          </div>

          <div className="py-1 border-t border-gray-100">
            <button onClick={() => { setOpen(false); onLogout(); }} className={itemClass}>
              🚪 {t('nav.logout')}
            </button>
            <button
              onClick={() => { setOpen(false); setConfirmDelete(true); }}
              className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 text-left"
            >
              🗑️ {t('menu.delete')}
            </button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <DeleteAccountDialog
          role={currentUser.role}
          onCancel={() => setConfirmDelete(false)}
          onDeleted={() => {
            setConfirmDelete(false);
            onAccountDeleted();
          }}
        />
      )}
    </div>
  );
};

export default ProfileMenu;
