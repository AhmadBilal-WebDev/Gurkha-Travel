'use client'

import React from 'react'
import { FaCheck } from 'react-icons/fa'
import styles from './CheckoutStepper.module.css'

export default function CheckoutStepper({ steps = [], currentStepId, completedStepIds = [], onStepClick }) {
    const currentIndex = Math.max(0, steps.findIndex((s) => s.id === currentStepId))
    const completedSet = new Set(completedStepIds)

    if (!steps.length) return null

    return (
        <div className={styles.band}>
            <div className="container">
                <nav className={styles.stepper} aria-label="Checkout steps">
                    <ol className={styles.list}>
                        {steps.map((step, index) => {
                            const isCompleted = completedSet.has(step.id) || index < currentIndex
                            const isActive = step.id === currentStepId
                            const isUpcoming = !isCompleted && !isActive
                            const canClick = typeof onStepClick === 'function' && (isCompleted || isActive)

                            return (
                                <li
                                    key={step.id}
                                    className={[
                                        styles.item,
                                        isCompleted ? styles.completed : '',
                                        isActive ? styles.active : '',
                                        isUpcoming ? styles.upcoming : '',
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                >
                                    <button
                                        type="button"
                                        className={styles.stepBtn}
                                        disabled={!canClick}
                                        onClick={() => canClick && onStepClick(step.id)}
                                        aria-current={isActive ? 'step' : undefined}
                                    >
                                        <span className={styles.circle}>
                                            {isCompleted && !isActive ? <FaCheck aria-hidden="true" /> : index + 1}
                                        </span>
                                        <span className={styles.label}>{step.label}</span>
                                    </button>
                                    {index < steps.length - 1 && (
                                        <span
                                            className={`${styles.connector} ${isCompleted && !isActive ? styles.connectorDone : ''}`}
                                            aria-hidden
                                        />
                                    )}
                                </li>
                            )
                        })}
                    </ol>
                </nav>
            </div>
        </div>
    )
}
