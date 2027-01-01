'use client'
import React from 'react'
import { RangeSlider } from '@mantine/core';
import { useFlightList } from '../FlightListingContext';
import './FlightFilters.css';

export default function LayoverTime() {
    const { layoverRange, setLayoverRange, minLayover, maxLayover, setCurrentPage } = useFlightList();

    const handleDurationChange = (value) => {
        setLayoverRange(value);
        setCurrentPage(1);
    };

    const formatDuration = (minutes) => {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}h ${mins}m`;
    };

    return (
        <div className="flight-filter">
            <p className="flight-filter-section__label">Layover Time</p>
            <RangeSlider
                className="flight-filter-slider"
                value={layoverRange}
                onChange={handleDurationChange}
                min={minLayover}
                max={maxLayover}
                step={1}
                color="#1a7a3c"
                minRange={1}
                label={null}
            />
            <div className="flight-filter-range-ends">
                <span>{formatDuration(layoverRange[0])}</span>
                <span>{formatDuration(layoverRange[1])}</span>
            </div>
        </div>
    )
}
