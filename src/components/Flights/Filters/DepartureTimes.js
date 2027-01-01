'use client'
import React from 'react'
import { useSearchParams } from 'next/navigation';
import { TbSunrise, TbSun, TbCloud, TbMoon } from 'react-icons/tb';
import { useFlightList } from '../FlightListingContext';
import { FLIGHT_TIME_SLOTS } from './flightTimeSlots';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import styles from './DepartureTimes.module.css';
import './FlightFilters.css';

const SLOT_ICONS = {
    0: TbSunrise,
    1: TbSun,
    2: TbCloud,
    3: TbMoon,
};

export function TimeSlotGrid({ slots, selectedSlots, onToggle, currency }) {
    return (
        <div className={styles.grid}>
            {FLIGHT_TIME_SLOTS.map((slot) => {
                const slotData = slots[slot.id];
                const isSelected = selectedSlots.includes(slot.id);
                const isDisabled = !slotData?.count;
                const Icon = SLOT_ICONS[slot.id];

                return (
                    <button
                        key={slot.id}
                        type="button"
                        className={`${styles.card} ${isSelected ? styles.cardSelected : ''} ${isDisabled ? styles.cardDisabled : ''}`}
                        onClick={() => !isDisabled && onToggle(slot.id)}
                        disabled={isDisabled}
                        aria-pressed={isSelected}
                    >
                        <span className={styles.icon}><Icon /></span>
                        <span className={styles.timeLabel}>{slot.label}</span>
                        <span className={styles.price}>
                            {isDisabled ? (
                                'No flights'
                            ) : slotData?.minPrice != null ? (
                                <PriceDisplay price={slotData.minPrice} currency={currency} />
                            ) : null}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

export default function DepartureTimes() {
    const searchParams = useSearchParams();
    const {
        selectedDepartureSlots,
        setSelectedDepartureSlots,
        selectedArrivalSlots,
        setSelectedArrivalSlots,
        flightTimeSlotData,
        flightTimeRoute,
        setCurrentPage,
    } = useFlightList();

    const toggleSlot = (setter, slotId) => {
        setter((prev) => (
            prev.includes(slotId)
                ? prev.filter((id) => id !== slotId)
                : [...prev, slotId]
        ));
        setCurrentPage(1);
    };

    const departureCode = flightTimeRoute?.departureCode || searchParams.get('DepartureCode') || '';
    const arrivalCode = flightTimeRoute?.arrivalCode || searchParams.get('ArrivalCode') || '';
    const departureCity = flightTimeRoute?.departureCity || departureCode;
    const arrivalCity = flightTimeRoute?.arrivalCity || arrivalCode;
    const currency = flightTimeSlotData?.currency || 'GBP';

    return (
        <div className={`${styles.flightTimes} flight-filter`}>
            <div className={styles.section}>
                <p className="flight-filter-section__label">
                    Depart from {departureCity}
                </p>
                <TimeSlotGrid
                    slots={flightTimeSlotData?.departure || {}}
                    selectedSlots={selectedDepartureSlots}
                    onToggle={(slotId) => toggleSlot(setSelectedDepartureSlots, slotId)}
                    currency={currency}
                />
            </div>

            <div className={styles.section}>
                <p className="flight-filter-section__label">
                    Arrive in {arrivalCity}
                </p>
                <TimeSlotGrid
                    slots={flightTimeSlotData?.arrival || {}}
                    selectedSlots={selectedArrivalSlots}
                    onToggle={(slotId) => toggleSlot(setSelectedArrivalSlots, slotId)}
                    currency={currency}
                />
            </div>
        </div>
    );
}
