import React from 'react'
import { FaCheck } from 'react-icons/fa'
import './FlightBookingSteps.css'

const STEPS = [
  { id: 1, label: 'Choose flight' },
  { id: 2, label: 'Passenger' },
  { id: 3, label: 'Baggage' },
  { id: 4, label: 'Seats' },
  { id: 5, label: 'Overview' },
  { id: 6, label: 'Payment' },
]

export default function FlightBookingSteps({ current = 1 }) {
  return (
    <ol className="flight-booking-steps" aria-label="Booking progress">
      {STEPS.map((step, index) => {
        const active = step.id === current
        const done = step.id < current
        return (
          <li
            key={step.id}
            className={`flight-booking-steps__item${active ? ' is-active' : ''}${done ? ' is-done' : ''}`}
            aria-current={active ? 'step' : undefined}
            aria-label={step.label}
          >
            <span className="flight-booking-steps__num">
              {done ? <FaCheck aria-hidden="true" /> : step.id}
            </span>
            <span className="flight-booking-steps__label">{step.label}</span>
            {index < STEPS.length - 1 && (
              <span
                className={`flight-booking-steps__line${done ? ' is-done' : ''}`}
                aria-hidden="true"
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}
