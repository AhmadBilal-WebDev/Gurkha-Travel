'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Autocomplete, RangeSlider } from '@mantine/core';
import { FaCheck } from 'react-icons/fa';
import { IoArrowBack } from 'react-icons/io5';
import { MdFilterListAlt, MdMap } from 'react-icons/md';
import { useCurrency } from '@/util/currency';
import { useHotelList } from '../HotelListingContext';
import { GUEST_RATING_OPTIONS } from '@/util/hotelListingHelpers';
import { FiSearch } from 'react-icons/fi';
import FilterOptionRow from './FilterOptionRow';
import styles from './MobileFilterSheet.module.css';
import './HotelFilters.css';

const STAR_OPTIONS = [
  { value: 5, label: '5 stars' },
  { value: 4, label: '4 stars' },
  { value: 3, label: '3 stars' },
  { value: 2, label: '2 stars' },
  { value: 1, label: '1 star' },
  { value: 0, label: 'Unrated' },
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

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A–Z' },
];

const DISTANCE_OPTIONS = [
  { value: '0-500', label: '0 – 500 m' },
  { value: '500-1000', label: '500 m – 1 km' },
  { value: '1000-2000', label: '1 – 2 km' },
  { value: '2000+', label: 'More than 2 km' },
];

function toggleValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function MobileFilterTrigger({
  onOpenFilters,
  onOpenMap,
  activeCount = 0,
  showFilters = true,
}) {
  if (!showFilters && !onOpenMap) return null;

  return (
    <div className={`${styles.triggerBar} d-md-none`}>
      {showFilters ? (
        <button
          type="button"
          className={`${styles.triggerBtn}${activeCount > 0 ? ` ${styles.triggerBtnActive}` : ''}`}
          onClick={onOpenFilters}
        >
          <MdFilterListAlt size={14} aria-hidden />
          Filters
          {activeCount > 0 ? <span className={styles.triggerBadge}>{activeCount}</span> : null}
        </button>
      ) : null}
      {onOpenMap ? (
        <button
          type="button"
          className={styles.mapTriggerBtn}
          onClick={onOpenMap}
        >
          <MdMap size={14} aria-hidden />
          Map View
        </button>
      ) : null}
    </div>
  );
}

export function MobileSortSheet({ opened, onClose }) {
  const { sort, setSort } = useHotelList();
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
      <div className={styles.sortSheet} role="dialog" aria-modal="true" aria-label="Sort hotels">
        <div className={styles.sortHandle} aria-hidden="true" />
        <h3 className={styles.sortTitle}>Sort By</h3>
        <div className={styles.sortList}>
          {SORT_OPTIONS.map((option) => {
            const active = sort === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={`${styles.sortOption}${active ? ` ${styles.sortOptionActive}` : ''}`}
                onClick={() => {
                  setSort(option.value);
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

export default function MobileFilterSheet({ opened, onClose }) {
  const {
    search,
    setSearch,
    star,
    setStar,
    meal,
    setMeal,
    propertyType,
    setPropertyType,
    availablePropertyTypes,
    showPropertyType,
    discountOnly,
    setDiscountOnly,
    showDiscountFilter,
    guestRating,
    setGuestRating,
    showGuestRating,
    distances,
    setDistances,
    priceRange,
    setPriceRange,
    minPrice,
    maxPrice,
    hotelNames,
    showDistance,
    distanceFilterTitle,
    resetPriceRange,
    countMatchingHotels,
    starCounts,
    mealCounts,
    propertyTypeCounts,
    guestRatingCounts,
    discountCount,
    distanceCounts,
  } = useHotelList();
  const { currency } = useCurrency();
  const [portalReady, setPortalReady] = useState(false);

  const [draftSearch, setDraftSearch] = useState('');
  const [draftStar, setDraftStar] = useState([]);
  const [draftMeal, setDraftMeal] = useState([]);
  const [draftPropertyType, setDraftPropertyType] = useState([]);
  const [draftDiscountOnly, setDraftDiscountOnly] = useState(false);
  const [draftGuestRating, setDraftGuestRating] = useState([]);
  const [draftDistances, setDraftDistances] = useState([]);
  const [draftPrice, setDraftPrice] = useState([minPrice, maxPrice]);

  const previewCount = useMemo(
    () =>
      countMatchingHotels({
        search: draftSearch,
        star: draftStar,
        meal: draftMeal,
        propertyType: draftPropertyType,
        discountOnly: draftDiscountOnly,
        guestRating: draftGuestRating,
        distances: draftDistances,
        priceRange: draftPrice,
      }),
    [countMatchingHotels, draftSearch, draftStar, draftMeal, draftPropertyType, draftDiscountOnly, draftGuestRating, draftDistances, draftPrice]
  );

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!opened) return;

    setDraftSearch(search || '');
    setDraftStar(Array.isArray(star) ? [...star] : []);
    setDraftMeal(Array.isArray(meal) ? [...meal] : []);
    setDraftPropertyType(Array.isArray(propertyType) ? [...propertyType] : []);
    setDraftDiscountOnly(Boolean(discountOnly));
    setDraftGuestRating(Array.isArray(guestRating) ? [...guestRating] : []);
    setDraftDistances(Array.isArray(distances) ? [...distances] : []);
    setDraftPrice([
      Number.isFinite(Number(priceRange?.[0])) ? Number(priceRange[0]) : minPrice,
      Number.isFinite(Number(priceRange?.[1])) ? Number(priceRange[1]) : maxPrice,
    ]);
  }, [opened, search, star, meal, propertyType, discountOnly, guestRating, distances, priceRange, minPrice, maxPrice]);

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
    setDraftPropertyType([]);
    setDraftDiscountOnly(false);
    setDraftGuestRating([]);
    setDraftDistances([]);
    setDraftPrice([minPrice, maxPrice]);
    setSearch(null);
    setStar([]);
    setMeal([]);
    setPropertyType([]);
    setDiscountOnly(false);
    setGuestRating([]);
    setDistances([]);
    resetPriceRange();
  };

  const handleApply = () => {
    setSearch(draftSearch?.trim() ? draftSearch.trim() : null);
    setStar(draftStar);
    setMeal(draftMeal);
    setPropertyType(draftPropertyType);
    setDiscountOnly(draftDiscountOnly);
    setGuestRating(draftGuestRating);
    setDistances(draftDistances);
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
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Filter Hotels">
        <div className={styles.header}>
          <button type="button" className={styles.headerBtn} onClick={onClose} aria-label="Close filters">
            <IoArrowBack size={18} />
          </button>
          <h3 className={styles.headerTitle}>Filter Hotels</h3>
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
            <h4 className="hotel-filter-section__label">Price per night</h4>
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
                  count={starCounts?.[option.value] ?? 0}
                />
              ))}
            </div>
          </section>

          {showGuestRating ? (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">Guest rating</h4>
              <div className="hotel-filter-checkbox-group">
                {GUEST_RATING_OPTIONS.map((option) => (
                  <FilterOptionRow
                    key={option.value}
                    checked={draftGuestRating.includes(option.value)}
                    onChange={() => setDraftGuestRating((prev) => toggleValue(prev, option.value))}
                    label={option.label}
                    count={guestRatingCounts?.[option.value] ?? 0}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Meal type</h4>
            <div className="hotel-filter-checkbox-group">
              {MEAL_OPTIONS.map((option) => (
                <FilterOptionRow
                  key={option.value}
                  checked={draftMeal.includes(option.value)}
                  onChange={() => setDraftMeal((prev) => toggleValue(prev, option.value))}
                  label={option.label}
                  count={mealCounts?.[option.value] ?? 0}
                />
              ))}
            </div>
          </section>

          {showPropertyType ? (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">Property type</h4>
              <div className="hotel-filter-checkbox-group">
                {availablePropertyTypes.map((type) => (
                  <FilterOptionRow
                    key={type}
                    checked={draftPropertyType.includes(type)}
                    onChange={() => setDraftPropertyType((prev) => toggleValue(prev, type))}
                    label={type}
                    count={propertyTypeCounts?.[type] ?? 0}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showDiscountFilter ? (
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
          ) : null}

          {showDistance ? (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">{distanceFilterTitle || 'Distance'}</h4>
              <div className="hotel-filter-checkbox-group">
                {DISTANCE_OPTIONS.map((option) => (
                  <FilterOptionRow
                    key={option.value}
                    checked={draftDistances.includes(option.value)}
                    onChange={() => setDraftDistances((prev) => toggleValue(prev, option.value))}
                    label={option.label}
                    count={distanceCounts?.[option.value] ?? 0}
                  />
                ))}
              </div>
            </section>
          ) : null}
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

export function getActiveHotelFilterCount({
  search,
  star,
  meal,
  propertyType,
  discountOnly,
  guestRating,
  distances,
  priceRange,
  minPrice,
  maxPrice,
  showDistance,
  showPropertyType,
  showDiscountFilter,
  showGuestRating,
}) {
  let count = 0;
  if (search?.trim()) count += 1;
  if (Array.isArray(star) && star.length > 0) count += 1;
  if (Array.isArray(meal) && meal.length > 0) count += 1;
  if (showPropertyType && Array.isArray(propertyType) && propertyType.length > 0) count += 1;
  if (showDiscountFilter && discountOnly) count += 1;
  if (showGuestRating && Array.isArray(guestRating) && guestRating.length > 0) count += 1;
  if (showDistance && Array.isArray(distances) && distances.length > 0) count += 1;
  if (
    Number(priceRange?.[0]) !== Number(minPrice) ||
    Number(priceRange?.[1]) !== Number(maxPrice)
  ) {
    count += 1;
  }
  return count;
}
