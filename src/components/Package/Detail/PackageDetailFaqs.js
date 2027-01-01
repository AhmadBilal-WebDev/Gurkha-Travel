'use client'
import React from 'react'
import { Accordion } from '@mantine/core';
import styles from './PackageDetailFaqs.module.css';

export default function PackageDetailFaqs({ faqsList }) {
    return (
        <div className={styles.faqsSection}>

            {/* Header */}
            <div className={styles.header}>
                <span className={styles.eyebrow}>Need Help?</span>
                <h3 className={styles.title}>Frequently Asked Questions</h3>
                <span className={styles.titleUnderline}></span>
                <p className={styles.subtitle}>Everything you need to know about this package.</p>
            </div>

            {/* Accordion */}
            <div className={styles.accordionWrap}>
                <Accordion variant="separated" radius="md" defaultValue="question1">
                    {faqsList.length > 0 && faqsList.map((faq, index) => (
                        <Accordion.Item key={index} value={`question${index + 1}`}>
                            <Accordion.Control>
                                <div className={styles.questionLabel}>
                                    <span className={styles.questionBadge}>{index + 1}</span>
                                    {faq.title}
                                </div>
                            </Accordion.Control>
                            <Accordion.Panel>
                                {faq.description}
                            </Accordion.Panel>
                        </Accordion.Item>
                    ))}
                </Accordion>
            </div>

            {/* Bottom CTA */}
            <div className={styles.ctaBanner}>
                <div className={styles.ctaText}>
                    <p className={styles.ctaTitle}>Still have questions?</p>
                    <p className={styles.ctaSub}>Our team is available 24/7 — reach out anytime.</p>
                </div>
                <a href="tel:0121 777 2522" className={styles.ctaBtn}>Call Us Now</a>
            </div>
        </div>
    );
}
