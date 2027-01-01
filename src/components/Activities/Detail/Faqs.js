'use client'

import React, { useState } from 'react'
import { FiChevronDown, FiChevronUp, FiMessageCircle } from 'react-icons/fi'
import styles from './Faqs.module.css'

const looksLikeHtml = (value) => /<\/?[a-z][\s\S]*>/i.test(String(value || ''))

export default function Faqs({ faqsList }) {
  const faqs = Array.isArray(faqsList) ? faqsList : []
  const [openIndex, setOpenIndex] = useState(0)

  if (!faqs.length) return null

  return (
    <section id="faqs" className={styles.section}>
      <h2 className={styles.heading}>
        <FiMessageCircle className={styles.headingIcon} aria-hidden="true" />
        Frequently asked questions
      </h2>

      <div className={styles.list}>
        {faqs.map((item, index) => {
          const isOpen = openIndex === index
          const answer = item?.description || item?.answer || ''

          return (
            <div key={index} className={`${styles.item}${isOpen ? ` ${styles.itemOpen}` : ''}`}>
              <button
                type="button"
                className={styles.question}
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
              >
                <span>{item?.title}</span>
                {isOpen ? (
                  <FiChevronUp className={styles.chevron} aria-hidden="true" />
                ) : (
                  <FiChevronDown className={styles.chevron} aria-hidden="true" />
                )}
              </button>

              {isOpen && answer && (
                looksLikeHtml(answer) ? (
                  <div
                    className={styles.answer}
                    dangerouslySetInnerHTML={{ __html: answer }}
                  />
                ) : (
                  <p className={styles.answer}>{answer}</p>
                )
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
