'use client'
import React from 'react'
import { useFlightList } from '../FlightListingContext';
import FilterOptionRow from './FilterOptionRow';
import './FlightFilters.css';

export default function FlightClass() {
    const { selectedCabinClass, setSelectedCabinClass, cabinClassesWithCounts, setCurrentPage } = useFlightList();

    const handleClassChange = (className) => {
        setSelectedCabinClass(prev => {
            if (prev.includes(className)) {
                return prev.filter(c => c !== className);
            } else {
                return [...prev, className];
            }
        });
        setCurrentPage(1);
    };

    return (
        <div className="flight-filter">
            <p className="flight-filter-section__label">Cabin</p>
            <div className="flight-filter-checkbox-group">
                {cabinClassesWithCounts.map((cabinClass) => (
                    <FilterOptionRow
                        key={cabinClass.name}
                        label={cabinClass.name}
                        count={cabinClass.count}
                        checked={selectedCabinClass.includes(cabinClass.name)}
                        onChange={() => handleClassChange(cabinClass.name)}
                    />
                ))}
            </div>
        </div>
    )
}
