import React from 'react'
import { FaCheck } from 'react-icons/fa'
import '@/components/Home/Search/ModifySearch/HotelBookingSteps.css'

const STEPS = [
  { id: 1, label: 'Choose package' },
  { id: 2, label: 'Package details' },
  { id: 3, label: 'Rooms' },
  { id: 4, label: 'Checkout' },
  { id: 5, label: 'Payment' },
]

export default function PackageBookingSteps({ current = 1, band = false }) {
  const steps = (
    <ol className="hotel-booking-steps" aria-label="Booking progress">
      {STEPS.map((step, index) => {
        const active = step.id === current
        const done = step.id < current
        return (
          <li
            key={step.id}
            className={`hotel-booking-steps__item${active ? ' is-active' : ''}${done ? ' is-done' : ''}`}
            aria-current={active ? 'step' : undefined}
            aria-label={step.label}
          >
            <span className="hotel-booking-steps__num">
              {done ? <FaCheck aria-hidden="true" /> : step.id}
            </span>
            <span className="hotel-booking-steps__label">{step.label}</span>
            {index < STEPS.length - 1 && (
              <span
                className={`hotel-booking-steps__line${done ? ' is-done' : ''}`}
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
    <div className="hotel-booking-steps-band">
      <div className="container">
        {steps}
      </div>
    </div>
  )
}
