'use client'
import React from 'react'
import { Checkbox } from '@mantine/core'

export default function FilterOptionRow({ checked, onChange, label, count }) {
  return (
    <div className="hotel-filter-option">
      <Checkbox
        checked={checked}
        onChange={onChange}
        className="hotel-filter-checkbox"
        label={label}
      />
      {count != null && (
        <span className="hotel-filter-option__count">{count}</span>
      )}
    </div>
  )
}
