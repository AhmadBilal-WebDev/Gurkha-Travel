'use client'
import React from 'react'
import { useFlightList } from '../FlightListingContext';
import FilterOptionRow from './FilterOptionRow';
import './FlightFilters.css';

export default function Stops() {
    const { selectedStops, setSelectedStops, stopsWithCounts, setCurrentPage } = useFlightList();

    const handleStopChange = (stopValue) => {
        setSelectedStops(prev => {
            if (prev.includes(stopValue)) {
                return prev.filter(s => s !== stopValue);
            } else {
                return [...prev, stopValue];
            }
        });
        setCurrentPage(1);
    };

    return (
        <div className="flight-filter">
            <p className="flight-filter-section__label">Stops</p>
            <div className="flight-filter-checkbox-group">
                <FilterOptionRow
                    label="Direct"
                    count={stopsWithCounts[0] || 0}
                    checked={selectedStops.includes(0)}
                    onChange={() => handleStopChange(0)}
                />
                <FilterOptionRow
                    label="1 stop"
                    count={stopsWithCounts[1] || 0}
                    checked={selectedStops.includes(1)}
                    onChange={() => handleStopChange(1)}
                />
                <FilterOptionRow
                    label="2+ stops"
                    count={stopsWithCounts[2] || 0}
                    checked={selectedStops.includes(2)}
                    onChange={() => handleStopChange(2)}
                />
            </div>
        </div>
    )
}
