import React from 'react'
import { FaCheck } from 'react-icons/fa'
import './TransferBookingSteps.css'

const STEPS = [
  { id: 1, label: 'Choose vehicle' },
  { id: 2, label: 'Passenger details' },
  { id: 3, label: 'Payment' },
]

export default function TransferBookingSteps({ current = 1, band = false }) {
  const steps = (
    <ol className="transfer-booking-steps" aria-label="Booking progress">
      {STEPS.map((step, index) => {
        const active = step.id === current
        const done = step.id < current
        return (
          <li
            key={step.id}
            className={`transfer-booking-steps__item${active ? ' is-active' : ''}${done ? ' is-done' : ''}`}
            aria-current={active ? 'step' : undefined}
            aria-label={step.label}
          >
            <span className="transfer-booking-steps__num">
              {done ? <FaCheck aria-hidden="true" /> : step.id}
            </span>
            <span className="transfer-booking-steps__label">{step.label}</span>
            {index < STEPS.length - 1 && (
              <span
                className={`transfer-booking-steps__line${done ? ' is-done' : ''}`}
                aria-hidden="true"
              />
            )}
          </li>
        )
      })}
    </ol>
  )

  if (!band) return steps

  return (
    <div className="transfer-booking-steps-band">
      <div className="container">
        {steps}
      </div>
    </div>
  )
}
