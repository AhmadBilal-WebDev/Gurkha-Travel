'use client'
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import moment from 'moment'
import { FiClock, FiChevronLeft, FiChevronRight } from 'react-icons/fi'
import styles from './Availability.module.css'

export default function Availability({ PackageDetail, setSelectedDate, selectedDate }) {
  const stripRef = useRef(null)
  const [currentMonth, setCurrentMonth] = useState(moment())
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)

  // Jump calendar to selected / search date month, else activity start month
  useEffect(() => {
    if (selectedDate?.isValid?.()) {
      setCurrentMonth(selectedDate.clone().startOf('month'))
      return
    }
    if (!PackageDetail?.start_date) return
    const startDate = moment(PackageDetail.start_date)
    const now = moment()
    setCurrentMonth(startDate.isBefore(now, 'month') ? now.clone() : startDate.clone())
  }, [PackageDetail?.start_date, selectedDate])

  // Full month of dates — only in-range + open days are selectable
  const calendarDates = useMemo(() => {
    if (!PackageDetail?.start_date || !PackageDetail?.end_date || !PackageDetail?.open_hours) {
      return []
    }

    const activityStart = moment(PackageDetail.start_date).startOf('day')
    const activityEnd = moment(PackageDetail.end_date).startOf('day')
    const today = moment().startOf('day')
    const monthStart = currentMonth.clone().startOf('month')
    const monthEnd = currentMonth.clone().endOf('month')
    const cursor = monthStart.clone()
    const dates = []

    while (cursor.isSameOrBefore(monthEnd, 'day')) {
      const dayName = cursor.format('dddd').toLowerCase()
      const dayInfo = PackageDetail.open_hours[dayName]
      const isEnabled = dayInfo && (dayInfo.enabled === '1' || dayInfo.enabled === true)
      const isInRange = cursor.isBetween(activityStart, activityEnd, 'day', '[]')
      const isPast = cursor.isBefore(today, 'day')
      const available = Boolean(isInRange && isEnabled && !isPast)

      dates.push({
        date: cursor.clone(),
        day: cursor.format('D'),
        dayName: cursor.format('ddd'),
        month: cursor.format('MMM'),
        available,
        openTime: dayInfo?.open,
        closeTime: dayInfo?.close,
      })

      cursor.add(1, 'day')
    }

    return dates
  }, [PackageDetail, currentMonth])

  const activityTiming = useMemo(() => {
    const openHours = PackageDetail?.open_hours
    const durationLabel = PackageDetail?.activity_duration?.trim?.() || PackageDetail?.activity_duration || ''

    const parseTime = (value) => {
      if (!value) return null
      const parsed = moment(value, ['HH:mm', 'H:mm', 'HH:mm:ss', 'H:mm:ss', 'h:mm A', 'hh:mm A'], true)
      if (parsed.isValid()) return parsed
      const fallback = moment(value)
      return fallback.isValid() ? fallback : null
    }

    const readDayHours = (dayInfo) => {
      if (!dayInfo) return null
      const enabled = dayInfo.enabled === '1' || dayInfo.enabled === true || dayInfo.enabled === 1
      if (!enabled) return null
      const start = parseTime(dayInfo.open)
      const end = parseTime(dayInfo.close)
      if (!start || !end) return null
      return { start, end }
    }

    let hours = null

    if (openHours && selectedDate?.isValid?.()) {
      hours = readDayHours(openHours[selectedDate.format('dddd').toLowerCase()])
    }

    if (!hours && openHours) {
      const firstAvailable = calendarDates.find((d) => d.available)
      if (firstAvailable) {
        hours = readDayHours({
          enabled: true,
          open: firstAvailable.openTime,
          close: firstAvailable.closeTime,
        })
      }
    }

    if (!hours && openHours) {
      const firstOpenDay = Object.values(openHours).find((dayInfo) => readDayHours(dayInfo))
      hours = readDayHours(firstOpenDay)
    }

    if (!hours && !durationLabel) return null

    return {
      start: hours ? hours.start.format('h:mm A') : '',
      end: hours ? hours.end.format('h:mm A') : '',
      duration: durationLabel || (hours ? `${hours.end.diff(hours.start, 'hours', true).toFixed(1)} hrs` : ''),
    }
  }, [PackageDetail, selectedDate, calendarDates])

  const canGoPreviousMonth = currentMonth.isAfter(moment(), 'month')

  const previousMonth = () => {
    if (!canGoPreviousMonth) return
    setCurrentMonth((prev) => prev.clone().subtract(1, 'month'))
  }

  const nextMonth = () => {
    setCurrentMonth((prev) => prev.clone().add(1, 'month'))
  }

  const updateScrollButtons = useCallback(() => {
    const el = stripRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollPrev(el.scrollLeft > 4)
    setCanScrollNext(el.scrollLeft < maxScroll - 4)
  }, [])

  useEffect(() => {
    const el = stripRef.current
    if (!el) return

    el.scrollLeft = 0
    updateScrollButtons()
    el.addEventListener('scroll', updateScrollButtons, { passive: true })
    window.addEventListener('resize', updateScrollButtons)

    return () => {
      el.removeEventListener('scroll', updateScrollButtons)
      window.removeEventListener('resize', updateScrollButtons)
    }
  }, [calendarDates, updateScrollButtons])

  // Scroll to first available / selected date in this month
  useEffect(() => {
    if (!stripRef.current || calendarDates.length === 0) return

    let index = -1
    if (selectedDate) {
      index = calendarDates.findIndex((d) => d.date.isSame(selectedDate, 'day'))
    }
    if (index < 0) {
      index = calendarDates.findIndex((d) => d.available)
    }
    if (index < 0) return

    const card = stripRef.current.children[index]
    if (card) {
      const strip = stripRef.current
      const stripRect = strip.getBoundingClientRect()
      const cardRect = card.getBoundingClientRect()
      const nextLeft = strip.scrollLeft + (cardRect.left - stripRect.left) - (strip.clientWidth - cardRect.width) / 2
      strip.scrollTo({ left: Math.max(nextLeft, 0), behavior: 'smooth' })
    }
  }, [selectedDate, calendarDates])

  const scrollByCards = (direction) => {
    const el = stripRef.current
    if (!el) return
    const cardWidth = el.querySelector(`.${styles.dateCard}`)?.offsetWidth || 68
    const gap = 10
    el.scrollBy({ left: direction * (cardWidth + gap) * 3, behavior: 'smooth' })
  }

  return (
    <div className={`${styles.widget} availability-widget`}>
      <h3 className={styles.pickTitle}>1. Pick a date</h3>

      <div className={styles.body}>
        {calendarDates.length === 0 ? (
          <div className={styles.emptyDates}>No available dates found</div>
        ) : (
          <>
            <div className={styles.monthNav}>
              <button
                type="button"
                className={styles.monthNavBtn}
                onClick={previousMonth}
                disabled={!canGoPreviousMonth}
                aria-label="Previous month"
              >
                ‹ Prev
              </button>
              <span className={styles.monthLabel}>{currentMonth.format('MMM YYYY')}</span>
              <button
                type="button"
                className={styles.monthNavBtn}
                onClick={nextMonth}
                aria-label="Next month"
              >
                Next ›
              </button>
            </div>

            <div className={styles.dateStripWrap}>
              <button
                type="button"
                className={`${styles.navBtn} ${styles.navBtnPrev}`}
                onClick={() => scrollByCards(-1)}
                disabled={!canScrollPrev}
                aria-label="Previous dates"
              >
                <FiChevronLeft size={18} />
              </button>

              <div className={styles.dateStrip} ref={stripRef}>
                {calendarDates.map((dateInfo) => {
                  const isSelected = selectedDate && dateInfo.date.isSame(selectedDate, 'day')
                  const isDisabled = !dateInfo.available

                  return (
                    <button
                      type="button"
                      key={dateInfo.date.format('YYYY-MM-DD')}
                      className={`${styles.dateCard} ${isSelected ? styles.dateCardSelected : ''} ${isDisabled ? styles.dateCardDisabled : ''}`}
                      onClick={() => {
                        if (!isDisabled) setSelectedDate(dateInfo.date)
                      }}
                      disabled={isDisabled}
                      aria-pressed={isSelected}
                      aria-disabled={isDisabled}
                    >
                      <span className={styles.dayName}>{dateInfo.dayName}</span>
                      <span className={styles.dayNumber}>{dateInfo.day}</span>
                      <span className={styles.monthName}>{dateInfo.month}</span>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                className={`${styles.navBtn} ${styles.navBtnNext}`}
                onClick={() => scrollByCards(1)}
                disabled={!canScrollNext}
                aria-label="Next dates"
              >
                <FiChevronRight size={18} />
              </button>
            </div>
          </>
        )}

        {activityTiming && (
          <div className={styles.timingSection}>
            <div className={styles.timingBox}>
              <div className={styles.timingHeading}>
                <FiClock size={18} className={styles.timingIcon} />
                <h6 className={styles.timingTitle}>Activity timing</h6>
              </div>
              <div className={styles.timingRow}>
                {activityTiming.start && (
                  <div className={styles.timingCol}>
                    <div className={styles.timingLabel}>Start</div>
                    <div className={styles.timingValue}>{activityTiming.start}</div>
                  </div>
                )}
                {activityTiming.duration && (
                  <div className={styles.durationBadge}>
                    {activityTiming.duration}
                  </div>
                )}
                {activityTiming.end && (
                  <div className={styles.timingCol}>
                    <div className={styles.timingLabel}>End</div>
                    <div className={styles.timingValue}>{activityTiming.end}</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
