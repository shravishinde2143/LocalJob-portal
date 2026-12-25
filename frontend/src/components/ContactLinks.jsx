import React from 'react';
import { formatPhone, whatsappLink } from '../format';
import { useLang } from '../i18n';

// Phone number shared after an application is accepted: call or WhatsApp
const ContactLinks = ({ phone }) => {
  const { t } = useLang();
  if (!phone) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 mt-1">
      <a
        href={`tel:${phone}`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-green-300 text-sm font-bold text-purple-700 hover:bg-green-100"
      >
        📞 {formatPhone(phone)}
      </a>
      <a
        href={whatsappLink(phone)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-green-600 text-sm font-bold text-white hover:bg-green-700"
      >
        💬 {t('contact.whatsapp')}
      </a>
    </div>
  );
};

export default ContactLinks;
