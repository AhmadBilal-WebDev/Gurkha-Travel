'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { RangeSlider } from '@mantine/core';
import { FaCheck } from 'react-icons/fa';
import { IoArrowBack } from 'react-icons/io5';
import { MdFilterListAlt } from 'react-icons/md';
import FilterOptionRow from '@/components/Hotels/HotelListing/Filters/FilterOptionRow';
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';
import styles from './MobileFilterSheet.module.css';

export function getActivityCategoryValue(activity) {
  const category = activity?.category;
  if (category && typeof category === 'object') {
    return String(category.slug || category.name || '').trim();
  }
  return String(category || activity?.type || '').trim();
}

export function formatActivityCategory(value) {
  return value
    ? String(value).replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
    : '';
}

const INITIAL_VISIBLE = 12;

export function ExpandableFilterGroup({ items = [], renderItem }) {
  const [showAll, setShowAll] = useState(false);
  const visibleItems = showAll ? items : items.slice(0, INITIAL_VISIBLE);
  const hasMore = items.length > INITIAL_VISIBLE;

  return (
    <>
      <div className="hotel-filter-checkbox-group">
        {visibleItems.map((item, index) => renderItem(item, index))}
      </div>
      {hasMore && (
        <button
          type="button"
          className={styles.filterMoreBtn}
          onClick={() => setShowAll((prev) => !prev)}
        >
          {showAll ? 'View Less' : `View More (${items.length - INITIAL_VISIBLE})`}
        </button>
      )}
    </>
  );
}

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price_low', label: 'Price: Low to High' },
  { value: 'price_high', label: 'Price: High to Low' },
];

function toggleValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function countMatchingActivities({
  activityList = [],
  priceRange,
  activeFilters = [],
  getDisplayPrice,
}) {
  if (!activityList.length) return 0;

  return activityList.filter((activity) => {
    const price = typeof getDisplayPrice === 'function' ? getDisplayPrice(activity) : Number(activity.sale_price || 0);

    if (price > 0 && (price < priceRange[0] || price > priceRange[1])) {
      return false;
    }

    if (activeFilters.length > 0) {
      const categoryFilters = activeFilters
        .filter((filter) => filter.startsWith('category_'))
        .map((filter) => filter.replace('category_', ''));

      if (categoryFilters.length > 0) {
        const activityCategory = getActivityCategoryValue(activity);
        if (!categoryFilters.includes(activityCategory)) return false;
      }

      const durationFilters = activeFilters
        .filter((filter) => filter.startsWith('duration_'))
        .map((filter) => filter.replace('duration_', ''));

      if (durationFilters.length > 0) {
        const activityDuration = activity.activity_duration?.trim() || '';
        if (!durationFilters.includes(activityDuration)) return false;
      }

      const languageFilters = activeFilters
        .filter((filter) => filter.startsWith('language_'))
        .map((filter) => filter.replace('language_', ''));

      if (languageFilters.length > 0) {
        const activityCodes = (activity.languages || [])
          .map((lang) => String(lang?.code || '').trim())
          .filter(Boolean);
        const hasSelectedLanguage = languageFilters.some((code) => activityCodes.includes(code));
        if (!hasSelectedLanguage) return false;
      }
    }

    return true;
  }).length;
}

export function getActiveActivityFilterCount({
  priceRange,
  minPrice,
  maxPrice,
  activeFilters = [],
}) {
  let count = 0;
  if (
    Number(priceRange?.[0]) !== Number(minPrice) ||
    Number(priceRange?.[1]) !== Number(maxPrice)
  ) {
    count += 1;
  }
  if (activeFilters.some((f) => f.startsWith('category_'))) count += 1;
  if (activeFilters.some((f) => f.startsWith('duration_'))) count += 1;
  if (activeFilters.some((f) => f.startsWith('language_'))) count += 1;
  return count;
}

export function MobileFilterTrigger({
  onOpenFilters,
  activeCount = 0,
}) {
  return (
    <div className={`${styles.triggerBar} d-md-none`}>
      <button
        type="button"
        className={`${styles.triggerBtn}${activeCount > 0 ? ` ${styles.triggerBtnActive}` : ''}`}
        onClick={onOpenFilters}
      >
        <MdFilterListAlt size={16} aria-hidden />
        Filters
        {activeCount > 0 ? <span className={styles.triggerBadge}>{activeCount}</span> : null}
      </button>
    </div>
  );
}

export function MobileSortSheet({ opened, onClose, sortBy, setSortBy }) {
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!opened) return;
    const { body } = document;
    const prev = body.style.overflow;
    body.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prev;
    };
  }, [opened]);

  if (!opened || !portalReady) return null;

  return createPortal(
    <>
      <div className={styles.mask} onClick={onClose} aria-hidden="true" />
      <div className={styles.sortSheet} role="dialog" aria-modal="true" aria-label="Sort activities">
        <div className={styles.sortHandle} aria-hidden="true" />
        <h3 className={styles.sortTitle}>Sort By</h3>
        <div className={styles.sortList}>
          {SORT_OPTIONS.map((option) => {
            const active = sortBy === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={`${styles.sortOption}${active ? ` ${styles.sortOptionActive}` : ''}`}
                onClick={() => {
                  setSortBy?.(option.value);
                  onClose?.();
                }}
              >
                <span>{option.label}</span>
                {active ? <FaCheck size={12} aria-hidden /> : null}
              </button>
            );
          })}
        </div>
      </div>
    </>,
    document.body
  );
}

export default function MobileFilterSheet({
  opened,
  onClose,
  activityList = [],
  priceRange,
  setPriceRange,
  activeFilters = [],
  setActiveFilters,
  minPrice,
  maxPrice,
  currency = 'GBP',
  categoryFilters = [],
  durationFilters = [],
  languageFilters = [],
  getDisplayPrice,
}) {
  const [portalReady, setPortalReady] = useState(false);
  const [draftPrice, setDraftPrice] = useState([minPrice ?? 0, maxPrice ?? 0]);
  const [draftCategories, setDraftCategories] = useState([]);
  const [draftDurations, setDraftDurations] = useState([]);
  const [draftLanguages, setDraftLanguages] = useState([]);

  const safeMin = minPrice ?? 0;
  const safeMax = Math.max(safeMin + 1, maxPrice ?? 1000);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!opened) return;
    setDraftPrice([
      Number.isFinite(Number(priceRange?.[0])) ? Number(priceRange[0]) : safeMin,
      Number.isFinite(Number(priceRange?.[1])) ? Number(priceRange[1]) : safeMax,
    ]);
    setDraftCategories(
      activeFilters
        .filter((f) => f.startsWith('category_'))
        .map((f) => f.replace('category_', ''))
    );
    setDraftDurations(
      activeFilters
        .filter((f) => f.startsWith('duration_'))
        .map((f) => f.replace('duration_', ''))
    );
    setDraftLanguages(
      activeFilters
        .filter((f) => f.startsWith('language_'))
        .map((f) => f.replace('language_', ''))
    );
  }, [opened, priceRange, activeFilters, safeMin, safeMax]);

  useEffect(() => {
    if (!opened) return;
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY;
    const prev = {
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyWidth: body.style.width,
      htmlOverflow: html.style.overflow,
    };

    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';
    html.style.overflow = 'hidden';

    return () => {
      body.style.overflow = prev.bodyOverflow;
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.width = prev.bodyWidth;
      html.style.overflow = prev.htmlOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [opened]);

  const draftFilters = useMemo(
    () => [
      ...draftCategories.map((c) => `category_${c}`),
      ...draftDurations.map((d) => `duration_${d}`),
      ...draftLanguages.map((l) => `language_${l}`),
    ],
    [draftCategories, draftDurations, draftLanguages]
  );

  const previewCount = useMemo(
    () =>
      countMatchingActivities({
        activityList,
        priceRange: draftPrice,
        activeFilters: draftFilters,
        getDisplayPrice,
      }),
    [activityList, draftPrice, draftFilters, getDisplayPrice]
  );

  const clearDraftAndApply = () => {
    const reset = [safeMin, safeMax];
    setDraftPrice(reset);
    setDraftCategories([]);
    setDraftDurations([]);
    setDraftLanguages([]);
    setPriceRange?.(reset);
    setActiveFilters?.((prev) =>
      prev.filter((f) => !f.startsWith('category_') && !f.startsWith('duration_') && !f.startsWith('language_'))
    );
  };

  const handleApply = () => {
    setPriceRange?.([
      Number(draftPrice?.[0] ?? safeMin),
      Number(draftPrice?.[1] ?? safeMax),
    ]);
    setActiveFilters?.((prev) => {
      const kept = prev.filter(
        (f) => !f.startsWith('category_') && !f.startsWith('duration_') && !f.startsWith('language_')
      );
      return [...kept, ...draftFilters];
    });
    onClose?.();
  };

  if (!opened || !portalReady) return null;

  return createPortal(
    <>
      <div className={styles.mask} onClick={onClose} aria-hidden="true" />
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Filter Activities">
        <div className={styles.header}>
          <button type="button" className={styles.headerBtn} onClick={onClose} aria-label="Close filters">
            <IoArrowBack size={18} />
          </button>
          <h3 className={styles.headerTitle}>Filter Activities</h3>
          <button type="button" className={`${styles.headerBtn} ${styles.headerBtnReset}`} onClick={clearDraftAndApply}>
            Reset
          </button>
        </div>

        <div className={styles.body}>
          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Price per person</h4>
            <RangeSlider
              className="hotel-filter-slider"
              min={safeMin}
              max={safeMax}
              color="#1a7a3c"
              value={draftPrice}
              onChange={setDraftPrice}
              minRange={0}
              step={1}
              label={null}
            />
            <div className="hotel-filter-price-ends">
              <span>
                {currency} {Math.round(Number(draftPrice?.[0] ?? safeMin))}
              </span>
              <span>
                <span>{currency} {Math.round(Number(draftPrice?.[1] ?? safeMax))}</span>
              </span>
            </div>
          </section>

          {categoryFilters.length > 0 ? (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">Category</h4>
              <ExpandableFilterGroup
                items={categoryFilters}
                renderItem={(option) => (
                  <FilterOptionRow
                    key={option.value}
                    checked={draftCategories.includes(option.value)}
                    onChange={() => setDraftCategories((prev) => toggleValue(prev, option.value))}
                    label={option.label}
                    count={option.count}
                  />
                )}
              />
            </section>
          ) : null}

          {durationFilters.length > 0 ? (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">Duration</h4>
              <ExpandableFilterGroup
                items={durationFilters}
                renderItem={({ duration, count }) => (
                  <FilterOptionRow
                    key={duration}
                    checked={draftDurations.includes(duration)}
                    onChange={() => setDraftDurations((prev) => toggleValue(prev, duration))}
                    label={duration}
                    count={count}
                  />
                )}
              />
            </section>
          ) : null}

          {languageFilters.length > 0 ? (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">Language</h4>
              <ExpandableFilterGroup
                items={languageFilters}
                renderItem={(option) => (
                  <FilterOptionRow
                    key={option.code}
                    checked={draftLanguages.includes(option.code)}
                    onChange={() => setDraftLanguages((prev) => toggleValue(prev, option.code))}
                    label={option.label}
                    count={option.count}
                  />
                )}
              />
            </section>
          ) : null}
        </div>

        <div className={styles.footer}>
          <button type="button" className={styles.resetBtn} onClick={clearDraftAndApply}>
            Reset
          </button>
          <button type="button" className={styles.applyBtn} onClick={handleApply}>
            Apply Filters ({previewCount})
          </button>
        </div>
      </div>
    </>,
    document.body
  );
}
