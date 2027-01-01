'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DatePicker } from '@mantine/dates';
import { FaCalendarAlt, FaTimes } from 'react-icons/fa';
import moment from 'moment';
import styles from './MobileDateSheet.module.css';

const EMPTY_RANGE = [null, null];

/** Shared lock so overlapping MobileDateSheet mounts don't leave body unscrollable. */
const getScrollLockState = () => {
  if (typeof window === 'undefined') {
    return { count: 0, prev: null, scrollY: 0 };
  }
  if (!window.__mobileDateSheetScrollLock) {
    window.__mobileDateSheetScrollLock = { count: 0, prev: null, scrollY: 0 };
  }
  return window.__mobileDateSheetScrollLock;
};

const toDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const formatDisplay = (value) => {
  const date = toDate(value);
  if (!date) return 'Select date';
  return moment(date).format('ddd, D MMM YYYY');
};

const normalizeRange = (range) => {
  if (!Array.isArray(range)) return [null, null];
  return [toDate(range[0]), toDate(range[1])];
};

export default function MobileDateSheet({
  isOpen,
  onClose,
  onApply,
  mode = 'single', // 'single' | 'range'
  value = null,
  rangeValue = EMPTY_RANGE,
  minDate,
  title,
  subtitle,
  startLabel = 'Departure',
  endLabel = 'Return',
  withTime = false,
  timeValue = '10:00',
}) {
  const isRange = mode === 'range';
  const resolvedTitle =
    title ||
    (isRange
      ? 'Choose dates'
      : withTime
        ? 'Choose date & time'
        : 'Choose date');
  const [activeField, setActiveField] = useState('departure');
  const [draftSingle, setDraftSingle] = useState(null);
  const [draftRange, setDraftRange] = useState([null, null]);
  const [draftTime, setDraftTime] = useState('10:00');
  const [mounted, setMounted] = useState(false);
  const sheetRef = useRef(null);
  const scrollYRef = useRef(0);

  const resolvedMinDate = useMemo(() => {
    const base = toDate(minDate) || startOfToday();
    return base;
  }, [minDate]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Capture props at open time, then sync draft once
  useEffect(() => {
    if (!isOpen) return;

    if (isRange) {
      const nextRange = normalizeRange(rangeValue);
      setDraftRange(nextRange);
      setActiveField(nextRange[0] && !nextRange[1] ? 'return' : 'departure');
    } else {
      setDraftSingle(toDate(value));
      setActiveField('departure');
    }

    if (withTime) {
      const raw = timeValue || '10:00';
      // accept HH:mm or Date
      if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
        const hh = String(raw.getHours()).padStart(2, '0');
        const mm = String(raw.getMinutes()).padStart(2, '0');
        setDraftTime(`${hh}:${mm}`);
      } else {
        setDraftTime(String(raw).slice(0, 5));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Background scroll lock with ref-count so multiple sheets don't leave body stuck
  useEffect(() => {
    if (!isOpen) return;

    scrollYRef.current = window.scrollY || window.pageYOffset || 0;
    const { body, documentElement: html } = document;
    const lockState = getScrollLockState();

    if (lockState.count === 0) {
      lockState.scrollY = scrollYRef.current;
      lockState.prev = {
        bodyOverflow: body.style.overflow,
        bodyPosition: body.style.position,
        bodyTop: body.style.top,
        bodyLeft: body.style.left,
        bodyRight: body.style.right,
        bodyWidth: body.style.width,
        htmlOverflow: html.style.overflow,
        htmlOverscroll: html.style.overscrollBehavior,
        htmlScrollBehavior: html.style.scrollBehavior,
      };

      body.style.overflow = 'hidden';
      body.style.position = 'fixed';
      body.style.top = `-${lockState.scrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
    }

    lockState.count += 1;

    return () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();

      lockState.count = Math.max(0, lockState.count - 1);
      if (lockState.count > 0 || !lockState.prev) return;

      const prev = lockState.prev;
      const y =
        Math.abs(parseInt(body.style.top || '0', 10)) || lockState.scrollY || 0;

      html.style.scrollBehavior = 'auto';
      body.style.overflow = prev.bodyOverflow || '';
      body.style.position = prev.bodyPosition || '';
      body.style.top = prev.bodyTop || '';
      body.style.left = prev.bodyLeft || '';
      body.style.right = prev.bodyRight || '';
      body.style.width = prev.bodyWidth || '';
      html.style.overflow = prev.htmlOverflow || '';
      html.style.overscrollBehavior = prev.htmlOverscroll || '';

      lockState.prev = null;
      lockState.scrollY = 0;

      window.scrollTo(0, y);
      requestAnimationFrame(() => {
        window.scrollTo(0, y);
        requestAnimationFrame(() => {
          window.scrollTo(0, y);
          html.style.scrollBehavior = prev.htmlScrollBehavior || '';
        });
      });
    };
  }, [isOpen]);

  const handlePickerChange = (next) => {
    if (isRange) {
      const normalized = normalizeRange(next);
      setDraftRange(normalized);
      if (normalized[0] && !normalized[1]) {
        setActiveField('return');
      } else if (normalized[0] && normalized[1]) {
        setActiveField('return');
      }
      return;
    }
    setDraftSingle(toDate(next));
  };

  const mergeDateAndTime = (date, timeStr) => {
    if (!date) return null;
    const [hh = '10', mm = '00'] = String(timeStr || '10:00').split(':');
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setHours(Number(hh) || 0, Number(mm) || 0, 0, 0);
    return next;
  };

  const handleApply = () => {
    const canApply = isRange
      ? Boolean(draftRange?.[0] && draftRange?.[1])
      : Boolean(draftSingle);

    if (!canApply) return;

    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();

    if (isRange) {
      onApply?.({ mode: 'range', range: draftRange, time: withTime ? draftTime : undefined });
    } else {
      const valueOut = withTime ? mergeDateAndTime(draftSingle, draftTime) : draftSingle;
      onApply?.({
        mode: 'single',
        value: valueOut,
        time: withTime ? draftTime : undefined,
      });
    }
    onClose?.();
  };

  const handleMaskTouchMove = (e) => {
    e.preventDefault();
  };

  if (!mounted || !isOpen) return null;

  const canApply = isRange
    ? Boolean(draftRange?.[0] && draftRange?.[1])
    : Boolean(draftSingle);

  const resolvedSubtitle =
    subtitle ||
    (isRange
      ? 'Select your departure and return dates'
      : 'Select your departure date');

  return createPortal(
    <>
      <div
        className={styles.mask}
        onClick={onClose}
        onTouchMove={handleMaskTouchMove}
        aria-hidden="true"
      />
      <div
        ref={sheetRef}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={resolvedTitle}
      >
        <div className={styles.handle} />
        <div className={styles.header}>
          <div className={styles.headerText}>
            <h3 className={styles.title}>{resolvedTitle}</h3>
            <p className={styles.subtitle}>{resolvedSubtitle}</p>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close date picker"
          >
            <FaTimes size={14} />
          </button>
        </div>

        <div className={styles.body}>
          <div
            className={`${styles.summaryRow} ${!isRange ? styles.summaryRowSingle : ''}`}
          >
            <button
              type="button"
              className={`${styles.summaryCard} ${
                activeField === 'departure' ? styles.summaryCardActive : ''
              }`}
              onClick={() => {
                setActiveField('departure');
                if (isRange && draftRange?.[0] && draftRange?.[1]) {
                  setDraftRange([null, null]);
                }
              }}
            >
              <FaCalendarAlt size={15} className={styles.summaryIcon} />
              <span>
                <span className={styles.summaryLabel}>{startLabel}</span>
                <span className={styles.summaryValue}>
                  {formatDisplay(isRange ? draftRange?.[0] : draftSingle)}
                </span>
              </span>
            </button>

            {isRange && (
              <button
                type="button"
                className={`${styles.summaryCard} ${
                  activeField === 'return' ? styles.summaryCardActive : ''
                }`}
                onClick={() => setActiveField('return')}
              >
                <FaCalendarAlt size={15} className={styles.summaryIcon} />
                <span>
                  <span className={styles.summaryLabel}>{endLabel}</span>
                  <span className={styles.summaryValue}>
                    {formatDisplay(draftRange?.[1])}
                  </span>
                </span>
              </button>
            )}
          </div>

          <div className={styles.calendarWrap}>
            <DatePicker
              type={isRange ? 'range' : 'default'}
              value={isRange ? draftRange : draftSingle}
              onChange={handlePickerChange}
              minDate={resolvedMinDate}
              numberOfColumns={1}
              allowSingleDateInRange={false}
              size="md"
              hideOutsideDates
              getDayProps={() => ({
                // Larger hit area + iOS-friendly tap behavior
                style: {
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                  cursor: 'pointer',
                },
              })}
            />
          </div>

          {withTime && (
            <div className={styles.timeRow}>
              <label className={styles.timeLabel} htmlFor="mobile-date-time">
                Time
              </label>
              <input
                id="mobile-date-time"
                type="time"
                className={styles.timeInput}
                value={draftTime}
                onChange={(e) => setDraftTime(e.target.value || '10:00')}
              />
            </div>
          )}
        </div>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.applyBtn}
            onClick={handleApply}
            disabled={!canApply}
          >
            Apply Dates →
          </button>
        </div>
      </div>
    </>,
    document.body
  );
}
