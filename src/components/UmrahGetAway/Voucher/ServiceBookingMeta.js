'use client';

import React from 'react';
import styles from '../Checkout/Checkout.module.css';

/**
 * Compact confirmation strip for voucher/invoice service sections.
 * items: [{ label, value }]
 */
export default function ServiceBookingMeta({ items = [], status }) {
  const rows = (items || []).filter((item) => item?.value);

  if (!rows.length && !status) return null;

  const statusClass = (() => {
    const value = String(status || '').toLowerCase();
    if (value === 'cancelled' || value === 'failed') return styles.serviceMetaStatusCancelled;
    if (value === 'pending' || value === 'tentative') return styles.serviceMetaStatusPending;
    return styles.serviceMetaStatusConfirmed;
  })();

  return (
    <div className={styles.serviceMetaStrip}>
      {status && (
        <span className={`${styles.serviceMetaStatus} ${statusClass}`}>
          {String(status).toUpperCase()}
        </span>
      )}
      {rows.length > 0 && (
        <div className={styles.serviceMetaGrid}>
          {rows.map((item) => (
            <div key={`${item.label}-${item.value}`} className={styles.serviceMetaItem}>
              <span className={styles.serviceMetaLabel}>{item.label}</span>
              <span className={styles.serviceMetaValue}>{item.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
