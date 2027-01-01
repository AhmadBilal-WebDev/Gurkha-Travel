'use client'
import React, { useMemo } from 'react';
import { Popover } from "@mantine/core";
import { FaPlane, FaTimes, FaCheck, FaMapMarkerAlt, FaBus } from 'react-icons/fa';
import { BsArrowReturnRight } from 'react-icons/bs';
import { AirportList } from "@/util/AirportList";
import { getAirportPlaceKind, nestAirportsByCity } from '@/util/airportCityGroups';
import styles from './FlightSearch.module.css';
import MobileAirportSelector from './MobileAirportSelector';

const getAirportDisplayName = (airport) => {
    if (!airport) return '';
    if (/^all airports$/i.test(String(airport.airportName || '').trim())) {
        return airport.cityName || airport.airportCode;
    }
    return airport.airportName || airport.cityName || '';
};

const getAirportDisplayLocation = (airport) => {
    if (!airport) return '';
    if (/^all airports$/i.test(String(airport.airportName || '').trim())) {
        return airport.countryName || '';
    }
    return airport.cityName || '';
};

export default function GeneralAirportSelector({
    value,
    onChange,
    excludeCode,
    excludeCodes = [],
    label,
    type, // 'from' or 'to'
    isMobile,
    dropdownOpen,
    setDropdownOpen,
    searchQuery,
    setSearchQuery,
    recentAirports,
    addToRecentAirports,
    filterAirports,
    getAirportLabel
}) {
    const blockedCodes = useMemo(() => {
        const codes = [excludeCode, ...(excludeCodes || [])]
            .filter(Boolean)
            .map((code) => String(code).toUpperCase());
        return new Set(codes);
    }, [excludeCode, excludeCodes]);

    const availableAirports = useMemo(
        () => AirportList.filter((airport) => !blockedCodes.has(String(airport?.airportCode || '').toUpperCase())),
        [blockedCodes]
    );

    // Get airports to display
    const getAirportsToDisplay = () => {
        if (searchQuery) {
            // Show filtered results when user is typing
            return filterAirports(availableAirports, searchQuery, value);
        } else {
            // Show recent airports when no search query
            if (recentAirports.length > 0) {
                const recentAirportsList = recentAirports
                    .map(code => AirportList.find(a => a.airportCode === code))
                    .filter(Boolean)
                    .filter((airport) => !blockedCodes.has(String(airport.airportCode || '').toUpperCase()));

                if (recentAirportsList.length > 0) {
                    // Group recent airports by country
                    const groupedByCountry = recentAirportsList.reduce((acc, airport) => {
                        const country = airport.countryName;
                        if (!acc[country]) {
                            acc[country] = [];
                        }
                        acc[country].push(airport);
                        return acc;
                    }, {});

                    return Object.entries(groupedByCountry).map(([country, airports]) => ({
                        country,
                        airports
                    }));
                }
            }
            return [];
        }
    };

    const groupedAirports = getAirportsToDisplay();
    const totalAirports = groupedAirports.reduce((sum, group) => sum + group.airports.length, 0);

    // Handle airport selection
    const handleSelect = (airportCode) => {
        onChange(airportCode);
        addToRecentAirports(airportCode, type);
        setDropdownOpen(false);
        setSearchQuery('');
    };

    // Handle clear button
    const handleClear = (e) => {
        e.stopPropagation();
        onChange('');
        setSearchQuery('');
    };

    // Handle dropdown open
    const handleDropdownOpen = () => {
        setSearchQuery(''); // Clear search when opening dropdown
        setDropdownOpen(true);
    };

    const searchchange = (e) => {
        setSearchQuery(e.target.value);
    };

    const renderAirportRow = (airport, { nested = false } = {}) => {
        const kind = getAirportPlaceKind(airport);
        const isSelected = value === airport.airportCode;
        return (
            <div
                key={`${nested ? 'child' : 'row'}-${airport.airportCode}`}
                className={`${styles.airportOption} ${nested ? styles.nestedAirportOption : ''} ${isSelected ? styles.selected : ''}`}
                onClick={() => handleSelect(airport.airportCode)}
            >
                <div className={`${styles.airportIconWrapper} ${kind === 'city' ? styles.cityIconWrapper : ''} ${nested ? styles.nestedIconWrapper : ''}`}>
                    {nested ? (
                        <BsArrowReturnRight className={`${styles.airportIcon} ${styles.nestedArrowIcon}`} />
                    ) : kind === 'city' ? (
                        <FaMapMarkerAlt className={`${styles.airportIcon} ${styles.cityIcon}`} />
                    ) : kind === 'bus' ? (
                        <FaBus className={styles.airportIcon} />
                    ) : (
                        <FaPlane className={styles.airportIcon} />
                    )}
                </div>
                <div className={styles.airportDetails}>
                    <div className={styles.airportMainInfo}>
                        <span className={styles.airportName}>{getAirportDisplayName(airport)}</span>
                        <span className={styles.airportCode}>({airport.airportCode})</span>
                    </div>
                    <div className={styles.airportLocation}>
                        {nested
                            ? `${airport.cityName || ''}${airport.cityName && airport.countryName ? ', ' : ''}${airport.countryName || ''}`
                            : getAirportDisplayLocation(airport)}
                    </div>
                </div>
                {isSelected && (
                    <div className={styles.checkmarkWrapper}>
                        <FaCheck className={styles.checkmark} />
                    </div>
                )}
            </div>
        );
    };

    // Mobile view - Use fullscreen selector
    if (isMobile) {
        return (
            <>
                <div className="form-floating w-100 position-relative">
                    <input
                        type="text"
                        id={`${type}AirportInput`}
                        style={{ paddingLeft: '40px', paddingRight: value ? '40px' : '12px', cursor: 'pointer' }}
                        className="form-control hotel-date-range"
                        placeholder=" "
                        value={getAirportLabel(value)}
                        onClick={() => setDropdownOpen(true)}
                        readOnly
                    />
                    {value && (
                        <button
                            className={styles.clearButton}
                            onClick={handleClear}
                            type="button"
                            aria-label="Clear selection"
                        >
                            <FaTimes />
                        </button>
                    )}
                    <label style={{ paddingLeft: '40px' }} htmlFor={`${type}AirportInput`}>{label}</label>
                </div>

                <MobileAirportSelector
                    isOpen={dropdownOpen}
                    onClose={() => setDropdownOpen(false)}
                    onSelect={handleSelect}
                    selectedValue={value}
                    excludeCode={excludeCode}
                    excludeCodes={excludeCodes}
                    label={label}
                    type={type}
                    recentAirports={recentAirports}
                />
            </>
        );
    }

    // Desktop popover view
    return (
        <Popover
            opened={dropdownOpen}
            onChange={setDropdownOpen}
            position="bottom-start"
            width="target"
            shadow="md"
            offset={8}
            clickOutsideEvents={["mouseup", "touchend"]}
            middlewares={{ flip: false, shift: false }}
        >
            <Popover.Target>
                <div className="form-floating w-100 position-relative">
                    <input
                        type="text"
                        id={`${type}AirportInput`}
                        style={{ paddingLeft: '40px', paddingRight: value ? '40px' : '12px', cursor: 'pointer' }}
                        className="form-control hotel-date-range"
                        placeholder=" "
                        value={getAirportLabel(value)}
                        onClick={handleDropdownOpen}
                        readOnly
                    />
                    {value && (
                        <button
                            className={styles.clearButton}
                            onClick={handleClear}
                            type="button"
                            aria-label="Clear selection"
                        >
                            <FaTimes />
                        </button>
                    )}
                    <label style={{ paddingLeft: '40px' }} htmlFor={`${type}AirportInput`}>{label}</label>
                </div>
            </Popover.Target>
            <Popover.Dropdown className={styles.customDropdown}>
                <div className={styles.searchWrapper}>
                    <input
                        type="text"
                        className={styles.searchInput}
                        placeholder="Search airports..."
                        value={searchQuery}
                        onChange={searchchange}
                        autoFocus
                    />
                </div>
                <div className={styles.airportList}>
                    {totalAirports > 0 ? (
                        groupedAirports.map((group, groupIndex) => {
                            const nestedRows = nestAirportsByCity(group.airports, {
                                enabled: Boolean(searchQuery),
                                query: searchQuery,
                            });

                            return (
                                <React.Fragment key={group.country}>
                                    <div className={styles.countryHeader}>
                                        {!searchQuery ? (groupIndex === 0 ? 'Recent Searches' : '') : group.country}
                                        {value && group.airports.find(a => a.airportCode === value) && (
                                            <span className={styles.selectedBadge}>Current</span>
                                        )}
                                    </div>
                                    {nestedRows.map((row) => {
                                        if (row.kind === 'city') {
                                            return (
                                                <React.Fragment key={`city-${row.airport.airportCode}`}>
                                                    {renderAirportRow(row.airport)}
                                                    {row.children.map((child) =>
                                                        renderAirportRow(child, { nested: true })
                                                    )}
                                                </React.Fragment>
                                            );
                                        }
                                        return renderAirportRow(row.airport);
                                    })}
                                </React.Fragment>
                            );
                        })
                    ) : (
                        <div className={styles.emptyState}>
                            {searchQuery ? 'No airports found' : (type === 'from' ? 'Start typing to search leaving airports...' : 'Start typing to search destination airports...')}
                        </div>
                    )}
                </div>
            </Popover.Dropdown>
        </Popover>
    );
}
