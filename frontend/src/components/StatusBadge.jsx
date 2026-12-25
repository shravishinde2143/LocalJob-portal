import React from 'react';
import { APPLICATION_STATUS } from '../constants';
import { useLang } from '../i18n';

// viewer: "worker" or "shopkeeper" (they see slightly different words)
const StatusBadge = ({ status, viewer }) => {
  const { t } = useLang();
  const s = APPLICATION_STATUS[status] ? status : 'pending';
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${APPLICATION_STATUS[s].color}`}>
      {APPLICATION_STATUS[s].icon} {t(`status.${viewer}.${s}`)}
    </span>
  );
};

export default StatusBadge;
