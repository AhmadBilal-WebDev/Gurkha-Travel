'use client'

import Link from 'next/link'
import { FaHome } from 'react-icons/fa'
import styles from './ListingEmptyState.module.css'

export default function ListingEmptyState({
  icon,
  title,
  message,
}) {
  return (
    <div className={styles.wrap} role="status">
      <div className={styles.icon} aria-hidden="true">
        {icon}
      </div>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.message}>{message}</p>
      <Link href="/" className={styles.homeBtn}>
        <FaHome size={15} aria-hidden="true" />
        Go to Home
      </Link>
    </div>
  )
}
