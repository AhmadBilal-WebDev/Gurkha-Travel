'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Autocomplete, RangeSlider } from '@mantine/core';
import { FaCheck } from 'react-icons/fa';
import { IoArrowBack } from 'react-icons/io5';
import { MdFilterListAlt, MdOutlineSwapVert } from 'react-icons/md';
import { LiaAngleDownSolid } from 'react-icons/lia';
import { useCurrency } from '@/util/currency';
import { useFilters } from './FilterContext';
import styles from './MobileFilterSheet.module.css';

const RATING_OPTIONS = [
  { value: 5, label: '5 Stars' },
  { value: 4, label: '4 Stars' },
  { value: 3, label: '3 Stars' },
  { value: 2, label: '2 Stars' },
  { value: 1, label: '1 Star' },
  { value: 0, label: 'Unrated' },
];

const DISTANCE_OPTIONS = [
  { value: '0-500', label: '0 – 500 m' },
  { value: '500-1000', label: '500 m – 1 km' },
  { value: '1000-2000', label: '1 – 2 km' },
  { value: '2000+', label: 'More than 2 km' },
  { value: 'unknown', label: 'Not specified' },
];

const SORT_OPTIONS = [
  { value: 'default', label: 'Recommended' },
  { value: 'nearest_makkah', label: 'Hotels Near Masjid al-Haram' },
  { value: 'nearest_madinah', label: 'Hotels Near Masjid an-Nabawi' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

function toggleValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function Chip({ active, label, onClick }) {
  return (
    <button
      type="button"
      className={`${styles.chip}${active ? ` ${styles.chipActive}` : ''}`}
      onClick={onClick}
      aria-pressed={active}
    >
      {active ? <FaCheck size={10} className={styles.chipCheck} aria-hidden /> : null}
      {label}
    </button>
  );
}

export function getActiveUmrahFilterCount({
  priceRange,
  minPrice,
  maxPrice,
  makkahHotelSearch,
  makkahRatings,
  makkahHaramView,
  makkahKaabaView,
  makkahDistances,
  madinahHotelSearch,
  madinahRatings,
  madinahHaramView,
  madinahDistances,
}) {
  let count = 0;
  if (
    Number(priceRange?.[0]) !== Number(minPrice) ||
    Number(priceRange?.[1]) !== Number(maxPrice)
  ) {
    count += 1;
  }
  if (makkahHotelSearch?.trim()) count += 1;
  if (Array.isArray(makkahRatings) && makkahRatings.length > 0) count += 1;
  if (makkahHaramView || makkahKaabaView) count += 1;
  if (Array.isArray(makkahDistances) && makkahDistances.length > 0) count += 1;
  if (madinahHotelSearch?.trim()) count += 1;
  if (Array.isArray(madinahRatings) && madinahRatings.length > 0) count += 1;
  if (madinahHaramView) count += 1;
  if (Array.isArray(madinahDistances) && madinahDistances.length > 0) count += 1;
  return count;
}

export function MobileFilterTrigger({
  onOpenFilters,
  onOpenSort,
  activeCount = 0,
  sortActive = false,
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
      <button
        type="button"
        className={`${styles.sortTriggerBtn}${sortActive ? ` ${styles.sortTriggerBtnActive}` : ''}`}
        onClick={onOpenSort}
      >
        <MdOutlineSwapVert size={16} aria-hidden />
        Sort
        <LiaAngleDownSolid size={12} aria-hidden />
      </button>
    </div>
  );
}

export function MobileSortSheet({ opened, onClose }) {
  const { sortBy, setSortBy } = useFilters();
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
      <div className={styles.sortSheet} role="dialog" aria-modal="true" aria-label="Sort packages">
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
                  setSortBy(option.value);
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
    priceRange,
    setPriceRange,
    minPrice,
    maxPrice,
    priceType,
    setPriceType,
    currency: baseCurrency,
    makkahHotelSearch,
    setMakkahHotelSearch,
    makkahRatings,
    setMakkahRatings,
    makkahHaramView,
    setMakkahHaramView,
    makkahKaabaView,
    setMakkahKaabaView,
    makkahDistances,
    setMakkahDistances,
    makkahHotelNames = [],
    madinahHotelSearch,
    setMadinahHotelSearch,
    madinahRatings,
    setMadinahRatings,
    madinahHaramView,
    setMadinahHaramView,
    madinahDistances,
    setMadinahDistances,
    madinahHotelNames = [],
    resetFilters,
    countMatchingPackages,
  } = useFilters();
  const { currency: selectedCurrency } = useCurrency();
  const displayCurrency = selectedCurrency || baseCurrency || 'GBP';

  const [portalReady, setPortalReady] = useState(false);
  const [draftPriceType, setDraftPriceType] = useState(priceType || 'pp');
  const [draftPrice, setDraftPrice] = useState([minPrice, maxPrice]);
  const [draftMakkahSearch, setDraftMakkahSearch] = useState('');
  const [draftMakkahRatings, setDraftMakkahRatings] = useState([]);
  const [draftMakkahHaram, setDraftMakkahHaram] = useState(false);
  const [draftMakkahKaaba, setDraftMakkahKaaba] = useState(false);
  const [draftMakkahDist, setDraftMakkahDist] = useState([]);
  const [draftMadinahSearch, setDraftMadinahSearch] = useState('');
  const [draftMadinahRatings, setDraftMadinahRatings] = useState([]);
  const [draftMadinahHaram, setDraftMadinahHaram] = useState(false);
  const [draftMadinahDist, setDraftMadinahDist] = useState([]);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!opened) return;
    setDraftPriceType(priceType || 'pp');
    setDraftPrice([
      Number.isFinite(Number(priceRange?.[0])) ? Number(priceRange[0]) : minPrice,
      Number.isFinite(Number(priceRange?.[1])) ? Number(priceRange[1]) : maxPrice,
    ]);
    setDraftMakkahSearch(makkahHotelSearch || '');
    setDraftMakkahRatings(Array.isArray(makkahRatings) ? [...makkahRatings] : []);
    setDraftMakkahHaram(Boolean(makkahHaramView));
    setDraftMakkahKaaba(Boolean(makkahKaabaView));
    setDraftMakkahDist(Array.isArray(makkahDistances) ? [...makkahDistances] : []);
    setDraftMadinahSearch(madinahHotelSearch || '');
    setDraftMadinahRatings(Array.isArray(madinahRatings) ? [...madinahRatings] : []);
    setDraftMadinahHaram(Boolean(madinahHaramView));
    setDraftMadinahDist(Array.isArray(madinahDistances) ? [...madinahDistances] : []);
  }, [
    opened,
    priceType,
    priceRange,
    minPrice,
    maxPrice,
    makkahHotelSearch,
    makkahRatings,
    makkahHaramView,
    makkahKaabaView,
    makkahDistances,
    madinahHotelSearch,
    madinahRatings,
    madinahHaramView,
    madinahDistances,
  ]);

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

  const previewCount = useMemo(
    () =>
      countMatchingPackages({
        priceType: draftPriceType,
        priceRange: draftPrice,
        makkahHotelSearch: draftMakkahSearch,
        makkahRatings: draftMakkahRatings,
        makkahHaramView: draftMakkahHaram,
        makkahKaabaView: draftMakkahKaaba,
        makkahDistances: draftMakkahDist,
        madinahHotelSearch: draftMadinahSearch,
        madinahRatings: draftMadinahRatings,
        madinahHaramView: draftMadinahHaram,
        madinahDistances: draftMadinahDist,
      }),
    [
      countMatchingPackages,
      draftPriceType,
      draftPrice,
      draftMakkahSearch,
      draftMakkahRatings,
      draftMakkahHaram,
      draftMakkahKaaba,
      draftMakkahDist,
      draftMadinahSearch,
      draftMadinahRatings,
      draftMadinahHaram,
      draftMadinahDist,
    ]
  );

  const priceLabel = `${displayCurrency} ${Math.round(Number(draftPrice?.[0] ?? minPrice))} – ${displayCurrency} ${Math.round(Number(draftPrice?.[1] ?? maxPrice))}`;

  const clearDraftAndApply = () => {
    setDraftPriceType('pp');
    setDraftPrice([minPrice, maxPrice]);
    setDraftMakkahSearch('');
    setDraftMakkahRatings([]);
    setDraftMakkahHaram(false);
    setDraftMakkahKaaba(false);
    setDraftMakkahDist([]);
    setDraftMadinahSearch('');
    setDraftMadinahRatings([]);
    setDraftMadinahHaram(false);
    setDraftMadinahDist([]);
    resetFilters();
  };

  const handleApply = () => {
    if (draftPriceType !== priceType) {
      setPriceType(draftPriceType);
    }
    setPriceRange([
      Number(draftPrice?.[0] ?? minPrice),
      Number(draftPrice?.[1] ?? maxPrice),
    ]);
    setMakkahHotelSearch(draftMakkahSearch?.trim() || '');
    setMakkahRatings(draftMakkahRatings);
    setMakkahHaramView(draftMakkahHaram);
    setMakkahKaabaView(draftMakkahKaaba);
    setMakkahDistances(draftMakkahDist);
    setMadinahHotelSearch(draftMadinahSearch?.trim() || '');
    setMadinahRatings(draftMadinahRatings);
    setMadinahHaramView(draftMadinahHaram);
    setMadinahDistances(draftMadinahDist);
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
          <button type="button" className={`${styles.headerBtn} ${styles.headerBtnReset}`} onClick={clearDraftAndApply}>
            Reset
          </button>
        </div>

        <div className={styles.body}>
          <section className={styles.card}>
            <h4 className={styles.cardTitle}>Price</h4>
            <div className={styles.chipRowEqual}>
              <Chip
                label="Total Price"
                active={draftPriceType === 'total'}
                onClick={() => setDraftPriceType('total')}
              />
              <Chip
                label="Price Per Person"
                active={draftPriceType === 'pp'}
                onClick={() => setDraftPriceType('pp')}
              />
            </div>
            <p className={styles.priceValue}>{priceLabel}</p>
            <RangeSlider
              min={minPrice}
              max={maxPrice}
              color="#1a7a3c"
              value={draftPrice}
              onChange={setDraftPrice}
              minRange={1}
              step={1}
              label={null}
              disabled={minPrice === maxPrice}
            />
            <div className={styles.priceEnds}>
              <span>
                {displayCurrency} {Math.round(minPrice)}
              </span>
              <span>
                {displayCurrency} {Math.round(maxPrice)}
              </span>
            </div>
          </section>

          <section className={styles.card}>
            <h4 className={styles.cardTitle}>Makkah Hotels</h4>
            <Autocomplete
              className={styles.searchInput}
              value={draftMakkahSearch}
              onChange={setDraftMakkahSearch}
              placeholder="Hotel name"
              data={makkahHotelNames.filter(Boolean)}
              limit={10}
              withScrollArea={false}
              maxDropdownHeight={180}
              styles={{
                input: {
                  fontSize: '16px',
                  minHeight: 44,
                  WebkitTextSizeAdjust: '100%',
                },
              }}
              comboboxProps={{ withinPortal: true, zIndex: 10060, transitionProps: { duration: 0 } }}
            />
            <p className={styles.sectionHint} style={{ marginTop: '0.85rem' }}>
              Property Rating
            </p>
            <div className={styles.chipRow}>
              {RATING_OPTIONS.map((option) => (
                <Chip
                  key={`mk-r-${option.value}`}
                  label={option.label}
                  active={draftMakkahRatings.includes(option.value)}
                  onClick={() => setDraftMakkahRatings((prev) => toggleValue(prev, option.value))}
                />
              ))}
            </div>
            <p className={styles.sectionHint} style={{ marginTop: '0.85rem' }}>
              Distance from Masjid al-Haram
            </p>
            <div className={styles.chipRow}>
              {DISTANCE_OPTIONS.map((option) => (
                <Chip
                  key={`mk-d-${option.value}`}
                  label={option.label}
                  active={draftMakkahDist.includes(option.value)}
                  onClick={() => setDraftMakkahDist((prev) => toggleValue(prev, option.value))}
                />
              ))}
            </div>
            <p className={styles.sectionHint} style={{ marginTop: '0.85rem' }}>
              Room view
            </p>
            <div className={styles.chipRow}>
              <Chip
                label="Haram View"
                active={draftMakkahHaram}
                onClick={() => setDraftMakkahHaram((prev) => !prev)}
              />
              <Chip
                label="Kaaba View"
                active={draftMakkahKaaba}
                onClick={() => setDraftMakkahKaaba((prev) => !prev)}
              />
            </div>
          </section>

          <section className={styles.card}>
            <h4 className={styles.cardTitle}>Madinah Hotels</h4>
            <Autocomplete
              className={styles.searchInput}
              value={draftMadinahSearch}
              onChange={setDraftMadinahSearch}
              placeholder="Hotel name"
              data={madinahHotelNames.filter(Boolean)}
              limit={10}
              withScrollArea={false}
              maxDropdownHeight={180}
              styles={{
                input: {
                  fontSize: '16px',
                  minHeight: 44,
                  WebkitTextSizeAdjust: '100%',
                },
              }}
              comboboxProps={{ withinPortal: true, zIndex: 10060, transitionProps: { duration: 0 } }}
            />
            <p className={styles.sectionHint} style={{ marginTop: '0.85rem' }}>
              Property Rating
            </p>
            <div className={styles.chipRow}>
              {RATING_OPTIONS.map((option) => (
                <Chip
                  key={`md-r-${option.value}`}
                  label={option.label}
                  active={draftMadinahRatings.includes(option.value)}
                  onClick={() => setDraftMadinahRatings((prev) => toggleValue(prev, option.value))}
                />
              ))}
            </div>
            <p className={styles.sectionHint} style={{ marginTop: '0.85rem' }}>
              Distance from Masjid al-Nabawi
            </p>
            <div className={styles.chipRow}>
              {DISTANCE_OPTIONS.map((option) => (
                <Chip
                  key={`md-d-${option.value}`}
                  label={option.label}
                  active={draftMadinahDist.includes(option.value)}
                  onClick={() => setDraftMadinahDist((prev) => toggleValue(prev, option.value))}
                />
              ))}
            </div>
            <p className={styles.sectionHint} style={{ marginTop: '0.85rem' }}>
              Room view
            </p>
            <div className={styles.chipRow}>
              <Chip
                label="Haram View"
                active={draftMadinahHaram}
                onClick={() => setDraftMadinahHaram((prev) => !prev)}
              />
            </div>
          </section>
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
