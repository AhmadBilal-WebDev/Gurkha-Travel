'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Autocomplete, RangeSlider } from '@mantine/core';
import { IoArrowBack } from 'react-icons/io5';
import { MdFilterListAlt } from 'react-icons/md';
import { FiSearch } from 'react-icons/fi';
import { useCurrency } from '@/util/currency';
import { usePackageList } from '../PackageListingContext';
import FilterOptionRow from '@/components/Hotels/HotelListing/Filters/FilterOptionRow';
import styles from './MobileFilterSheet.module.css';
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';

const STAR_OPTIONS = [
  { value: 5, label: '5 stars' },
  { value: 4, label: '4 stars' },
  { value: 3, label: '3 stars' },
  { value: 2, label: '2 stars' },
  { value: 1, label: '1 star' },
  { value: 0, label: 'Other' },
];

const MEAL_OPTIONS = [
  { value: 'room only', label: 'Room only' },
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'bed and breakfast', label: 'Bed and breakfast' },
  { value: 'half board', label: 'Half board' },
  { value: 'full board', label: 'Full board' },
];

const formatPrice = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value ?? '';
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
};

function toggleValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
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
        <MdFilterListAlt size={14} aria-hidden />
        Filters
        {activeCount > 0 ? <span className={styles.triggerBadge}>{activeCount}</span> : null}
      </button>
    </div>
  );
}

export default function MobileFilterSheet({ opened, onClose }) {
  const {
    search,
    setSearch,
    star,
    setStar,
    meal,
    setMeal,
    discountOnly,
    setDiscountOnly,
    showDiscountFilter,
    discountCount,
    priceRange,
    setPriceRange,
    minPrice,
    maxPrice,
    hotelNames,
    resetFilters,
    countMatchingPackages,
  } = usePackageList();
  const { currency } = useCurrency();
  const [portalReady, setPortalReady] = useState(false);

  const [draftSearch, setDraftSearch] = useState('');
  const [draftStar, setDraftStar] = useState([]);
  const [draftMeal, setDraftMeal] = useState([]);
  const [draftDiscountOnly, setDraftDiscountOnly] = useState(false);
  const [draftPrice, setDraftPrice] = useState([minPrice, maxPrice]);

  const previewCount = useMemo(
    () =>
      countMatchingPackages?.({
        search: draftSearch,
        star: draftStar,
        meal: draftMeal,
        discountOnly: draftDiscountOnly,
        priceRange: draftPrice,
      }) ?? 0,
    [countMatchingPackages, draftSearch, draftStar, draftMeal, draftDiscountOnly, draftPrice]
  );

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!opened) return;

    setDraftSearch(search || '');
    setDraftStar(Array.isArray(star) ? [...star] : []);
    setDraftMeal(Array.isArray(meal) ? [...meal] : []);
    setDraftDiscountOnly(Boolean(discountOnly));
    setDraftPrice([
      Number.isFinite(Number(priceRange?.[0])) ? Number(priceRange[0]) : minPrice,
      Number.isFinite(Number(priceRange?.[1])) ? Number(priceRange[1]) : maxPrice,
    ]);
  }, [opened, search, star, meal, discountOnly, priceRange, minPrice, maxPrice]);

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

  const priceLow = Number(draftPrice?.[0] ?? minPrice);
  const priceHigh = Number(draftPrice?.[1] ?? maxPrice);

  const handleReset = () => {
    setDraftSearch('');
    setDraftStar([]);
    setDraftMeal([]);
    setDraftDiscountOnly(false);
    setDraftPrice([minPrice, maxPrice]);
    resetFilters?.();
  };

  const handleApply = () => {
    setSearch(draftSearch?.trim() ? draftSearch.trim() : null);
    setStar(draftStar);
    setMeal(draftMeal);
    setDiscountOnly(draftDiscountOnly);
    setPriceRange([
      Number(draftPrice?.[0] ?? minPrice),
      Number(draftPrice?.[1] ?? maxPrice),
    ]);
    onClose?.();
  };

  if (!opened || !portalReady) return null;

  return createPortal(
    <>
      <div className={styles.mask} onClick={onClose} aria-hidden="true" />
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Filter Packages">
        <div className={styles.header}>
          <button type="button" className={styles.headerBtn} onClick={onClose} aria-label="Close filters">
            <IoArrowBack size={18} />
          </button>
          <h3 className={styles.headerTitle}>Filter Packages</h3>
          <button type="button" className={`${styles.headerBtn} ${styles.headerBtnReset}`} onClick={handleReset}>
            Reset
          </button>
        </div>

        <div className={styles.body}>
          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Search by name</h4>
            <Autocomplete
              className={styles.searchInput}
              value={draftSearch}
              onChange={setDraftSearch}
              placeholder="Hotel name"
              data={hotelNames || []}
              limit={10}
              withScrollArea={false}
              maxDropdownHeight={180}
              leftSection={<FiSearch size={16} aria-hidden="true" />}
              leftSectionPointerEvents="none"
              comboboxProps={{
                withinPortal: true,
                zIndex: 10060,
                transitionProps: { duration: 0 },
              }}
            />
          </section>

          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Your budget</h4>
            <RangeSlider
              className="hotel-filter-slider"
              min={minPrice}
              max={maxPrice}
              color="#1a7a3c"
              value={draftPrice}
              onChange={setDraftPrice}
              minRange={0.1}
              step={0.01}
              label={null}
            />
            <div className="hotel-filter-price-ends">
              <span>{currency} {formatPrice(priceLow)}</span>
              <span>{currency} {formatPrice(priceHigh)}</span>
            </div>
          </section>

          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Star rating</h4>
            <div className="hotel-filter-checkbox-group">
              {STAR_OPTIONS.map((option) => (
                <FilterOptionRow
                  key={option.value}
                  checked={draftStar.includes(option.value)}
                  onChange={() => setDraftStar((prev) => toggleValue(prev, option.value))}
                  label={option.label}
                />
              ))}
            </div>
          </section>

          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Meal type</h4>
            <div className="hotel-filter-checkbox-group">
              {MEAL_OPTIONS.map((option) => (
                <FilterOptionRow
                  key={option.value}
                  checked={draftMeal.includes(option.value)}
                  onChange={() => setDraftMeal((prev) => toggleValue(prev, option.value))}
                  label={option.label}
                />
              ))}
            </div>
          </section>

          {showDiscountFilter && (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">Discount</h4>
              <div className="hotel-filter-checkbox-group">
                <FilterOptionRow
                  checked={draftDiscountOnly}
                  onChange={() => setDraftDiscountOnly((prev) => !prev)}
                  label="Discount deals"
                  count={discountCount ?? 0}
                />
              </div>
            </section>
          )}
        </div>

        <div className={styles.footer}>
          <button type="button" className={styles.resetBtn} onClick={handleReset}>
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

export function getActivePackageFilterCount({
  search,
  star,
  meal,
  discountOnly,
  priceRange,
  minPrice,
  maxPrice,
}) {
  let count = 0;
  if (search?.trim()) count += 1;
  if (Array.isArray(star) && star.length > 0) count += 1;
  if (Array.isArray(meal) && meal.length > 0) count += 1;
  if (discountOnly) count += 1;
  if (
    Number(priceRange?.[0]) !== Number(minPrice) ||
    Number(priceRange?.[1]) !== Number(maxPrice)
  ) {
    count += 1;
  }
  return count;
}
