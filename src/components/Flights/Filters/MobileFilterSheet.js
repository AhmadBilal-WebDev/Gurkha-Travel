'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { RangeSlider, Tooltip } from '@mantine/core';
import { FaCheck } from 'react-icons/fa';
import { IoArrowBack, IoInformationCircleOutline } from 'react-icons/io5';
import { MdFilterListAlt, MdOutlineSwapVert } from 'react-icons/md';
import { LiaAngleDownSolid } from 'react-icons/lia';
import { useFlightList } from '../FlightListingContext';
import { getFlightPolicySummary, getIncludedBaggageSummary } from '../Checkout/flightHelpers';
import { TimeSlotGrid } from './DepartureTimes';
import FilterOptionRow from './FilterOptionRow';
import styles from './MobileFilterSheet.module.css';
import './FlightFilters.css';

const POLICY_FILTER_INFO =
  'For reference only, relevant details may be subject to change. Please refer to the checkout page for the most accurate information.';

const STOP_OPTIONS = [
  { value: 0, label: 'Direct' },
  { value: 1, label: '1 stop' },
  { value: 2, label: '2+ stops' },
];

const BAGGAGE_OPTIONS = [
  { key: 'cabin', label: 'Cabin bag included' },
  { key: 'checked', label: 'Checked bag included' },
];

const REFUND_OPTIONS = [
  { value: 'refundable', label: 'Refundable' },
  { value: 'free', label: 'Free cancellation' },
];

const CHANGE_OPTIONS = [
  { value: 'changeable', label: 'Changes allowed' },
  { value: 'free', label: 'Free date change' },
  { value: 'not_allowed', label: 'Changes not allowed' },
];

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Best' },
  { value: 'price-asc', label: 'Cheapest' },
  { value: 'duration-asc', label: 'Fastest' },
];

function toggleValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function formatMinutes(mins) {
  const total = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function MobileFilterTrigger({
  onOpenFilters,
  onOpenSort,
  activeCount = 0,
  sortActive = false,
  stuck = false,
  showSort = true,
}) {
  return (
    <div
      className={`filter-scroll d-lg-none mb-3${stuck ? ' filter-scroll--stuck' : ''} ${styles.triggerBar}${showSort ? '' : ` ${styles.triggerBarCentered}`}`}
    >
      <button
        type="button"
        className={`${styles.triggerBtn}${activeCount > 0 ? ` ${styles.triggerBtnActive}` : ''}${showSort ? '' : ` ${styles.triggerBtnSolo}`}`}
        onClick={onOpenFilters}
      >
        <MdFilterListAlt size={16} aria-hidden />
        Filters
        {activeCount > 0 ? <span className={styles.triggerBadge}>{activeCount}</span> : null}
      </button>
      {showSort ? (
        <button
          type="button"
          className={`${styles.sortTriggerBtn}${sortActive ? ` ${styles.sortTriggerBtnActive}` : ''}`}
          onClick={onOpenSort}
        >
          <MdOutlineSwapVert size={16} aria-hidden />
          Sort
          <LiaAngleDownSolid size={12} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

export function MobileSortSheet({ opened, onClose, options = SORT_OPTIONS }) {
  const { sort, setSort, setCurrentPage } = useFlightList();
  const [portalReady, setPortalReady] = useState(false);
  const sortOptions = Array.isArray(options) && options.length > 0 ? options : SORT_OPTIONS;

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
      <div className={styles.sortSheet} role="dialog" aria-modal="true" aria-label="Sort flights">
        <div className={styles.sortHandle} aria-hidden="true" />
        <h3 className={styles.sortTitle}>Sort By</h3>
        <div className={styles.sortList}>
          {sortOptions.map((option) => {
            const active = sort === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={`${styles.sortOption}${active ? ` ${styles.sortOptionActive}` : ''}`}
                onClick={() => {
                  setSort(option.value);
                  setCurrentPage?.(1);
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
    selectedStops,
    setSelectedStops,
    selectedAirlines,
    setSelectedAirlines,
    selectedCabinClass,
    setSelectedCabinClass,
    selectedBaggageCabin,
    setSelectedBaggageCabin,
    selectedBaggageChecked,
    setSelectedBaggageChecked,
    selectedRefundPolicy,
    setSelectedRefundPolicy,
    selectedChangePolicy,
    setSelectedChangePolicy,
    selectedDepartureSlots,
    setSelectedDepartureSlots,
    selectedArrivalSlots,
    setSelectedArrivalSlots,
    durationRange,
    setDurationRange,
    layoverRange,
    setLayoverRange,
    minDuration,
    maxDuration,
    minLayover,
    maxLayover,
    airlinesWithCounts = [],
    stopsWithCounts = {},
    allFlights = [],
    flightTimeRoute,
    flightTimeSlotData,
    setCurrentPage,
    countMatchingFlights,
  } = useFlightList();

  const [portalReady, setPortalReady] = useState(false);
  const [draftStops, setDraftStops] = useState([]);
  const [draftAirlines, setDraftAirlines] = useState([]);
  const [draftCabin, setDraftCabin] = useState([]);
  const [draftBagCabin, setDraftBagCabin] = useState(false);
  const [draftBagChecked, setDraftBagChecked] = useState(false);
  const [draftRefund, setDraftRefund] = useState([]);
  const [draftChange, setDraftChange] = useState([]);
  const [draftDepSlots, setDraftDepSlots] = useState([]);
  const [draftArrSlots, setDraftArrSlots] = useState([]);
  const [draftDuration, setDraftDuration] = useState([minDuration, maxDuration]);
  const [draftLayover, setDraftLayover] = useState([minLayover, maxLayover]);

  const previewCount = useMemo(
    () =>
      countMatchingFlights({
        selectedStops: draftStops,
        selectedAirlines: draftAirlines,
        selectedCabinClass: draftCabin,
        selectedBaggageCabin: draftBagCabin,
        selectedBaggageChecked: draftBagChecked,
        selectedRefundPolicy: draftRefund,
        selectedChangePolicy: draftChange,
        selectedDepartureSlots: draftDepSlots,
        selectedArrivalSlots: draftArrSlots,
        durationRange: draftDuration,
        layoverRange: draftLayover,
      }),
    [
      countMatchingFlights,
      draftStops,
      draftAirlines,
      draftCabin,
      draftBagCabin,
      draftBagChecked,
      draftRefund,
      draftChange,
      draftDepSlots,
      draftArrSlots,
      draftDuration,
      draftLayover,
    ]
  );

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!opened) return;
    setDraftStops(Array.isArray(selectedStops) ? [...selectedStops] : []);
    setDraftAirlines(Array.isArray(selectedAirlines) ? [...selectedAirlines] : []);
    setDraftCabin(Array.isArray(selectedCabinClass) ? [...selectedCabinClass] : []);
    setDraftBagCabin(Boolean(selectedBaggageCabin));
    setDraftBagChecked(Boolean(selectedBaggageChecked));
    setDraftRefund(Array.isArray(selectedRefundPolicy) ? [...selectedRefundPolicy] : []);
    setDraftChange(Array.isArray(selectedChangePolicy) ? [...selectedChangePolicy] : []);
    setDraftDepSlots(Array.isArray(selectedDepartureSlots) ? [...selectedDepartureSlots] : []);
    setDraftArrSlots(Array.isArray(selectedArrivalSlots) ? [...selectedArrivalSlots] : []);
    setDraftDuration([
      Number.isFinite(Number(durationRange?.[0])) ? Number(durationRange[0]) : minDuration,
      Number.isFinite(Number(durationRange?.[1])) ? Number(durationRange[1]) : maxDuration,
    ]);
    setDraftLayover([
      Number.isFinite(Number(layoverRange?.[0])) ? Number(layoverRange[0]) : minLayover,
      Number.isFinite(Number(layoverRange?.[1])) ? Number(layoverRange[1]) : maxLayover,
    ]);
  }, [
    opened,
    selectedStops,
    selectedAirlines,
    selectedCabinClass,
    selectedBaggageCabin,
    selectedBaggageChecked,
    selectedRefundPolicy,
    selectedChangePolicy,
    selectedDepartureSlots,
    selectedArrivalSlots,
    durationRange,
    layoverRange,
    minDuration,
    maxDuration,
    minLayover,
    maxLayover,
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

  const departureCity = flightTimeRoute?.departureCity || flightTimeRoute?.departureCode || 'Departure';
  const arrivalCity = flightTimeRoute?.arrivalCity || flightTimeRoute?.arrivalCode || 'Arrival';
  const slotCurrency = flightTimeSlotData?.currency || 'GBP';
  const baggageCounts = useMemo(() => {
    let cabin = 0;
    let checked = 0;
    allFlights.forEach((flight) => {
      const baggage = getIncludedBaggageSummary(flight);
      if (baggage.hasCabin) cabin += 1;
      if (baggage.hasChecked) checked += 1;
    });
    return { cabin, checked };
  }, [allFlights]);
  const policyCounts = useMemo(() => {
    const next = {
      refundable: 0,
      freeRefund: 0,
      changeable: 0,
      freeChange: 0,
      notAllowed: 0,
    };
    allFlights.forEach((flight) => {
      const policy = getFlightPolicySummary(flight);
      if (policy.refundAllowed) next.refundable += 1;
      if (policy.refundFree) next.freeRefund += 1;
      if (policy.changeAllowed) next.changeable += 1;
      if (policy.changeFree) next.freeChange += 1;
      if (!policy.changeAllowed) next.notAllowed += 1;
    });
    return next;
  }, [allFlights]);
  const refundCountMap = {
    refundable: policyCounts.refundable,
    free: policyCounts.freeRefund,
  };
  const changeCountMap = {
    changeable: policyCounts.changeable,
    free: policyCounts.freeChange,
    not_allowed: policyCounts.notAllowed,
  };

  const clearDraftAndApply = () => {
    setDraftStops([]);
    setDraftAirlines([]);
    setDraftCabin([]);
    setDraftBagCabin(false);
    setDraftBagChecked(false);
    setDraftRefund([]);
    setDraftChange([]);
    setDraftDepSlots([]);
    setDraftArrSlots([]);
    setDraftDuration([minDuration, maxDuration]);
    setDraftLayover([minLayover, maxLayover]);
    setSelectedStops([]);
    setSelectedAirlines([]);
    setSelectedCabinClass([]);
    setSelectedBaggageCabin(false);
    setSelectedBaggageChecked(false);
    setSelectedRefundPolicy([]);
    setSelectedChangePolicy([]);
    setSelectedDepartureSlots([]);
    setSelectedArrivalSlots([]);
    setDurationRange([minDuration, maxDuration]);
    setLayoverRange([minLayover, maxLayover]);
    setCurrentPage?.(1);
  };

  const handleApply = () => {
    setSelectedStops(draftStops);
    setSelectedAirlines(draftAirlines);
    setSelectedCabinClass(draftCabin);
    setSelectedBaggageCabin(draftBagCabin);
    setSelectedBaggageChecked(draftBagChecked);
    setSelectedRefundPolicy(draftRefund);
    setSelectedChangePolicy(draftChange);
    setSelectedDepartureSlots(draftDepSlots);
    setSelectedArrivalSlots(draftArrSlots);
    setDurationRange([
      Number(draftDuration?.[0] ?? minDuration),
      Number(draftDuration?.[1] ?? maxDuration),
    ]);
    setLayoverRange([
      Number(draftLayover?.[0] ?? minLayover),
      Number(draftLayover?.[1] ?? maxLayover),
    ]);
    setCurrentPage?.(1);
    onClose?.();
  };

  const toggleAirline = (airline) => {
    const codes = (airline.codes?.length ? airline.codes : [airline.code])
      .map((c) => String(c || '').trim().toUpperCase())
      .filter(Boolean);
    const selected = codes.some((code) => draftAirlines.includes(code));
    setDraftAirlines((prev) => {
      if (selected) return prev.filter((a) => !codes.includes(String(a || '').trim().toUpperCase()));
      return [...new Set([...prev, ...codes])];
    });
  };

  const isAirlineActive = (airline) => {
    const codes = (airline.codes?.length ? airline.codes : [airline.code])
      .map((c) => String(c || '').trim().toUpperCase())
      .filter(Boolean);
    return codes.some((code) => draftAirlines.includes(code));
  };

  if (!opened || !portalReady) return null;

  const durationSpan = Math.max(maxDuration - minDuration, 1);
  const layoverSpan = Math.max(maxLayover - minLayover, 1);

  return createPortal(
    <>
      <div className={styles.mask} onClick={onClose} aria-hidden="true" />
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Filter Flights">
        <div className={styles.header}>
          <button type="button" className={styles.headerBtn} onClick={onClose} aria-label="Close filters">
            <IoArrowBack size={18} />
          </button>
          <h3 className={styles.headerTitle}>Filter Flights</h3>
          <button type="button" className={`${styles.headerBtn} ${styles.headerBtnReset}`} onClick={clearDraftAndApply}>
            Reset
          </button>
        </div>

        <div className={styles.body}>
          <section className={`${styles.card} flight-filter`}>
            <h4 className="flight-filter-section__label">Stops</h4>
            <div className="flight-filter-checkbox-group">
              {STOP_OPTIONS.map((option) => (
                <FilterOptionRow
                  key={option.value}
                  label={option.label}
                  count={stopsWithCounts[option.value] || 0}
                  checked={draftStops.includes(option.value)}
                  onChange={() => setDraftStops((prev) => toggleValue(prev, option.value))}
                />
              ))}
            </div>
          </section>

          <section className={`${styles.card} flight-filter`}>
            <h4 className="flight-filter-section__label">Airlines</h4>
            <div className="flight-filter-checkbox-group">
              {airlinesWithCounts.map((airline) => (
                <FilterOptionRow
                  key={airline.code || airline.name}
                  label={airline.name || airline.code}
                  count={airline.count}
                  checked={isAirlineActive(airline)}
                  onChange={() => toggleAirline(airline)}
                />
              ))}
            </div>
          </section>

          <section className={`${styles.card} flight-filter`}>
            <h4 className="flight-filter-section__label">Baggage</h4>
            <div className="flight-filter-checkbox-group">
              {BAGGAGE_OPTIONS.map((option) => {
                const active = option.key === 'cabin' ? draftBagCabin : draftBagChecked;
                return (
                  <FilterOptionRow
                    key={option.key}
                    label={option.label}
                    count={option.key === 'cabin' ? baggageCounts.cabin : baggageCounts.checked}
                    checked={active}
                    onChange={() =>
                      option.key === 'cabin'
                        ? setDraftBagCabin((prev) => !prev)
                        : setDraftBagChecked((prev) => !prev)
                    }
                  />
                );
              })}
            </div>
          </section>

          <section className={`${styles.card} flight-filter`}>
            <h4 className="flight-filter-section__label d-flex align-items-center gap-1">
              Cancellation &amp; changes
              <Tooltip
                label={POLICY_FILTER_INFO}
                withArrow
                multiline
                w={260}
                position="top"
                events={{ hover: true, focus: true, touch: true }}
              >
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Cancellation and changes filter information"
                  className="d-inline-flex align-items-center text-muted"
                  style={{ cursor: 'pointer', lineHeight: 1 }}
                >
                  <IoInformationCircleOutline size={16} />
                </span>
              </Tooltip>
            </h4>
            <p className="flight-filter-section__hint">Refund before departure</p>
            <div className="flight-filter-checkbox-group">
              {REFUND_OPTIONS.map((option) => (
                <FilterOptionRow
                  key={option.value}
                  label={option.label}
                  count={refundCountMap[option.value] || 0}
                  checked={draftRefund.includes(option.value)}
                  onChange={() => setDraftRefund((prev) => toggleValue(prev, option.value))}
                />
              ))}
            </div>
            <p className="flight-filter-section__hint mt-3">Date change before departure</p>
            <div className="flight-filter-checkbox-group">
              {CHANGE_OPTIONS.map((option) => (
                <FilterOptionRow
                  key={option.value}
                  label={option.label}
                  count={changeCountMap[option.value] || 0}
                  checked={draftChange.includes(option.value)}
                  onChange={() => setDraftChange((prev) => toggleValue(prev, option.value))}
                />
              ))}
            </div>
          </section>

          <section className={`${styles.card} flight-filter`}>
            <h4 className="flight-filter-section__label">Depart from {departureCity}</h4>
            <TimeSlotGrid
              slots={flightTimeSlotData?.departure || {}}
              selectedSlots={draftDepSlots}
              onToggle={(slotId) => setDraftDepSlots((prev) => toggleValue(prev, slotId))}
              currency={slotCurrency}
            />
          </section>

          <section className={`${styles.card} flight-filter`}>
            <h4 className="flight-filter-section__label">Arrive in {arrivalCity}</h4>
            <TimeSlotGrid
              slots={flightTimeSlotData?.arrival || {}}
              selectedSlots={draftArrSlots}
              onToggle={(slotId) => setDraftArrSlots((prev) => toggleValue(prev, slotId))}
              currency={slotCurrency}
            />
          </section>

          <section className={`${styles.card} flight-filter`}>
            <h4 className="flight-filter-section__label">Journey Duration</h4>
            <RangeSlider
              className="flight-filter-slider"
              min={minDuration}
              max={maxDuration}
              color="#1a7a3c"
              value={draftDuration}
              onChange={setDraftDuration}
              minRange={Math.min(15, durationSpan)}
              step={1}
              label={null}
              disabled={minDuration === maxDuration}
            />
            <div className="flight-filter-range-ends">
              <span>{formatMinutes(draftDuration?.[0] ?? minDuration)}</span>
              <span>{formatMinutes(draftDuration?.[1] ?? maxDuration)}</span>
            </div>
          </section>

          <section className={`${styles.card} flight-filter`}>
            <h4 className="flight-filter-section__label">Layover Time</h4>
            <RangeSlider
              className="flight-filter-slider"
              min={minLayover}
              max={maxLayover}
              color="#1a7a3c"
              value={draftLayover}
              onChange={setDraftLayover}
              minRange={Math.min(15, layoverSpan)}
              step={1}
              label={null}
              disabled={minLayover === maxLayover}
            />
            <div className="flight-filter-range-ends">
              <span>{formatMinutes(draftLayover?.[0] ?? minLayover)}</span>
              <span>{formatMinutes(draftLayover?.[1] ?? maxLayover)}</span>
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

export function getActiveFlightFilterCount({
  selectedStops,
  selectedAirlines,
  selectedCabinClass,
  selectedBaggageCabin,
  selectedBaggageChecked,
  selectedRefundPolicy,
  selectedChangePolicy,
  selectedDepartureSlots,
  selectedArrivalSlots,
  durationRange,
  layoverRange,
  minDuration,
  maxDuration,
  minLayover,
  maxLayover,
}) {
  let count = 0;
  if (Array.isArray(selectedStops) && selectedStops.length > 0) count += 1;
  if (Array.isArray(selectedAirlines) && selectedAirlines.length > 0) count += 1;
  if (selectedBaggageCabin || selectedBaggageChecked) count += 1;
  if (
    (Array.isArray(selectedRefundPolicy) && selectedRefundPolicy.length > 0) ||
    (Array.isArray(selectedChangePolicy) && selectedChangePolicy.length > 0)
  ) {
    count += 1;
  }
  if (
    (Array.isArray(selectedDepartureSlots) && selectedDepartureSlots.length > 0) ||
    (Array.isArray(selectedArrivalSlots) && selectedArrivalSlots.length > 0)
  ) {
    count += 1;
  }
  if (
    Number(durationRange?.[0]) !== Number(minDuration) ||
    Number(durationRange?.[1]) !== Number(maxDuration)
  ) {
    count += 1;
  }
  if (
    Number(layoverRange?.[0]) !== Number(minLayover) ||
    Number(layoverRange?.[1]) !== Number(maxLayover)
  ) {
    count += 1;
  }
  return count;
}
