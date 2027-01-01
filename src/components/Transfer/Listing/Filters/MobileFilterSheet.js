'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Autocomplete, RangeSlider } from '@mantine/core';
import { FaCheck } from 'react-icons/fa';
import { IoArrowBack } from 'react-icons/io5';
import { MdFilterListAlt, MdOutlineSwapVert } from 'react-icons/md';
import { LiaAngleDownSolid } from 'react-icons/lia';
import { FiSearch } from 'react-icons/fi';
import { useCurrency } from '@/util/currency';
import { useTransferList } from '../TransferListingContext';
import FilterOptionRow from './FilterOptionRow';
import styles from './MobileFilterSheet.module.css';
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';

const PASSENGER_OPTIONS = [
  { value: '1-4', label: '1-4 passengers' },
  { value: '5-7', label: '5-7 passengers' },
  { value: '8-12', label: '8-12 passengers' },
  { value: '12+', label: '12+ passengers' },
];

const LUGGAGE_OPTIONS = [
  { value: '1-2', label: '1-2 bags' },
  { value: '3-4', label: '3-4 bags' },
  { value: '5-6', label: '5-6 bags' },
  { value: '6+', label: '6+ bags' },
];

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price-asc', label: 'Lowest price' },
  { value: 'price-desc', label: 'Highest price' },
];

const CURRENCY_SYMBOLS = {
  GBP: "GBP",
  EUR: "EUR",
  USD: "USD",
  SAR: "SAR",
};

const formatPrice = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value ?? '';
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
};

const formatMoney = (currency, value) => {
  const code = String(currency || '').trim().toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] || currency || '';
  const gap = symbol.length > 1 ? ' ' : '';
  return `${symbol}${gap}${formatPrice(value)}`;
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
        <MdFilterListAlt size={16} aria-hidden />
        Filters
        {activeCount > 0 ? <span className={styles.triggerBadge}>{activeCount}</span> : null}
      </button>
    </div>
  );
}

export function MobileSortSheet({ opened, onClose }) {
  const { sort, setSort } = useTransferList();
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
      <div className={styles.sortSheet} role="dialog" aria-modal="true" aria-label="Sort transfers">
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
    vehicleCategory,
    setVehicleCategory,
    transmissionType,
    setTransmissionType,
    passengerCapacity,
    setPassengerCapacity,
    luggageCapacity,
    setLuggageCapacity,
    vehicleNames = [],
    availableCategories = [],
    availableTransmissions = [],
    minPrice,
    maxPrice,
    priceRange,
    setPriceRange,
    countMatchingTransfers,
    getTransferFilterCounts,
  } = useTransferList();
  const { currency } = useCurrency();

  const [portalReady, setPortalReady] = useState(false);
  const [draftSearch, setDraftSearch] = useState('');
  const [draftCategory, setDraftCategory] = useState([]);
  const [draftTransmission, setDraftTransmission] = useState([]);
  const [draftPassenger, setDraftPassenger] = useState([]);
  const [draftLuggage, setDraftLuggage] = useState([]);
  const [draftPrice, setDraftPrice] = useState([minPrice, maxPrice]);

  const min = Number(minPrice) || 0;
  const max = Number(maxPrice) || 0;
  const sliderMax = max > min ? max : min + 1;

  const draftFilters = useMemo(
    () => ({
      search: draftSearch?.trim() ? draftSearch.trim() : null,
      vehicleCategory: draftCategory,
      transmissionType: draftTransmission,
      passengerCapacity: draftPassenger,
      luggageCapacity: draftLuggage,
      priceRange: draftPrice,
    }),
    [draftSearch, draftCategory, draftTransmission, draftPassenger, draftLuggage, draftPrice]
  );

  const previewCount = useMemo(
    () => countMatchingTransfers(draftFilters),
    [countMatchingTransfers, draftFilters]
  );

  const draftCounts = useMemo(
    () => getTransferFilterCounts?.(draftFilters) || {},
    [getTransferFilterCounts, draftFilters]
  );

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!opened) return;
    setDraftSearch(search || '');
    setDraftCategory(Array.isArray(vehicleCategory) ? [...vehicleCategory] : []);
    setDraftTransmission(Array.isArray(transmissionType) ? [...transmissionType] : []);
    setDraftPassenger(Array.isArray(passengerCapacity) ? [...passengerCapacity] : []);
    setDraftLuggage(Array.isArray(luggageCapacity) ? [...luggageCapacity] : []);
    setDraftPrice([
      Number.isFinite(Number(priceRange?.[0])) ? Number(priceRange[0]) : min,
      Number.isFinite(Number(priceRange?.[1])) ? Number(priceRange[1]) : max,
    ]);
  }, [
    opened,
    search,
    vehicleCategory,
    transmissionType,
    passengerCapacity,
    luggageCapacity,
    priceRange,
    min,
    max,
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

  const clearDraftAndApply = () => {
    setDraftSearch('');
    setDraftCategory([]);
    setDraftTransmission([]);
    setDraftPassenger([]);
    setDraftLuggage([]);
    setDraftPrice([min, max]);
    setSearch(null);
    setVehicleCategory([]);
    setTransmissionType([]);
    setPassengerCapacity([]);
    setLuggageCapacity([]);
    setPriceRange([min, max]);
  };

  const handleApply = () => {
    setSearch(draftSearch?.trim() ? draftSearch.trim() : null);
    setVehicleCategory(draftCategory);
    setTransmissionType(draftTransmission);
    setPassengerCapacity(draftPassenger);
    setLuggageCapacity(draftLuggage);
    setPriceRange([
      Number(draftPrice?.[0] ?? min),
      Number(draftPrice?.[1] ?? max),
    ]);
    onClose?.();
  };

  if (!opened || !portalReady) return null;

  const priceLow = Number(draftPrice?.[0] ?? min);
  const priceHigh = Number(draftPrice?.[1] ?? max);

  return createPortal(
    <>
      <div className={styles.mask} onClick={onClose} aria-hidden="true" />
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Filter Transfers">
        <div className={styles.header}>
          <button type="button" className={styles.headerBtn} onClick={onClose} aria-label="Close filters">
            <IoArrowBack size={18} />
          </button>
          <h3 className={styles.headerTitle}>Filter Transfers</h3>
          <button type="button" className={`${styles.headerBtn} ${styles.headerBtnReset}`} onClick={clearDraftAndApply}>
            Reset
          </button>
        </div>

        <div className={styles.body}>
          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Search by vehicle</h4>
            <Autocomplete
              className={styles.searchInput}
              value={draftSearch}
              onChange={setDraftSearch}
              placeholder="Vehicle name"
              data={vehicleNames.filter(Boolean)}
              limit={10}
              withScrollArea={false}
              maxDropdownHeight={180}
              leftSection={<FiSearch size={16} aria-hidden="true" />}
              leftSectionPointerEvents="none"
              styles={{
                input: {
                  fontSize: 16,
                  minHeight: 44,
                },
              }}
              comboboxProps={{
                withinPortal: true,
                zIndex: 10060,
                transitionProps: { duration: 0 },
              }}
            />
          </section>

          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Price per vehicle</h4>
            <RangeSlider
              className="hotel-filter-slider"
              min={min}
              max={sliderMax}
              color="#1a7a3c"
              value={[
                Number.isFinite(priceLow) ? priceLow : min,
                Number.isFinite(priceHigh) ? priceHigh : max,
              ]}
              onChange={setDraftPrice}
              minRange={0}
              step={0.01}
              label={null}
              disabled={max <= min}
            />
            <div className="hotel-filter-price-ends">
              <span>{formatMoney(currency, priceLow)}</span>
              <span>
                <span>{formatMoney(currency, priceHigh)}</span>
              </span>
            </div>
          </section>

          {availableCategories.length > 0 ? (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">Vehicle type</h4>
              <div className="hotel-filter-checkbox-group">
                {availableCategories.filter(Boolean).map((category) => (
                  <FilterOptionRow
                    key={category}
                    checked={draftCategory.includes(category)}
                    onChange={() => setDraftCategory((prev) => toggleValue(prev, category))}
                    label={category?.charAt(0).toUpperCase() + category?.slice(1)}
                    count={draftCounts?.vehicleCategory?.[category] ?? 0}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {availableTransmissions.length > 0 ? (
            <section className={`${styles.card} hotel-filter`}>
              <h4 className="hotel-filter-section__label">Transmission</h4>
              <div className="hotel-filter-checkbox-group">
                {availableTransmissions.map((type) => (
                  <FilterOptionRow
                    key={type}
                    checked={draftTransmission.includes(type)}
                    onChange={() => setDraftTransmission((prev) => toggleValue(prev, type))}
                    label={type}
                    count={draftCounts?.transmissionType?.[type] ?? 0}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Passengers</h4>
            <div className="hotel-filter-checkbox-group">
              {PASSENGER_OPTIONS.map((option) => (
                <FilterOptionRow
                  key={option.value}
                  checked={draftPassenger.includes(option.value)}
                  onChange={() => setDraftPassenger((prev) => toggleValue(prev, option.value))}
                  label={option.label}
                  count={draftCounts?.passengerCapacity?.[option.value] ?? 0}
                />
              ))}
            </div>
          </section>

          <section className={`${styles.card} hotel-filter`}>
            <h4 className="hotel-filter-section__label">Luggage</h4>
            <div className="hotel-filter-checkbox-group">
              {LUGGAGE_OPTIONS.map((option) => (
                <FilterOptionRow
                  key={option.value}
                  checked={draftLuggage.includes(option.value)}
                  onChange={() => setDraftLuggage((prev) => toggleValue(prev, option.value))}
                  label={option.label}
                  count={draftCounts?.luggageCapacity?.[option.value] ?? 0}
                />
              ))}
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

export function getActiveTransferFilterCount({
  search,
  vehicleCategory,
  transmissionType,
  passengerCapacity,
  luggageCapacity,
  priceRange,
  minPrice,
  maxPrice,
}) {
  let count = 0;
  if (search?.trim()) count += 1;
  if (Array.isArray(vehicleCategory) && vehicleCategory.length > 0) count += 1;
  if (Array.isArray(transmissionType) && transmissionType.length > 0) count += 1;
  if (Array.isArray(passengerCapacity) && passengerCapacity.length > 0) count += 1;
  if (Array.isArray(luggageCapacity) && luggageCapacity.length > 0) count += 1;
  if (
    Number(priceRange?.[0]) !== Number(minPrice) ||
    Number(priceRange?.[1]) !== Number(maxPrice)
  ) {
    count += 1;
  }
  return count;
}
