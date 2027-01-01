import React, { useEffect, useState } from "react";
import FlightDetail from "./FlightDetail";
import FareOptionsModal from "./FareOptionsModal";
import { useFlightList } from "./FlightListingContext";
import moment from "moment";
import airline from "@/util/airlines.json";
import { AirportList } from "@/util/AirportList";
import { RiArrowRightLine } from "react-icons/ri";
import { useFlightStore } from "../Store/FlightStore";
import { useRouter } from "next/navigation";
import PriceDisplay from '@/components/Currency/PriceDisplay';
import Image from "next/image";
import { FaPlane } from "react-icons/fa";
import { IoChevronDown, IoChevronUp, IoClose, IoCheckmark, IoLocationOutline } from "react-icons/io5";
import { MdOutlineAccessTime, MdOutlineCalendarToday, MdOutlineLuggage, MdSwapHoriz, MdWaterDrop } from "react-icons/md";
import { LuPlane } from "react-icons/lu";
import { Modal } from "@mantine/core";
import { usePackageMode } from "../Store/PackageModeHelper";
import { useHolidayPackageStore } from "../Store/HolidayPackageStore";
import { notifications } from "@mantine/notifications";
import { useCurrency } from "@/util/currency";
import {
  getFlightPriceSummary,
  getIncludedBaggageSummary,
  getPassengerPricingRows,
  getTravelerPricingGroups,
  groupSegments,
  hasPerTravelerPricing,
} from "./Checkout/flightHelpers";
import styles from "./FlightCard.module.css";

function buildRevalidatePayload(flight) {
  const criteria = flight?.search_criteria || {};
  return {
    provider: flight?.provider || "",
    id: flight?.id || "",
    tag: flight?.tag == null ? "" : flight.tag,
    adult: Number(flight?.adults ?? criteria.adult ?? 1) || 1,
    child: Number(flight?.children ?? criteria.child ?? 0) || 0,
    infants: Number(flight?.infants ?? criteria.infant ?? 0) || 0,
    segments: flight?.segments || [],
  };
}

async function revalidateFlight(flight) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flights/revalidate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildRevalidatePayload(flight)),
  });
  const response = await res.json();
  if (!response?.success) {
    throw new Error(response?.error?.message || response?.message || "Flight validation failed. Please try another flight.");
  }

  // Prefer revalidated offer; keep original search legs/trip type for multi-city & return grouping
  const revalidated = response?.data?.flight || response?.data || flight;
  const originalCriteria = flight?.search_criteria || {};
  const nextCriteria = revalidated?.search_criteria || {};

  return {
    ...flight,
    ...revalidated,
    trip_type: revalidated?.trip_type || flight?.trip_type,
    search_criteria: {
      ...originalCriteria,
      ...nextCriteria,
      AirTripType:
        nextCriteria.AirTripType ||
        originalCriteria.AirTripType ||
        '',
      legs:
        Array.isArray(nextCriteria.legs) && nextCriteria.legs.length > 0
          ? nextCriteria.legs
          : originalCriteria.legs || [],
      adult: nextCriteria.adult ?? originalCriteria.adult,
      child: nextCriteria.child ?? originalCriteria.child,
      infant: nextCriteria.infant ?? originalCriteria.infant,
    },
  };
}

function getLegBadgeClass(tripType, idx) {
  if (tripType === 'multicity' || tripType === 'multi_city') return styles.legBadgeOther;
  return idx === 0 ? styles.legBadgeDeparture : styles.legBadgeReturn;
}

function getFlightSelectionKey(flight, fallback = 'flight') {
  return `${flight?.id ?? fallback}-${flight?.tag ?? ''}-${fallback}`;
}

function getAirportName(code) {
  const airportCode = String(code || "").trim().toUpperCase();
  if (!airportCode) return "";
  const airport = AirportList.find((item) => item.airportCode === airportCode);
  if (!airport) return airportCode;
  const name = String(airport.airportName || "").trim();
  if (!name || /^all airports$/i.test(name)) {
    return airport.cityName || airportCode;
  }
  return name;
}

function getAirportCity(code) {
  const airportCode = String(code || "").trim().toUpperCase();
  if (!airportCode) return "";
  const airport = AirportList.find((item) => item.airportCode === airportCode);
  return airport?.cityName || airportCode;
}

function formatMinutesLabel(totalMinutes) {
  const minutes = Math.max(0, Number(totalMinutes) || 0);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  return `${mins}m`;
}

function getLegStopCount(group) {
  const segments = group?.segments || [];
  if (segments.length > 1) return segments.length - 1;
  return Number(segments[0]?.stops) || 0;
}

function getLegLayovers(segments) {
  const list = segments || [];
  if (list.length < 2) return [];

  return list.slice(0, -1).map((segment, index) => {
    const nextSegment = list[index + 1];
    const code = String(segment?.arrival?.airport_code || "").trim().toUpperCase();
    const minutes = moment(nextSegment?.departure?.datetime).diff(
      moment(segment?.arrival?.datetime),
      "minutes"
    );
    return {
      code,
      city: getAirportCity(code),
      minutes: Number.isFinite(minutes) ? Math.max(0, minutes) : 0,
    };
  });
}

function getStopText(stopCount, layovers = []) {
  if (stopCount <= 0) return "Direct";
  const codes = layovers.map((item) => item.code).filter(Boolean).join(", ");
  const label = `${stopCount} ${stopCount === 1 ? "stop" : "stops"}`;
  return codes ? `${label} · ${codes}` : label;
}

function getBagChipLabel(flight) {
  const summary = getIncludedBaggageSummary(flight);
  if (summary.hasChecked) {
    if (summary.checkedKg) return `${summary.checkedKg}kg bag included`;
    if (summary.checked) return `${summary.checked} bag included`;
    return "Checked bag included";
  }
  if (summary.hasCabin) return "Cabin bag only";
  return "";
}

function getLegAirlineGroups(segments) {
  const groups = [];
  const indexByKey = new Map();

  (segments || []).forEach((seg) => {
    const code = String(seg?.airline?.code || "").trim().toUpperCase();
    const airlineData = airline.find((item) => item.iata === code);
    const name = seg?.airline?.name || airlineData?.name || code;
    const logo = seg?.airline?.logo_url || airlineData?.logo || "";
    const num = seg?.flight_number || seg?.flightNum || "";
    const flightNo = `${code}${num}`.trim();
    const key = code || name;

    if (!indexByKey.has(key)) {
      indexByKey.set(key, groups.length);
      groups.push({ code, name, logo, flightNos: [] });
    }

    const group = groups[indexByKey.get(key)];
    if (flightNo && !group.flightNos.includes(flightNo)) {
      group.flightNos.push(flightNo);
    }
  });

  return groups;
}

function PriceInfoPopover({ flight, useOriginalCurrency = false }) {
  const { currency: selectedCurrency, rates } = useCurrency();
  const [opened, setOpened] = useState(false);
  const [expandedTravelers, setExpandedTravelers] = useState({
    adult: true,
    child: false,
    infant: false,
  });

  const pricing = flight?.pricing;
  // Holiday selected flight: display all amounts with original_currency (display only)
  const currency =
    useOriginalCurrency && pricing?.original_currency
      ? pricing.original_currency
      : pricing?.currency;
  const summary = getFlightPriceSummary(flight);
  const travelerCount = summary.travelerCount;
  const tripLabel = summary.tripLabel;
  const totalAmount =
    useOriginalCurrency &&
    (pricing?.original_amount != null || pricing?.original_total_amount != null)
      ? Number(pricing.original_amount ?? pricing.original_total_amount) || 0
      : summary.totalAmount;
  const averageAmount = Number(
    (totalAmount / Math.max(1, travelerCount)).toFixed(2)
  );
  const taxAmount = (
    Number(pricing?.tax_amount || 0) +
    Number(pricing?.markup_details?.total_markup_amount || 0)
  ).toFixed(2);
  const showTravelerBreakdown = hasPerTravelerPricing(flight);
  const travelerGroups = showTravelerBreakdown
    ? getTravelerPricingGroups(flight, { currency })
    : [];
  const pricingRows = showTravelerBreakdown
    ? []
    : getPassengerPricingRows(flight, selectedCurrency, rates).map((row) =>
        useOriginalCurrency && pricing?.original_currency
          ? { ...row, currency: pricing.original_currency }
          : row
      );

  const toggleTraveler = (key) => {
    setExpandedTravelers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <>
      <div className={styles.priceTriggerText}>
        <p className={styles.priceTotalLabel}>Total price</p>
        <div className={styles.priceAvgRow}>
          <p className={styles.priceMain}>
            <PriceDisplay price={totalAmount} currency={currency} />
          </p>
        </div>
        <p className={styles.priceAverageLine}>
          Avg. <PriceDisplay price={averageAmount} currency={currency} /> PP
        </p>
        <button
          type="button"
          className={styles.fcFareDetailsBtn}
          onClick={() => setOpened(true)}
        >
          Fare details
        </button>
      </div>

      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        centered
        withCloseButton={false}
        padding={0}
        radius={20}
        size={380}
        classNames={{ content: styles.pbModal }}
      >
        <div className={styles.pbShell}>
          <div className={styles.pbHeader}>
            <div>
              <p className={styles.pbEyebrow}>Fare summary</p>
              <h3 className={styles.pbTitle}>Price breakdown</h3>
            </div>
            <button
              type="button"
              className={styles.pbClose}
              onClick={() => setOpened(false)}
              aria-label="Close price details"
            >
              <IoClose size={18} />
            </button>
          </div>

          <div className={styles.pbStats}>
            <div className={styles.pbStat}>
              <span>Total price</span>
              <strong>
                <PriceDisplay price={totalAmount} currency={currency} />
              </strong>
            </div>
            <div className={styles.pbStat}>
              <span>Average</span>
              <strong>
                <PriceDisplay price={averageAmount} currency={currency} /> PP
              </strong>
            </div>
          </div>
          <p className={styles.pbTripNote}>
            {tripLabel} fare for {travelerCount}{' '}
            {travelerCount === 1 ? 'passenger' : 'passengers'}
          </p>

          <div className={styles.pbBody}>
            {showTravelerBreakdown && travelerGroups.length > 0 ? (
              travelerGroups.map((group) => {
                const isOpen = expandedTravelers[group.key] !== false;
                const personCount = Math.max(1, Number(group.count) || 1);
                const personLabel = (group.singular || group.key || 'traveler').toLowerCase();
                const farePerPerson = Number((Number(group.fare || 0) / personCount).toFixed(2));
                const taxPerPerson = Number((Number(group.tax || 0) / personCount).toFixed(2));
                const totalPerPerson = Number((Number(group.total || 0) / personCount).toFixed(2));
                return (
                  <div key={group.key} className={styles.pbGroup}>
                    <button
                      type="button"
                      className={styles.pbGroupToggle}
                      onClick={() => toggleTraveler(group.key)}
                      aria-expanded={isOpen}
                    >
                      <span className={styles.pbGroupName}>{group.label}</span>
                      <span className={styles.pbGroupAmount}>
                        <PriceDisplay currency={group.currency} price={group.total} />
                        {isOpen ? <IoChevronUp size={15} /> : <IoChevronDown size={15} />}
                      </span>
                    </button>
                    {isOpen && (
                      <div className={styles.pbGroupDetails}>
                        {farePerPerson > 0 && (
                          <div className={styles.pbRow}>
                            <span>Fare per {personLabel}</span>
                            <span>
                              <PriceDisplay currency={group.currency} price={farePerPerson} />
                            </span>
                          </div>
                        )}
                        {taxPerPerson > 0 && (
                          <div className={styles.pbRow}>
                            <span>Taxes per {personLabel}</span>
                            <span>
                              <PriceDisplay currency={group.currency} price={taxPerPerson} />
                            </span>
                          </div>
                        )}
                        {totalPerPerson > 0 && (
                          <div className={`${styles.pbRow} ${styles.pbRowStrong}`}>
                            <span>Total per {personLabel}</span>
                            <span>
                              <PriceDisplay currency={group.currency} price={totalPerPerson} />
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className={styles.pbGroup}>
                {pricingRows.map((row) => (
                  <div key={row.key} className={styles.pbRow}>
                    <span>{row.label}</span>
                    <span>
                      <PriceDisplay currency={row.currency} price={row.amount} />
                    </span>
                  </div>
                ))}
                {Number(taxAmount) > 0 && (
                  <div className={styles.pbRow}>
                    <span>Total tax</span>
                    <span>
                      <PriceDisplay currency={currency} price={taxAmount} />
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={styles.pbFooter}>
            <div>
              <span className={styles.pbFooterLabel}>Amount payable</span>
              <p className={styles.pbFooterNote}>Includes VAT and taxes</p>
            </div>
            <strong className={styles.pbFooterTotal}>
              <PriceDisplay currency={currency} price={totalAmount} />
            </strong>
          </div>
        </div>
      </Modal>
    </>
  );
}

function FlightCardItem({
  flight,
  onSelect,
  includedBanner,
  isSelecting,
  disabled,
  fareOptionsCount = 0,
  onOpenFareOptions,
}) {
  const segmentGroups = groupSegments(flight);
  const tripType = flight?.trip_type || flight?.search_criteria?.AirTripType || '';
  const hasFareOptions = fareOptionsCount > 1;
  const showLegBadge = segmentGroups.length > 1;
  const bagLabel = getBagChipLabel(flight);
  const allDirect = segmentGroups.length > 0 && segmentGroups.every((group) => getLegStopCount(group) <= 0);
  const totalStops = segmentGroups.reduce((sum, group) => sum + getLegStopCount(group), 0);
  const priceStopLabel = allDirect
    ? 'Direct flight'
    : `${totalStops} ${totalStops === 1 ? 'stop' : 'stops'}`;

  const handleSelectClick = () => {
    if (hasFareOptions && onOpenFareOptions) {
      onOpenFareOptions();
      return;
    }
    onSelect?.(flight);
  };

  return (
    <div className={`${styles.fcCard}${includedBanner ? ` ${styles.fcCardSelected}` : ''}`}>
      {includedBanner && (
        <div className={styles.includedBanner}>
          <strong>✓ Selected flight</strong>
        </div>
      )}
      <div className={styles.fcGrid}>
        <div className={styles.fcLegs}>
          {segmentGroups.map((group, idx) => {
            if (!group?.segments?.length) return null;
            const firstSegment = group.segments[0];
            const lastSegment = group.segments[group.segments.length - 1];
            const totalTime = group.segments.reduce((acc, seg, segIdx) => {
              let time = acc + seg.duration;
              const nextSeg = group.segments[segIdx + 1];
              if (nextSeg) {
                time += moment(nextSeg.departure.datetime).diff(moment(seg.arrival.datetime), 'minutes');
              }
              return time;
            }, 0);
            const dayDiff = moment(lastSegment?.arrival?.datetime).startOf('day').diff(
              moment(firstSegment?.departure?.datetime).startOf('day'), 'days'
            );
            const durationLabel = `${Math.floor(totalTime / 60)}h ${totalTime % 60}m`;
            const stopCount = getLegStopCount(group);
            const layovers = getLegLayovers(group.segments);
            const stopLabel = getStopText(stopCount, layovers);
            const airlineGroups = getLegAirlineGroups(group.segments);
            const isMultiAirline = airlineGroups.length > 1;
            const cabinLabel = firstSegment.cabin_class?.name || 'Economy';
            const fromCode = firstSegment.departure.airport_code;
            const toCode = lastSegment.arrival.airport_code;
            const fromName = getAirportName(fromCode);
            const toName = getAirportName(toCode);
            const hasStops = stopCount > 0;

            return (
              <div key={idx} className={`${styles.fcLeg}${isMultiAirline ? ` ${styles.fcLegMulti}` : ''}`}>
                <div className={styles.fcAirline}>
                  <div className={`${styles.fcLogoRow}${isMultiAirline ? ` ${styles.fcLogoRowMulti}` : ''}`}>
                    {airlineGroups.map((item) => (
                      <div key={item.code || item.name} className={styles.fcLogoWrap}>
                        {item.logo ? (
                          <Image
                            src={item.logo}
                            height={isMultiAirline ? 36 : 52}
                            width={isMultiAirline ? 36 : 52}
                            quality={60}
                            alt={item.name}
                            className={styles.fcLogo}
                          />
                        ) : (
                          <span className={styles.fcLogoFallback}>{item.code}</span>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className={styles.fcAirlineCopy}>
                    {showLegBadge ? (
                      <span className={`${styles.legBadge} ${getLegBadgeClass(tripType, idx)}`}>
                        <FaPlane size={9} />
                        {group.label}
                      </span>
                    ) : null}
                    {isMultiAirline ? (
                      airlineGroups.map((item) => (
                        <div key={item.code || item.name} className={styles.fcAirlineBlock}>
                          <span className={styles.fcAirlineName}>{item.name}</span>
                          {item.flightNos.length ? (
                            <span className={styles.fcFlightNo}>{item.flightNos.join(', ')}</span>
                          ) : null}
                        </div>
                      ))
                    ) : (
                      <>
                        <span className={styles.fcAirlineName}>{airlineGroups[0]?.name}</span>
                        {airlineGroups[0]?.flightNos?.length ? (
                          <span className={styles.fcFlightNo}>{airlineGroups[0].flightNos.join(', ')}</span>
                        ) : null}
                      </>
                    )}
                    <span className={styles.fcMetaItem}>
                      <MdOutlineCalendarToday size={13} />
                      {moment(firstSegment.departure.datetime).format('ddd D MMM YYYY')}
                    </span>
                    <span className={styles.fcMetaItem}>
                      <MdWaterDrop size={13} />
                      {cabinLabel}
                    </span>
                    <span className={`${styles.fcMetaItem}${hasStops ? ` ${styles.fcMetaWarn}` : ` ${styles.fcMetaOk}`}`}>
                      {hasStops ? <MdSwapHoriz size={15} /> : <IoCheckmark size={14} />}
                      {hasStops ? stopLabel : 'Non-stop'}
                    </span>
                  </div>
                </div>

                <div className={styles.fcJourney}>
                  <div className={styles.fcTimeline}>
                    <div className={styles.fcEndpoint}>
                      <div className={styles.fcTime}>
                        {moment(firstSegment.departure.datetime).format('HH:mm')}
                      </div>
                      <div className={styles.fcCode}>{fromCode}</div>
                    </div>

                    <div className={styles.fcMid}>
                      <span className={styles.fcDuration}>{durationLabel}</span>
                      <div className={styles.fcTrack}>
                        <span className={`${styles.fcDot} ${styles.fcDotStart}`} />
                        <span className={styles.fcTrackLine} />
                        <FaPlane className={styles.fcPlane} size={12} />
                        <span className={styles.fcTrackLine} />
                        <span className={`${styles.fcDot} ${styles.fcDotEnd}`} />
                      </div>
                      <span className={`${styles.fcStopsLabel}${hasStops ? ` ${styles.fcStopsWarn}` : ''}`}>{stopLabel}</span>
                    </div>

                    <div className={`${styles.fcEndpoint} ${styles.fcEndpointRight}`}>
                      <div className={styles.fcTime}>
                        {moment(lastSegment.arrival.datetime).format('HH:mm')}
                        {dayDiff > 0 && <sup className={styles.fcDayOffset}>+{dayDiff}</sup>}
                      </div>
                      <div className={styles.fcCode}>{toCode}</div>
                    </div>
                  </div>

                  <div className={`${styles.fcRoutePill}${layovers.length ? ` ${styles.fcRoutePillStack}` : ''}`}>
                    <div className={styles.fcRouteTop}>
                      <span className={styles.fcRoutePart}>
                        <LuPlane className={styles.fcRouteIcon} size={13} />
                        From <strong>{fromName}</strong>
                      </span>
                      {layovers.map((layover, layoverIdx) => (
                        <span key={`${layover.code}-${layoverIdx}`} className={styles.fcRoutePart}>
                          <MdOutlineAccessTime className={styles.fcRouteIcon} size={14} />
                          Change in <strong>{layover.city}</strong>
                          {layover.minutes > 0 ? ` · ${formatMinutesLabel(layover.minutes)}` : ''}
                        </span>
                      ))}
                    </div>
                    <span className={styles.fcRoutePart}>
                      <IoLocationOutline className={styles.fcRouteIcon} size={14} />
                      To <strong>{toName}</strong>
                    </span>
                  </div>

                  <div className={styles.fcChips}>
                    <span className={styles.fcChip}>
                      <MdWaterDrop size={13} />
                      {cabinLabel}
                    </span>
                    {bagLabel ? (
                      <span className={styles.fcChip}>
                        <MdOutlineLuggage size={14} />
                        {bagLabel}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className={`${styles.fcPriceRail}${showLegBadge ? ` ${styles.fcPriceRailMulti}` : ''}`}>
          <div className={styles.fcPriceBlock}>
            <PriceInfoPopover
              flight={flight}
              useOriginalCurrency={!!includedBanner}
            />
            <p className={`${styles.fcPriceStops}${allDirect ? '' : ` ${styles.fcPriceStopsWarn}`}`}>{priceStopLabel}</p>
          </div>
          <div className={styles.fcActions}>
            <button
              type="button"
              onClick={handleSelectClick}
              disabled={disabled || isSelecting}
              className={styles.fcSelectBtn}
            >
              {isSelecting ? (
                <>
                  <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                  Select
                </>
              ) : (
                <>
                  Select
                  <RiArrowRightLine size={18} />
                </>
              )}
            </button>
            <FlightDetail
              flightdata={flight}
              triggerClassName={styles.fcDetailsBtn}
              triggerLabel="Flight details"
              plainTrigger
              onSelect={handleSelectClick}
              selectDisabled={disabled || isSelecting}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FlightCard() {
  const { flights, flightGroups = [] } = useFlightList();
  const { setSelectedFlight } = useFlightStore();
  const { selectedData } = useHolidayPackageStore();
  const router = useRouter();
  const [selectingKey, setSelectingKey] = useState(null);
  const [fareModalGroup, setFareModalGroup] = useState(null);

  const { isPackageMode, isEditMode, handleFlightSelection } = usePackageMode();

  useEffect(() => {
    setFareModalGroup(null);
  }, [flightGroups]);

  const handleFlightSelect = async (selectedFlightData, selectingId) => {
    if (selectingKey != null || !selectedFlightData) return;
    const selectionKey = selectingId || getFlightSelectionKey(selectedFlightData);
    setSelectingKey(selectionKey);
    try {
      const validatedFlight = await revalidateFlight(selectedFlightData);

      if (isPackageMode || isEditMode) {
        await handleFlightSelection(validatedFlight, true);
        setFareModalGroup(null);
        // Cart sync failed (no navigation) — allow retry
        setSelectingKey(null);
        return;
      }
      setSelectedFlight(validatedFlight);
      setFareModalGroup(null);
      router.push("/flights/checkout");
    } catch (err) {
      console.error("Flight select error:", err);
      notifications.show({
        title: "Unable to select flight",
        message: err?.message || "Flight validation failed. Please try again.",
        color: "red",
        autoClose: 4000,
      });
      setSelectingKey(null);
    }
  };

  const handleSameFlightSelect = async (flight) => {
    if (selectingKey != null) return;
    if (!(isPackageMode || isEditMode)) return;
    setSelectingKey("included");
    try {
      const validatedFlight = await revalidateFlight(flight);
      // Keep holiday/listing pricing as-is (display scaling never applies here)
      const flightForPackage = {
        ...validatedFlight,
        pricing: flight?.pricing || validatedFlight?.pricing,
      };
      await handleFlightSelection(flightForPackage, true);
      setSelectingKey(null);
    } catch (err) {
      console.error("Flight select error:", err);
      notifications.show({
        title: "Unable to select flight",
        message: err?.message || "Flight validation failed. Please try again.",
        color: "red",
        autoClose: 4000,
      });
      setSelectingKey(null);
    }
  };

  const modalSelecting =
    fareModalGroup != null && selectingKey === `fare-modal-${fareModalGroup.key}`;

  return (
    <div className={styles.flightListWrap}>
      {flightGroups.length === 0 && flights.length === 0 && (
        <div className={styles.emptyState}>
          <Image src="/images/search-not-found.svg" alt="No Flights Found" width={150} height={200} />
          <h4 className={styles.emptyStateTitle}>No Flights Found</h4>
          <p className={styles.emptyStateText}>
            We couldn&apos;t find any flights that match your search details. Try adjusting your dates, destination, or filters to see more options.
          </p>
        </div>
      )}

      {(isPackageMode || isEditMode) && selectedData?.flight && (
        <FlightCardItem
          flight={selectedData.flight}
          onSelect={() => handleSameFlightSelect(selectedData.flight)}
          includedBanner
          isSelecting={selectingKey === "included"}
          disabled={selectingKey != null}
        />
      )}

      {flightGroups.map((group) => {
        const selectionKey = getFlightSelectionKey(group.representative, group.key);
        return (
          <FlightCardItem
            key={group.key}
            flight={group.representative}
            onSelect={(flight) => handleFlightSelect(flight, selectionKey)}
            isSelecting={selectingKey === selectionKey}
            disabled={selectingKey != null}
            fareOptionsCount={group.options.length}
            onOpenFareOptions={group.options.length > 0 ? () => setFareModalGroup(group) : undefined}
          />
        );
      })}

      <FareOptionsModal
        opened={!!fareModalGroup}
        options={fareModalGroup?.options || []}
        onClose={() => {
          if (selectingKey != null) return;
          setFareModalGroup(null);
        }}
        confirming={modalSelecting}
        onConfirm={(flight) =>
          handleFlightSelect(
            flight,
            fareModalGroup ? `fare-modal-${fareModalGroup.key}` : getFlightSelectionKey(flight)
          )
        }
      />
    </div>
  );
}
