'use client'
import React from 'react'
import { Checkbox } from '@mantine/core'
import './FlightFilters.css'

export default function FilterOptionRow({ checked, onChange, label, count }) {
  return (
    <div className="flight-filter-option">
      <Checkbox
        checked={checked}
        onChange={onChange}
        className="flight-filter-checkbox"
        color="#1a7a3c"
        label={label}
      />
      {count != null && (
        <span className="flight-filter-option__count">{count}</span>
      )}
    </div>
  )
}
