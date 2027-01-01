'use client';

import React, { useMemo } from 'react';
import { useFlightList } from '../FlightListingContext';
import { getIncludedBaggageSummary } from '../Checkout/flightHelpers';
import FilterOptionRow from './FilterOptionRow';
import './FlightFilters.css';

export default function BaggageFilter() {
    const {
        allFlights = [],
        selectedBaggageCabin = false,
        setSelectedBaggageCabin,
        selectedBaggageChecked = false,
        setSelectedBaggageChecked,
        setCurrentPage,
    } = useFlightList();

    const counts = useMemo(() => {
        let cabin = 0;
        let checked = 0;
        allFlights.forEach((flight) => {
            const baggage = getIncludedBaggageSummary(flight);
            if (baggage.hasCabin) cabin += 1;
            if (baggage.hasChecked) checked += 1;
        });
        return { cabin, checked };
    }, [allFlights]);

    const toggleCabin = () => {
        setSelectedBaggageCabin((prev) => !prev);
        setCurrentPage(1);
    };

    const toggleChecked = () => {
        setSelectedBaggageChecked((prev) => !prev);
        setCurrentPage(1);
    };

    return (
        <div className="flight-filter">
            <p className="flight-filter-section__label">Baggage</p>
            <div className="flight-filter-checkbox-group">
                <FilterOptionRow
                    label="Cabin bag included"
                    count={counts.cabin}
                    checked={Boolean(selectedBaggageCabin)}
                    onChange={toggleCabin}
                />
                <FilterOptionRow
                    label="Checked bag included"
                    count={counts.checked}
                    checked={Boolean(selectedBaggageChecked)}
                    onChange={toggleChecked}
                />
            </div>
        </div>
    );
}
