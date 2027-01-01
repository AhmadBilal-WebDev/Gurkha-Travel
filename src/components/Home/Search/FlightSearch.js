'use client'
import React, { useDeferredValue, useEffect, useRef, useState } from "react";
import { Select, Popover } from "@mantine/core";
import { DateInput, DatePickerInput } from "@mantine/dates";
import "@mantine/dates/styles.css";
import { FaCalendarAlt, FaMapMarkerAlt, FaMinus, FaPlus, FaTimes, FaPlane, FaCheck, FaBuilding, FaSearch, FaBus } from "react-icons/fa";
import { BsArrowReturnRight } from "react-icons/bs";
import { AirportList } from "@/util/AirportList";
import { getAirportPlaceKind, nestAirportsByCity } from "@/util/airportCityGroups";
import { notifications } from "@mantine/notifications";
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import moment from "moment";
import { IoIosSwap, IoMdPerson } from "react-icons/io";
import { FiSearch } from "react-icons/fi";
import { HiOutlineUser } from "react-icons/hi";
import { MdOutlineCalendarToday, MdOutlineFlightTakeoff, MdOutlineLocationOn } from "react-icons/md";
import styles from './FlightSearch.module.css';
import listingStyles from './FlightSearchListing.module.css';
import MobileAirportSelector from './MobileAirportSelector';
import MobileDateSheet from './MobileDateSheet';
import { useHolidayPackageStore } from '@/components/Store/HolidayPackageStore';

const airportToLocation = (code) => {
    const airport = AirportList.find((a) => a.airportCode === code);
    if (!airport) {
        return { lat: null, lng: null, city: '', country: '', countryCode: '', airportName: '' };
    }
    return {
        lat: null,
        lng: null,
        city: airport.cityName || '',
        country: airport.countryName || '',
        countryCode: airport.countryCode || '',
        airportName: airport.airportName || '',
    };
};

export default function FlightSearch({ onSearch, variant = 'home' }) {
    const isModify = variant === 'modify';
    const isListing = variant === 'listing' || isModify;
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const router = useRouter();
    const { isActive, packageConfig, updateServiceSearchData } = useHolidayPackageStore();
    const [popoverOpened, setPopoverOpened] = useState(false);
    const [breakPoint, setBreakPoint] = useState(false);
    const [isMobile, setIsMobile] = useState(false);

    // Mobile airport selector states

    // Mobile date sheet (bottom sheet calendar)
    const [mobileDateSheetOpen, setMobileDateSheetOpen] = useState(false);
    const [mobileDateContext, setMobileDateContext] = useState('main'); // 'main' | 'multiCity'
    const [multiCityDateIndex, setMultiCityDateIndex] = useState(0);

    // Airport dropdown states
    const [fromDropdownOpen, setFromDropdownOpen] = useState(false);
    const [toDropdownOpen, setToDropdownOpen] = useState(false);
    const [fromSearchQuery, setFromSearchQuery] = useState('');
    const [toSearchQuery, setToSearchQuery] = useState('');

    // Multi-city dropdown states
    const [multiCityDropdowns, setMultiCityDropdowns] = useState({});
    const [multiCitySearchQueries, setMultiCitySearchQueries] = useState({});

    // Recent airports state
    const [recentFromAirports, setRecentFromAirports] = useState([]);
    const [recentToAirports, setRecentToAirports] = useState([]);

    const MAX_ADULTS = 9;
    const MAX_CHILDREN = 8;
    const MAX_INFANTS = 8;

    const getTravelerMax = (type) => {
        if (type === 'adults') return MAX_ADULTS;
        if (type === 'children') return MAX_CHILDREN;
        return MAX_INFANTS;
    };

    const clampTravelerCount = (value, { min = 0, max = MAX_CHILDREN } = {}) => {
        const num = Number(value);
        if (!Number.isFinite(num)) return min;
        return Math.min(max, Math.max(min, num));
    };

    const [formData, setFormData] = useState({
        flightType: "OneWay",
        from: "",
        to: "",
        departureDate: null,
        returnDate: null,
        dateRange: [null, null],
        adults: 1,
        children: 0,
        infants: 0,
        cabinClass: "Y",
        cabinClassTitle: "Economy",
    });

    const [multiCityFlights, setMultiCityFlights] = useState([
        { from: "", to: "", departureDate: null },
        { from: "", to: "", departureDate: null }
    ]);

    useEffect(() => {
        setBreakPoint(window.innerWidth <= 700);
        setIsMobile(window.innerWidth <= 768);

        // Load recent airports from localStorage
        const savedRecentFrom = localStorage.getItem('recentFromAirports');
        const savedRecentTo = localStorage.getItem('recentToAirports');
        if (savedRecentFrom) {
            setRecentFromAirports(JSON.parse(savedRecentFrom));
        }
        if (savedRecentTo) {
            setRecentToAirports(JSON.parse(savedRecentTo));
        }

        const handleResize = () => {
            setBreakPoint(window.innerWidth <= 700);
            setIsMobile(window.innerWidth <= 768);
        };

        window.addEventListener('resize', handleResize);

        if (pathname === '/flights') {
            const DepartureCode = searchParams.get('DepartureCode');
            const ArrivalCode = searchParams.get('ArrivalCode');
            const DepartureDate = searchParams.get('DepartureDate');
            const adult = Number(searchParams.get('adult'));
            const child = Number(searchParams.get('child'));
            const infant = Number(searchParams.get('infant'));
            const CabinType = searchParams.get('CabinType');
            const AirTripType = searchParams.get('AirTripType');
            const parseSearchDate = (value) => {
                if (!value) return null;
                const [year, month, day] = String(value).split('-').map(Number);
                if (!year || !month || !day) return null;
                return new Date(year, month - 1, day);
            };
            const depDate = parseSearchDate(DepartureDate);
            const retDate = AirTripType === 'Return' ? parseSearchDate(searchParams.get('ReturnDate')) : null;

            setFormData({
                flightType: AirTripType || "OneWay",
                from: DepartureCode || "",
                to: ArrivalCode || "",
                departureDate: AirTripType === 'OneWay' ? depDate : null,
                returnDate: null,
                dateRange: AirTripType === 'Return' ? [depDate, retDate] : [null, null],
                adults: clampTravelerCount(adult || 1, { min: 1, max: MAX_ADULTS }),
                children: clampTravelerCount(child || 0, { max: MAX_CHILDREN }),
                infants: clampTravelerCount(infant || 0, { max: MAX_INFANTS }),
                cabinClass: CabinType || "All",
                cabinClassTitle: CabinType === 'Y' ? 'Economy' :
                    CabinType === 'C' ? 'Business' :
                        CabinType === 'F' ? 'First' :
                            CabinType === 'S' ? 'Premium Economy' : 'All',
            });

            // Handle multi-city data from URL
            if (AirTripType === 'MultiCity') {
                const legs = [];
                let index = 1;
                while (searchParams.get(`flight${index}_from`)) {
                    legs.push({
                        from: searchParams.get(`flight${index}_from`),
                        to: searchParams.get(`flight${index}_to`),
                        departureDate: parseSearchDate(searchParams.get(`flight${index}_date`))
                    });
                    index++;
                }
                if (legs.length > 0) {
                    setMultiCityFlights(legs);
                }
            }
        }

        return () => {
            window.removeEventListener('resize', handleResize);
        };
    }, []);
    const cabinClassOptions = [
        { title: "Economy", value: "Y" },
        { title: "Business", value: "C" },
        { title: "First", value: "F" },
        { title: "Premium Economy", value: "S" }
    ];
    
    // Filter airports based on search query and organize by country
    const filterAirports = (airports, query, selectedCode = null) => {
        let filtered = airports;

        if (query) {
            const lowerQuery = query.toLowerCase().trim();
            const directMatches = airports.filter((airport) =>
                airport.airportName?.toLowerCase().includes(lowerQuery) ||
                airport.airportCode?.toLowerCase().includes(lowerQuery) ||
                airport.cityName?.toLowerCase().includes(lowerQuery) ||
                airport.countryName?.toLowerCase().includes(lowerQuery) ||
                String(airport.cityCode || '').toLowerCase() === lowerQuery
            );

            // When code/city matches (e.g. DXB), also show other airports in same city
            const matchedCityCodes = new Set(
                directMatches
                    .map((a) => String(a.cityCode || '').toUpperCase())
                    .filter(Boolean)
            );
            airports.forEach((airport) => {
                if (String(airport.cityCode || '').toLowerCase() === lowerQuery) {
                    matchedCityCodes.add(String(airport.cityCode).toUpperCase());
                }
            });

            const matchKeys = new Set(
                directMatches.map((a) => a.airportCode)
            );
            filtered = airports.filter((airport) => {
                if (matchKeys.has(airport.airportCode)) return true;
                const cityCode = String(airport.cityCode || '').toUpperCase();
                return cityCode && matchedCityCodes.has(cityCode);
            });

            // Prefer exact code, then city "All Airports", then rest
            filtered.sort((a, b) => {
                const aExact = a.airportCode?.toLowerCase() === lowerQuery ? 0 : 1;
                const bExact = b.airportCode?.toLowerCase() === lowerQuery ? 0 : 1;
                if (aExact !== bExact) return aExact - bExact;

                const aAll = /^all airports$/i.test(a.airportName) ? 0 : 1;
                const bAll = /^all airports$/i.test(b.airportName) ? 0 : 1;
                if (aAll !== bAll) return aAll - bAll;

                return String(a.airportName || '').localeCompare(String(b.airportName || ''));
            });
        }

        // Pin the current selection only when the list is not being searched.
        // While typing a code such as LHR, an earlier city selection like LON
        // must not jump above the exact airport match.
        if (selectedCode && !query) {
            const selectedIndex = filtered.findIndex(a => a.airportCode === selectedCode);
            if (selectedIndex > -1) {
                const selectedAirport = filtered.splice(selectedIndex, 1)[0];
                filtered.unshift(selectedAirport);
            }
        }

        // Group by country
        const groupedByCountry = filtered.reduce((acc, airport) => {
            const country = airport.countryName;
            if (!acc[country]) {
                acc[country] = [];
            }
            acc[country].push(airport);
            return acc;
        }, {});

        // Convert to array of countries with their airports, limit total to 150 airports
        const countriesArray = Object.entries(groupedByCountry)
            .map(([country, airports]) => ({
                country,
                airports: airports.slice(0, 20) // Max 20 airports per country
            }))
            .slice(0, 10); // Max 10 countries

        return countriesArray;
    };

    // Get selected airport details
    const getAirportLabel = (code) => {
        const normalizedCode = String(code || '').trim().toUpperCase();
        const airport = AirportList.find(a => String(a.airportCode || '').toUpperCase() === normalizedCode);
        if (!airport) return '';
        return `${airport.cityName} (${airport.airportCode})`;
    };

    // "All Airports" (city codes like DXB) → show city name instead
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

    // Add airport to recent list
    const addToRecentAirports = (airportCode, type) => {
        if (!airportCode) return;

        const isFromType = type === 'from';
        const recentList = isFromType ? recentFromAirports : recentToAirports;
        const setRecentList = isFromType ? setRecentFromAirports : setRecentToAirports;
        const storageKey = isFromType ? 'recentFromAirports' : 'recentToAirports';

        // Remove if already exists
        const filteredList = recentList.filter(code => code !== airportCode);
        // Add to beginning
        const newList = [airportCode, ...filteredList].slice(0, 2);

        setRecentList(newList);
        localStorage.setItem(storageKey, JSON.stringify(newList));
    };

    // Custom Airport Dropdown Component
    const AirportDropdown = ({ value, onChange, excludeCode, placeholder, dropdownOpen, setDropdownOpen, searchQuery, setSearchQuery, label, type, listingUI = false }) => {
        const useListingUI = isListing || listingUI;
        const searchInputRef = useRef(null);
        const [localSearchQuery, setLocalSearchQuery] = useState('');
        const deferredSearchQuery = useDeferredValue(localSearchQuery);

        useEffect(() => {
            if (!dropdownOpen || isMobile) return undefined;

            const timer = window.setTimeout(() => {
                if (searchInputRef.current) {
                    searchInputRef.current.focus({ preventScroll: true });
                }
            }, 0);

            return () => window.clearTimeout(timer);
        }, [dropdownOpen, isMobile]);

        useEffect(() => {
            if (!dropdownOpen) return;
            setLocalSearchQuery(searchQuery || '');
        }, [dropdownOpen, searchQuery]);

        // Only show recent airports if no search query, otherwise show filtered results
        const getAirportsToDisplay = () => {
            if (deferredSearchQuery) {
                // Show filtered results when user is typing
                return filterAirports(
                    excludeCode ? AirportList.filter(a => a.airportCode !== excludeCode) : AirportList,
                    deferredSearchQuery,
                    value
                );
            } else {
                // Show recent airports when no search query
                const recentCodes = type === 'from' ? recentFromAirports : recentToAirports;
                if (recentCodes.length > 0) {
                    const recentAirports = recentCodes
                        .map(code => AirportList.find(a => a.airportCode === code))
                        .filter(Boolean)
                        .filter(airport => !excludeCode || airport.airportCode !== excludeCode);

                    if (recentAirports.length > 0) {
                        // Group recent airports by country
                        const groupedByCountry = recentAirports.reduce((acc, airport) => {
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

        // // Lock body scroll on mobile when dropdown is open
        // useEffect(() => {
        //     if (isMobile && dropdownOpen) {
        //         document.body.style.overflow = 'hidden';
        //     } else {
        //         document.body.style.overflow = '';
        //     }

        //     return () => {
        //         document.body.style.overflow = '';
        //     };
        // }, [dropdownOpen]);

        const handleSelect = (airportCode) => {
            onChange(airportCode);
            addToRecentAirports(airportCode, type);
            setDropdownOpen(false);
            setLocalSearchQuery('');
            setSearchQuery('');
        };

        const handleClear = (e) => {
            e.stopPropagation();
            onChange('');
            setLocalSearchQuery('');
            setSearchQuery('');
        };

        const handleDropdownOpen = () => {
            setLocalSearchQuery('');
            setSearchQuery(''); // Clear search when opening dropdown
            setDropdownOpen(true);
        };

        const searchchange = (e) => {
            setLocalSearchQuery(e.target.value);
        }
        const totalAirports = groupedAirports.reduce((sum, group) => sum + group.airports.length, 0);

        const renderPlaceIcon = (airport, nested = false) => {
            if (nested) {
                return <BsArrowReturnRight className={`${styles.airportIcon} ${styles.nestedArrowIcon}`} />;
            }
            const kind = getAirportPlaceKind(airport);
            if (kind === 'city') return <FaMapMarkerAlt className={`${styles.airportIcon} ${styles.cityIcon}`} />;
            if (kind === 'bus') return <FaBus className={styles.airportIcon} />;
            return <FaPlane className={styles.airportIcon} />;
        };

        const renderAirportRow = (airport, { nested = false } = {}) => {
            const isCity = getAirportPlaceKind(airport) === 'city';
            const isSelected = value === airport.airportCode;
            return (
            <div
                key={airport.airportCode}
                className={`${styles.airportOption} ${nested ? styles.nestedAirportOption : ''} ${isSelected ? styles.selected : ''}`}
                onClick={() => handleSelect(airport.airportCode)}
            >
                <div className={`${styles.airportIconWrapper} ${isCity ? styles.cityIconWrapper : ''} ${nested ? styles.nestedIconWrapper : ''}`}>
                    {renderPlaceIcon(airport, nested)}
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

        const renderGroupedAirportList = () => {
            if (totalAirports <= 0) {
                return (
                    <div className={styles.emptyState}>
                        {deferredSearchQuery
                            ? 'No airports found'
                            : (type === 'from'
                                ? 'Start typing to search leaving airports...'
                                : 'Start typing to search destination airports...')}
                    </div>
                );
            }

            return groupedAirports.map((group, groupIndex) => {
                const nestedRows = nestAirportsByCity(group.airports, {
                    enabled: Boolean(deferredSearchQuery),
                    query: deferredSearchQuery,
                });

                return (
                    <React.Fragment key={group.country}>
                        <div className={styles.countryHeader}>
                            {!deferredSearchQuery ? (groupIndex === 0 ? 'Recent Searches' : '') : group.country}
                            {value && group.airports.find((a) => a.airportCode === value) && (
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
            });
        };

        // Mobile view - Use fullscreen selector
        if (isMobile) {
            if (useListingUI) {
                return (
                    <>
                        <div
                            className={`${listingStyles.listingField} ${type === 'from' ? listingStyles.fromField : ''}`}
                            onClick={() => setDropdownOpen(true)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') setDropdownOpen(true);
                            }}
                        >
                            <div className={listingStyles.fieldIcon}>
                                {isModify
                                    ? (type === 'from' ? <MdOutlineFlightTakeoff /> : <MdOutlineLocationOn />)
                                    : <FaMapMarkerAlt />}
                            </div>
                            <div className={listingStyles.fieldBody}>
                                <span className={listingStyles.fieldLabel}>{isModify ? (type === 'from' ? 'From' : 'To') : (type === 'from' ? 'FROM' : 'TO')}</span>
                                <div className={listingStyles.fieldValue} style={{ position: 'relative', paddingRight: value ? '22px' : 0 }}>
                                    <span className={!value ? listingStyles.fieldValuePlaceholder : ''}>
                                        {value ? getAirportLabel(value) : 'City or airport'}
                                    </span>
                                    {value && (
                                        <button
                                            className={listingStyles.clearButton}
                                            onClick={handleClear}
                                            type="button"
                                            aria-label="Clear selection"
                                        >
                                            <FaTimes />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                        <MobileAirportSelector
                            isOpen={dropdownOpen}
                            onClose={() => setDropdownOpen(false)}
                            onSelect={handleSelect}
                            selectedValue={value}
                            excludeCode={excludeCode}
                            label={label}
                            type={type}
                            recentAirports={type === 'from' ? recentFromAirports : recentToAirports}
                        />
                    </>
                );
            }

            return (
                <>
                    <div className="form-floating w-100 position-relative">
                        <input
                            type="text"
                            id="floatingInput"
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
                        <label style={{ paddingLeft: '40px' }} htmlFor="floatingInput">{label}</label>
                    </div>

                    <MobileAirportSelector
                        isOpen={dropdownOpen}
                        onClose={() => setDropdownOpen(false)}
                        onSelect={handleSelect}
                        selectedValue={value}
                        excludeCode={excludeCode}
                        label={label}
                        type={type}
                        recentAirports={type === 'from' ? recentFromAirports : recentToAirports}
                    />
                </>
            );
        }

        // Desktop popover view
        if (useListingUI) {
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
                        <div
                            className={`${listingStyles.listingField} ${type === 'from' ? listingStyles.fromField : ''}`}
                            onClick={handleDropdownOpen}
                        >
                            <div className={listingStyles.fieldIcon}>
                                {isModify
                                    ? (type === 'from' ? <MdOutlineFlightTakeoff /> : <MdOutlineLocationOn />)
                                    : <FaMapMarkerAlt />}
                            </div>
                            <div className={listingStyles.fieldBody}>
                                <span className={listingStyles.fieldLabel}>{isModify ? (type === 'from' ? 'From' : 'To') : (type === 'from' ? 'FROM' : 'TO')}</span>
                                <div className={listingStyles.fieldValue} style={{ position: 'relative', paddingRight: value ? '22px' : 0 }}>
                                    <span className={!value ? listingStyles.fieldValuePlaceholder : ''}>
                                        {value ? getAirportLabel(value) : 'City or airport'}
                                    </span>
                                    {value && (
                                        <button
                                            className={listingStyles.clearButton}
                                            onClick={handleClear}
                                            type="button"
                                            aria-label="Clear selection"
                                        >
                                            <FaTimes />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </Popover.Target>
                    <Popover.Dropdown className={styles.customDropdown}>
                        <div className={styles.searchWrapper}>
                            <input
                                ref={searchInputRef}
                                type="text"
                                className={styles.searchInput}
                                placeholder="Search airports..."
                                value={localSearchQuery}
                                onChange={searchchange}
                            />
                        </div>
                        <div className={styles.airportList}>
                            {renderGroupedAirportList()}
                        </div>
                    </Popover.Dropdown>
                </Popover>
            );
        }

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
                            id="floatingInput"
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
                        <label style={{ paddingLeft: '40px' }} htmlFor="floatingInput">{label}</label>
                    </div>
                </Popover.Target>
                <Popover.Dropdown className={styles.customDropdown}>
                    <div className={styles.searchWrapper}>
                        <input
                            ref={searchInputRef}
                            type="text"
                            className={styles.searchInput}
                            placeholder="Search airports..."
                            value={localSearchQuery}
                            onChange={searchchange}
                        />
                    </div>
                    <div className={styles.airportList}>
                        {renderGroupedAirportList()}
                    </div>
                </Popover.Dropdown>
            </Popover>
        );
    };

    const handleChange = (field, value) => {
        if (field === "cabinClass") {
            const selectedOption = cabinClassOptions.find(option => option.title === value);
            if (selectedOption) {
                setFormData((prev) => ({
                    ...prev,
                    cabinClass: selectedOption.value,
                    cabinClassTitle: value,
                }));
            }
        } else if (field === "flightType") {
            setFormData((prev) => {
                if (prev.flightType === value) return prev;
                if (isModify) {
                    if (value === "OneWay") {
                        return {
                            ...prev,
                            flightType: value,
                            departureDate: prev.departureDate || prev.dateRange?.[0] || null,
                        };
                    }
                    if (value === "Return") {
                        return {
                            ...prev,
                            flightType: value,
                            dateRange: [prev.dateRange?.[0] || prev.departureDate || null, prev.dateRange?.[1] || null],
                        };
                    }
                    return { ...prev, flightType: value };
                }
                return {
                    ...prev,
                    flightType: value,
                    departureDate: value === "OneWay" ? null : prev.departureDate,
                    dateRange: value === "Return" ? [null, null] : prev.dateRange,
                };
            });
        } else {
            setFormData((prev) => ({
                ...prev,
                [field]: value,
            }));
        }

    };

    const handleCountChange = (type, increment = true) => {
        setFormData((prev) => {
            const min = type === 'adults' ? 1 : 0;
            const max = getTravelerMax(type);
            const current = Number(prev[type]) || min;
            const next = increment ? current + 1 : current - 1;
            return {
                ...prev,
                [type]: clampTravelerCount(next, { min, max }),
            };
        });
    };

    const canIncreaseTraveler = (type) => Number(formData[type] || 0) < getTravelerMax(type);
    const canDecreaseTraveler = (type) => Number(formData[type] || 0) > (type === 'adults' ? 1 : 0);

    // Multi-city handlers
    const getMultiCityLegKey = (flight) => {
        if (!flight?.from || !flight?.to || !flight?.departureDate) return null;
        return `${flight.from}|${flight.to}|${moment(flight.departureDate).format('YYYY-MM-DD')}`;
    };

    const findDuplicateMultiCityLegIndex = (flights, currentIndex) => {
        const currentKey = getMultiCityLegKey(flights[currentIndex]);
        if (!currentKey) return -1;

        return flights.findIndex(
            (flight, index) => index !== currentIndex && getMultiCityLegKey(flight) === currentKey
        );
    };

    const showDuplicateMultiCityLegError = (currentIndex, duplicateIndex) => {
        notifications.show({
            title: 'Error',
            message: `Flight ${currentIndex + 1} cannot have the same route and date as Flight ${duplicateIndex + 1}.`,
            autoClose: 2000,
            color: 'red'
        });
    };

    const handleMultiCityChange = (index, field, value) => {
        const updatedFlights = [...multiCityFlights];
        updatedFlights[index] = { ...updatedFlights[index], [field]: value };

        // When To is set, auto-fill the next leg's From (user can still change it)
        if (field === 'to' && index < updatedFlights.length - 1 && value) {
            updatedFlights[index + 1] = {
                ...updatedFlights[index + 1],
                from: value,
            };
        }

        const duplicateIndex = findDuplicateMultiCityLegIndex(updatedFlights, index);
        if (duplicateIndex !== -1) {
            showDuplicateMultiCityLegError(index, duplicateIndex);
            return;
        }

        // Also block if auto-filled next leg became a duplicate
        if (field === 'to' && index < updatedFlights.length - 1) {
            const nextDup = findDuplicateMultiCityLegIndex(updatedFlights, index + 1);
            if (nextDup !== -1) {
                showDuplicateMultiCityLegError(index + 1, nextDup);
                return;
            }
        }

        setMultiCityFlights(updatedFlights);
    };

    const addMultiCityFlight = () => {
        if (multiCityFlights.length < 5) {
            const lastTo = multiCityFlights[multiCityFlights.length - 1]?.to || '';
            setMultiCityFlights([
                ...multiCityFlights,
                { from: lastTo, to: '', departureDate: null },
            ]);
        } else {
            notifications.show({
                title: 'Limit Reached',
                message: 'Maximum 5 flights allowed.',
                autoClose: 2000,
                color: 'orange'
            });
        }
    };

    const removeMultiCityFlight = (index) => {
        if (multiCityFlights.length > 2) {
            const updatedFlights = multiCityFlights.filter((_, i) => i !== index);
            setMultiCityFlights(updatedFlights);
        }
    };

    // Swap function for regular flights
    const handleSwap = () => {
        setFormData((prev) => ({
            ...prev,
            from: prev.to,
            to: prev.from,
        }));
    };

    // Swap function for multi-city flights
    const handleMultiCitySwap = (index) => {
        const updatedFlights = [...multiCityFlights];
        const temp = updatedFlights[index].from;
        updatedFlights[index] = {
            ...updatedFlights[index],
            from: updatedFlights[index].to,
            to: temp,
        };

        // Keep next leg From in sync with this leg's new To
        if (index < updatedFlights.length - 1 && updatedFlights[index].to) {
            updatedFlights[index + 1] = {
                ...updatedFlights[index + 1],
                from: updatedFlights[index].to,
            };
        }

        const duplicateIndex = findDuplicateMultiCityLegIndex(updatedFlights, index);
        if (duplicateIndex !== -1) {
            showDuplicateMultiCityLegError(index, duplicateIndex);
            return;
        }

        setMultiCityFlights(updatedFlights);
    };

    // Validation logic
    const validateForm = () => {
        if (formData.flightType === "MultiCity") {
            // Validate multi-city flights
            for (let i = 0; i < multiCityFlights.length; i++) {
                const flight = multiCityFlights[i];
                if (!flight.from) {
                    notifications.show({
                        title: 'Error',
                        message: `Please select departure airport for Flight ${i + 1}.`,
                        autoClose: 2000,
                        color: 'red'
                    });
                    return false;
                }
                if (!flight.to) {
                    notifications.show({
                        title: 'Error',
                        message: `Please select destination airport for Flight ${i + 1}.`,
                        autoClose: 2000,
                        color: 'red'
                    });
                    return false;
                }
                if (flight.from === flight.to) {
                    notifications.show({
                        title: 'Error',
                        message: `Departure and destination airports cannot be the same for Flight ${i + 1}.`,
                        autoClose: 2000,
                        color: 'red'
                    });
                    return false;
                }
                if (!flight.departureDate) {
                    notifications.show({
                        title: 'Error',
                        message: `Please select departure date for Flight ${i + 1}.`,
                        autoClose: 2000,
                        color: 'red'
                    });
                    return false;
                }
            }

            const seenLegs = new Map();
            for (let i = 0; i < multiCityFlights.length; i++) {
                const legKey = getMultiCityLegKey(multiCityFlights[i]);
                if (!legKey) continue;

                if (seenLegs.has(legKey)) {
                    showDuplicateMultiCityLegError(i, seenLegs.get(legKey));
                    return false;
                }

                seenLegs.set(legKey, i);
            }
        } else {
            // Original validation for one-way and return
            if (!formData.from) {
                notifications.show({
                    title: 'Error',
                    message: 'Please select departure airport.',
                    autoClose: 2000,
                    color: 'red'
                });
                return false;
            }
            if (!formData.to) {
                notifications.show({
                    title: 'Error',
                    message: 'Please select destination airport.',
                    autoClose: 2000,
                    color: 'red'
                });
                return false;
            }
            if (formData.from === formData.to) {
                notifications.show({
                    title: 'Error',
                    message: 'Departure and destination airports cannot be the same.',
                    autoClose: 2000,
                    color: 'red'
                });
                return false;
            }
            if (formData.flightType === "OneWay") {
                if (!formData.departureDate) {
                    notifications.show({
                        title: 'Error',
                        message: 'Please select departure date.',
                        autoClose: 2000,
                        color: 'red'
                    });
                    return false;
                }
            } else if (formData.flightType === "Return") {
                if (!formData.dateRange[0] || !formData.dateRange[1]) {
                    notifications.show({
                        title: 'Error',
                        message: 'Please select both departure and return dates.',
                        autoClose: 2000,
                        color: 'red'
                    });
                    return false;
                }
            }
        }

        if (formData.adults < 1) {
            notifications.show({
                title: 'Error',
                message: 'At least one adult required.',
                autoClose: 2000,
                color: 'red'
            });
            return false;
        }

        if (
            formData.adults > MAX_ADULTS ||
            formData.children > MAX_CHILDREN ||
            formData.infants > MAX_INFANTS
        ) {
            notifications.show({
                title: 'Error',
                message: `Maximum ${MAX_ADULTS} adults and ${MAX_CHILDREN} children/infants allowed.`,
                autoClose: 2000,
                color: 'red'
            });
            return false;
        }
        return true;
    };
    // Handle search button click
    const handleSearch = () => {
        if (validateForm()) {
            const isPackageContext =
                searchParams.get('packageMode') === 'true' ||
                searchParams.get('edit') === 'true' ;

            if (formData.flightType === "MultiCity") {
                // Build multi-city search params
                const params = new URLSearchParams({
                    adult: formData.adults,
                    child: formData.children,
                    infant: formData.infants,
                    CabinType: formData.cabinClass,
                    AirTripType: formData.flightType,
                });

                // Add each flight segment
                multiCityFlights.forEach((flight, index) => {
                    params.append(`flight${index + 1}_from`, flight.from);
                    params.append(`flight${index + 1}_to`, flight.to);
                    params.append(`flight${index + 1}_date`, moment(flight.departureDate).format("YYYY-MM-DD"));
                });

                // Keep package flow flags; multi-city is not written into package search shape
                if (isPackageContext) {
                    if (searchParams.get('packageMode') === 'true' || isActive) {
                        params.set('packageMode', 'true');
                    }
                    if (searchParams.get('edit') === 'true') {
                        params.set('edit', 'true');
                    }
                }

                if (onSearch) onSearch();
                params.set('r', String(Date.now()));
                router.push(`/flights?${params.toString()}`);
            } else {
                const depDate = formData.flightType === "OneWay"
                    ? moment(formData.departureDate).format("YYYY-MM-DD")
                    : moment(formData.dateRange[0]).format("YYYY-MM-DD");

                const retDate = formData.flightType === "Return" && formData.dateRange[1]
                    ? moment(formData.dateRange[1]).format("YYYY-MM-DD")
                    : '';

                const params = new URLSearchParams({
                    DepartureCode: formData.from,
                    ArrivalCode: formData.to,
                    DepartureDate: depDate,
                    ReturnDate: retDate,
                    adult: formData.adults,
                    child: formData.children,
                    infant: formData.infants,
                    CabinType: formData.cabinClass,
                    AirTripType: formData.flightType,
                });

                if (isPackageContext) {
                    if (searchParams.get('packageMode') === 'true' || isActive) {
                        params.set('packageMode', 'true');
                    }
                    if (searchParams.get('edit') === 'true') {
                        params.set('edit', 'true');
                    }

                    const prevFlight = packageConfig?.searchData?.flight || {};
                    const fromLocation =
                        prevFlight.from === formData.from && prevFlight.fromLocation
                            ? prevFlight.fromLocation
                            : airportToLocation(formData.from);
                    const toLocation =
                        prevFlight.to === formData.to && prevFlight.toLocation
                            ? prevFlight.toLocation
                            : airportToLocation(formData.to);

                    updateServiceSearchData(
                        'flight',
                        {
                            from: formData.from,
                            to: formData.to,
                            cabinClass: formData.cabinClass,
                            cabinClassName: (formData.cabinClassTitle || 'economy').toLowerCase(),
                            tripType: formData.flightType,
                            fromLocation,
                            toLocation,
                            dates: {
                                depart: depDate,
                                return: retDate || null,
                                check_in: depDate,
                                check_out: retDate || depDate,
                            },
                        },
                        {
                            totalGuests: {
                                adults: formData.adults,
                                children: formData.children,
                                infants: formData.infants,
                            },
                            dates: {
                                checkIn: depDate,
                                checkOut: retDate || depDate,
                            },
                        }
                    );
                }

                if (onSearch) onSearch();
                params.set('r', String(Date.now()));
                router.push(`/flights?${params.toString()}`);
            }
        }
    };

    const travelersPopoverContent = (
        <div className="p-2">
            <div>
                <div className="e484bb5b7a mt-2">
                    <div className="c5aae0350e">
                        <label className="small">Adults</label>
                    </div>
                    <div className="e301a14002">
                        <div className="e301a14002">
                            <button type="button" onClick={() => handleCountChange('adults', false)} className="adult-modal-btn" disabled={!canDecreaseTraveler('adults')}><FaMinus /></button>
                            <span className="mx-2" aria-hidden="true">{formData.adults}</span>
                            <button type="button" onClick={() => handleCountChange('adults', true)} className="adult-modal-btn" disabled={!canIncreaseTraveler('adults')}><FaPlus /></button>
                        </div>
                    </div>
                </div>
                <div className="e484bb5b7a mt-2">
                    <div className="c5aae0350e">
                        <label className="small">Children</label>
                    </div>
                    <div className="e301a14002">
                        <div className="e301a14002">
                            <button type="button" onClick={() => handleCountChange('children', false)} className="adult-modal-btn" disabled={!canDecreaseTraveler('children')}><FaMinus /></button>
                            <span className="mx-2" aria-hidden="true">{formData.children}</span>
                            <button type="button" onClick={() => handleCountChange('children', true)} className="adult-modal-btn" disabled={!canIncreaseTraveler('children')}><FaPlus /></button>
                        </div>
                    </div>
                </div>
                <div className="e484bb5b7a mt-2">
                    <div className="c5aae0350e">
                        <label className="small">Infant</label>
                    </div>
                    <div className="e301a14002">
                        <div className="e301a14002">
                            <button type="button" onClick={() => handleCountChange('infants', false)} className="adult-modal-btn" disabled={!canDecreaseTraveler('infants')}><FaMinus /></button>
                            <span className="mx-2" aria-hidden="true">{formData.infants}</span>
                            <button type="button" onClick={() => handleCountChange('infants', true)} className="adult-modal-btn" disabled={!canIncreaseTraveler('infants')}><FaPlus /></button>
                        </div>
                    </div>
                </div>
                <hr />
                <p className="fw-bold small">Cabin Class</p>
                <select onChange={(e) => handleChange("cabinClass", e.target.value)} value={formData.cabinClassTitle} className="height-25 form-select">
                    {cabinClassOptions.map(option => (
                        <option key={option.value} value={option.title}>{option.title}</option>
                    ))}
                </select>
            </div>
            <button onClick={() => setPopoverOpened(false)} type="button" className="btn mt-3 w-100 btn-outline-success">Done</button>
        </div>
    );

    const travelersLabel = isModify
        ? (() => {
            const adults = Number(formData.adults) || 0;
            const children = Number(formData.children) || 0;
            const infants = Number(formData.infants) || 0;
            const total = adults + children + infants;
            const cabin = formData.cabinClassTitle || 'Economy';
            if (adults === total) return `${adults} adult${adults !== 1 ? 's' : ''} · ${cabin}`;
            const parts = [];
            if (adults) parts.push(`${adults} adult${adults !== 1 ? 's' : ''}`);
            if (children) parts.push(`${children} child${children !== 1 ? 'ren' : ''}`);
            if (infants) parts.push(`${infants} infant${infants !== 1 ? 's' : ''}`);
            return `${parts.join(', ')} · ${cabin}`;
        })()
        : `${formData.adults + formData.children + formData.infants} traveler${formData.adults + formData.children + formData.infants !== 1 ? 's' : ''}, ${formData.cabinClassTitle}`;

    const renderListingTravelers = (extraClassName = '', fieldLabel = 'PASSENGERS & CLASS') => (
        <Popover
            width={300}
            opened={popoverOpened}
            onChange={setPopoverOpened}
            position="bottom"
            withArrow
            shadow="md"
            clickOutsideEvents={["mouseup", "touchend"]}
        >
            <Popover.Target>
                <div
                    className={`${listingStyles.listingField} ${listingStyles.travelersField}${extraClassName ? ` ${extraClassName}` : ''}`}
                    onClick={() => setPopoverOpened((o) => !o)}
                >
                    <div className={listingStyles.fieldIcon}>{isModify ? <HiOutlineUser /> : <IoMdPerson />}</div>
                    <div className={listingStyles.fieldBody}>
                        <span className={listingStyles.fieldLabel}>{isModify ? 'Travellers' : fieldLabel}</span>
                        <button type="button" className={listingStyles.travelersBtn}>{travelersLabel}</button>
                    </div>
                </div>
            </Popover.Target>
            <Popover.Dropdown>{travelersPopoverContent}</Popover.Dropdown>
        </Popover>
    );

    const renderMultiCityForm = () => (
        <div className={listingStyles.multiCityCard}>
            {multiCityFlights.map((flight, index) => (
                <div key={index} className={listingStyles.multiCityLeg}>
                    {multiCityFlights.length > 2 && (
                        <button
                            type="button"
                            className={listingStyles.removeBtn}
                            onClick={() => removeMultiCityFlight(index)}
                            aria-label={`Remove flight ${index + 1}`}
                        >
                            <FaTimes />
                        </button>
                    )}
                    <div className={listingStyles.multiCityRow}>
                        <div className={listingStyles.fromToGroup}>
                            <AirportDropdown
                                value={flight.from}
                                onChange={(value) => handleMultiCityChange(index, "from", value)}
                                placeholder="Search airport..."
                                label="From?"
                                type="from"
                                listingUI
                                dropdownOpen={multiCityDropdowns[`${index}-from`] || false}
                                setDropdownOpen={(open) => setMultiCityDropdowns(prev => ({ ...prev, [`${index}-from`]: open }))}
                                searchQuery={multiCitySearchQueries[`${index}-from`] || ''}
                                setSearchQuery={(query) => setMultiCitySearchQueries(prev => ({ ...prev, [`${index}-from`]: query }))}
                            />
                            <button
                                type="button"
                                className={listingStyles.swapBtn}
                                onClick={() => handleMultiCitySwap(index)}
                                aria-label="Swap airports"
                            >
                                <IoIosSwap />
                            </button>
                            <AirportDropdown
                                value={flight.to}
                                onChange={(value) => handleMultiCityChange(index, "to", value)}
                                excludeCode={flight.from}
                                placeholder="Search airport..."
                                label="To?"
                                type="to"
                                listingUI
                                dropdownOpen={multiCityDropdowns[`${index}-to`] || false}
                                setDropdownOpen={(open) => setMultiCityDropdowns(prev => ({ ...prev, [`${index}-to`]: open }))}
                                searchQuery={multiCitySearchQueries[`${index}-to`] || ''}
                                setSearchQuery={(query) => setMultiCitySearchQueries(prev => ({ ...prev, [`${index}-to`]: query }))}
                            />
                        </div>
                        {isMobile ? (
                            <div
                                className={`${listingStyles.listingField} ${listingStyles.multiCityDateField}`}
                                onClick={() => openMultiCityMobileDateSheet(index)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') openMultiCityMobileDateSheet(index);
                                }}
                            >
                                <div className={listingStyles.fieldIcon}><FaCalendarAlt /></div>
                                <div className={listingStyles.fieldBody}>
                                    <span className={listingStyles.fieldLabel}>Depart</span>
                                    <div className={listingStyles.fieldValue}>
                                        <span className={!flight.departureDate ? listingStyles.fieldValuePlaceholder : ''}>
                                            {flight.departureDate
                                                ? moment(flight.departureDate).format('DD/MM/YYYY')
                                                : 'Select date'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className={`${listingStyles.listingField} ${listingStyles.multiCityDateField}`}>
                                <div className={listingStyles.fieldIcon}><FaCalendarAlt /></div>
                                <div className={listingStyles.fieldBody}>
                                    <span className={listingStyles.fieldLabel}>Depart</span>
                                    <div className={listingStyles.fieldValue}>
                                        <DateInput
                                            key={`mc-date-${index}-${index > 0 && multiCityFlights[index - 1].departureDate
                                                ? moment(multiCityFlights[index - 1].departureDate).format('YYYY-MM-DD')
                                                : 'start'}`}
                                            variant="unstyled"
                                            placeholder="Select date"
                                            valueFormat="DD/MM/YYYY"
                                            value={flight.departureDate}
                                            onFocus={(e) => e.target.select()}
                                            minDate={index > 0 && multiCityFlights[index - 1].departureDate
                                                ? multiCityFlights[index - 1].departureDate
                                                : new Date()}
                                            defaultDate={flight.departureDate
                                                || (index > 0 && multiCityFlights[index - 1].departureDate
                                                    ? multiCityFlights[index - 1].departureDate
                                                    : new Date())}
                                            onChange={(date) => handleMultiCityChange(index, "departureDate", date)}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            ))}
            <div className={listingStyles.multiCityActions}>
                <button
                    type="button"
                    className={listingStyles.addFlightBtn}
                    onClick={addMultiCityFlight}
                    disabled={multiCityFlights.length >= 5}
                >
                    <FaPlus /> Add another flight
                </button>
                {renderListingTravelers(listingStyles.multiCityTravelers, 'Travellers and cabin class')}
                <button
                    className={`${listingStyles.searchBtn} ${listingStyles.multiCitySearchBtn}`}
                    onClick={handleSearch}
                    type="button"
                >
                    {isModify && <FiSearch size={15} aria-hidden="true" />}
                    {isModify ? 'Modify search' : 'Search'}
                </button>
            </div>
        </div>
    );

    const formatDateLabel = (date) => {
        if (!date) return null;
        const parsed = date instanceof Date ? date : new Date(date);
        if (Number.isNaN(parsed.getTime())) return null;
        return moment(parsed).format('DD MMM YYYY');
    };

    const getMainDateDisplay = () => {
        if (formData.flightType === "OneWay") {
            return formatDateLabel(formData.departureDate) || 'Select date';
        }
        const start = formatDateLabel(formData.dateRange?.[0]);
        const end = formatDateLabel(formData.dateRange?.[1]);
        if (start && end) return `${start} — ${end}`;
        if (start) return start;
        return 'Select dates';
    };

    const openMainMobileDateSheet = () => {
        setMobileDateContext('main');
        setMobileDateSheetOpen(true);
    };

    const openMultiCityMobileDateSheet = (index) => {
        setMobileDateContext('multiCity');
        setMultiCityDateIndex(index);
        setMobileDateSheetOpen(true);
    };

    const handleMobileDateApply = ({ mode, value, range }) => {
        if (mobileDateContext === 'multiCity') {
            handleMultiCityChange(multiCityDateIndex, 'departureDate', value || null);
            return;
        }
        if (mode === 'range') {
            handleChange('dateRange', range || [null, null]);
            return;
        }
        handleChange('departureDate', value || null);
    };

    const mobileMinDateToday = React.useMemo(() => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    }, []);

    const getMobileDateSheetProps = () => {
        if (mobileDateContext === 'multiCity') {
            const flight = multiCityFlights[multiCityDateIndex] || {};
            const prevDate =
                multiCityDateIndex > 0 && multiCityFlights[multiCityDateIndex - 1]?.departureDate
                    ? multiCityFlights[multiCityDateIndex - 1].departureDate
                    : null;
            return {
                mode: 'single',
                value: flight.departureDate || null,
                minDate: prevDate || mobileMinDateToday,
                subtitle: 'Select your departure date',
            };
        }
        if (formData.flightType === 'Return') {
            return {
                mode: 'range',
                rangeValue: formData.dateRange || [null, null],
                minDate: mobileMinDateToday,
                subtitle: 'Select your departure and return dates',
            };
        }
        return {
            mode: 'single',
            value: formData.departureDate || null,
            minDate: mobileMinDateToday,
            subtitle: 'Select your departure date',
        };
    };

    const renderMobileDateSheet = () => (
        <MobileDateSheet
            isOpen={mobileDateSheetOpen}
            onClose={() => setMobileDateSheetOpen(false)}
            onApply={handleMobileDateApply}
            {...getMobileDateSheetProps()}
        />
    );

    const renderListingDateField = () => {
        const isReturn = formData.flightType === "Return";

        if (isMobile) {
            const hasValue = isReturn
                ? Boolean(formData.dateRange?.[0])
                : Boolean(formData.departureDate);

            return (
                <div
                    className={`${listingStyles.listingField} ${listingStyles.dateField}`}
                    onClick={openMainMobileDateSheet}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') openMainMobileDateSheet();
                    }}
                >
                    <div className={listingStyles.fieldIcon}>{isModify ? <MdOutlineCalendarToday /> : <FaCalendarAlt />}</div>
                    <div className={listingStyles.fieldBody}>
                        <span className={listingStyles.fieldLabel}>
                            {isModify ? (isReturn ? "Depart – Return" : "Departure") : (isReturn ? "DEPART — RETURN" : "DEPART")}
                        </span>
                        <div className={listingStyles.fieldValue}>
                            <span className={!hasValue ? listingStyles.fieldValuePlaceholder : ''}>
                                {getMainDateDisplay()}
                            </span>
                        </div>
                    </div>
                </div>
            );
        }

        return (
            <div className={`${listingStyles.listingField} ${listingStyles.dateField} ${isReturn ? listingStyles.dateFieldRange : ''}`}>
                <div className={listingStyles.fieldIcon}>{isModify ? <MdOutlineCalendarToday /> : <FaCalendarAlt />}</div>
                <div className={listingStyles.fieldBody}>
                    <span className={listingStyles.fieldLabel}>
                        {isModify
                            ? (formData.flightType === "OneWay" ? "Departure" : "Depart – Return")
                            : (formData.flightType === "OneWay" ? "DEPART" : "DEPART — RETURN")}
                    </span>
                    <div className={listingStyles.fieldValue}>
                        {formData.flightType === "OneWay" ? (
                            <DateInput
                                variant="unstyled"
                                placeholder="Select date"
                                valueFormat={isModify ? "DD MMM YYYY" : "DD MMM YYYY"}
                                value={formData.departureDate}
                                onFocus={(e) => e.target.select()}
                                onChange={(date) => handleChange("departureDate", date)}
                                minDate={new Date()}
                            />
                        ) : (
                            <DatePickerInput
                                variant="unstyled"
                                placeholder="Select dates"
                                valueFormat={isModify ? "DD MMM YYYY" : "DD MMM YYYY"}
                                value={formData.dateRange}
                                onChange={(dates) => handleChange("dateRange", dates)}
                                minDate={new Date()}
                                numberOfColumns={breakPoint ? 1 : 2}
                                type="range"
                            />
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const renderListingToggle = () => (
        <div className={listingStyles.toggleGroup}>
            <div
                onClick={() => handleChange("flightType", "OneWay")}
                className={`${listingStyles.toggleItem} ${formData.flightType === 'OneWay' ? listingStyles.toggleActive : ''}`}
            >
                One-Way
            </div>
            <div
                onClick={() => handleChange("flightType", "Return")}
                className={`${listingStyles.toggleItem} ${formData.flightType === 'Return' ? listingStyles.toggleActive : ''}`}
            >
                Return
            </div>
            <div
                onClick={() => handleChange("flightType", "MultiCity")}
                className={`${listingStyles.toggleItem} ${formData.flightType === 'MultiCity' ? listingStyles.toggleActive : ''}`}
            >
                Multi-City
            </div>
        </div>
    );

    const renderSimpleTripForm = () => (
        <div className={listingStyles.searchBar}>
            <div className={listingStyles.fieldsRow}>
                <div className={listingStyles.fromToGroup}>
                    <AirportDropdown
                        value={formData.from}
                        onChange={(value) => handleChange("from", value)}
                        placeholder="Search airport..."
                        label="Leaving From?"
                        type="from"
                        listingUI
                        dropdownOpen={fromDropdownOpen}
                        setDropdownOpen={setFromDropdownOpen}
                        searchQuery={fromSearchQuery}
                        setSearchQuery={setFromSearchQuery}
                    />
                    <button type="button" className={listingStyles.swapBtn} onClick={handleSwap} aria-label="Swap airports">
                        <IoIosSwap />
                    </button>
                    <AirportDropdown
                        value={formData.to}
                        onChange={(value) => handleChange("to", value)}
                        excludeCode={formData.from}
                        placeholder="Search airport..."
                        label="Going To?"
                        type="to"
                        listingUI
                        dropdownOpen={toDropdownOpen}
                        setDropdownOpen={setToDropdownOpen}
                        searchQuery={toSearchQuery}
                        setSearchQuery={setToSearchQuery}
                    />
                </div>
                {renderListingDateField()}
                {renderListingTravelers()}
            </div>
            <button className={listingStyles.searchBtn} onClick={handleSearch} type="button">
                {isModify && <FiSearch size={15} aria-hidden="true" />}
                {isModify ? 'Modify search' : 'Search'}
            </button>
        </div>
    );

    if (isListing) {
        const wrapperClass = `${listingStyles.wrapper}${isModify ? ` ${listingStyles.modifyWrapper}` : ''}`;
        if (formData.flightType === "MultiCity") {
            return (
                <div className={wrapperClass}>
                    {renderListingToggle()}
                    {renderMultiCityForm()}
                    {renderMobileDateSheet()}
                </div>
            );
        }

        return (
            <div className={wrapperClass}>
                {renderListingToggle()}
                {renderSimpleTripForm()}
                {renderMobileDateSheet()}
            </div>
        );
    }

    return (
        <div className="p-2">
            <div className="d-flex flex-wrap mb-1 gap-3 md-mb-3 justify-content-between align-items-center">
                <div className="flight-type gap-1 gap-md-2 d-flex search-radio-butons align-items-start text-start">
                    <div onClick={(e) => handleChange("flightType", "OneWay")} className={`${formData.flightType === 'OneWay' ? 'active' : ''}  small`}>
                        <span>One-Way</span>
                    </div>
                    <div onClick={(e) => handleChange("flightType", "Return")} className={`${formData.flightType === 'Return' ? 'active' : ''}  small`}>
                        <span>Return</span>
                    </div>
                    <div onClick={(e) => handleChange("flightType", "MultiCity")} className={`${formData.flightType === 'MultiCity' ? 'active' : ''}  small`}>
                        <span>Multi-City</span>
                    </div>
                </div>
            </div>

            {/* Conditional rendering based on flight type */}
            {formData.flightType === "MultiCity" ? (
                <div className="mt-2">
                    {renderMultiCityForm()}
                </div>
            ) : isMobile ? (
                <div className="mt-2">
                    {renderSimpleTripForm()}
                </div>
            ) : (
                // One-Way and Return Flight Form (desktop home)
                <div className="row gy-2 gx-lg-2 gx-3 mt-1">
                    <div className="col-xl-5 col-lg-12 col-md-12 col-12">
                        <div className="row gy-2 gx-lg-2 gx-3">
                            <div className="col-lg-6 position-relative">
                                <div className="d-flex align-items-center position-relative">
                                    <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                                        <FaMapMarkerAlt size={20} />
                                    </div>
                                    <AirportDropdown
                                        value={formData.from}
                                        onChange={(value) => handleChange("from", value)}
                                        placeholder="Search airport..."
                                        label="Leaving From?"
                                        type="from"
                                        dropdownOpen={fromDropdownOpen}
                                        setDropdownOpen={setFromDropdownOpen}
                                        searchQuery={fromSearchQuery}
                                        setSearchQuery={setFromSearchQuery}
                                    />
                                </div>
                                <div className="flight-swap-btn" onClick={handleSwap} style={{ cursor: 'pointer' }}>
                                    <IoIosSwap />
                                </div>
                            </div>
                            <div className="col-lg-6 position-relative">
                                <div className="d-flex align-items-center position-relative">
                                    <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                                        <FaMapMarkerAlt size={20} />
                                    </div>
                                    <AirportDropdown
                                        value={formData.to}
                                        onChange={(value) => handleChange("to", value)}
                                        excludeCode={formData.from}
                                        placeholder="Search airport..."
                                        label="Going To?"
                                        type="to"
                                        dropdownOpen={toDropdownOpen}
                                        setDropdownOpen={setToDropdownOpen}
                                        searchQuery={toSearchQuery}
                                        setSearchQuery={setToSearchQuery}
                                    />
                                </div>

                            </div>
                        </div>
                    </div>
                    <div className="col-xl-7 col-lg-12 col-md-12 col-12">
                        <div className="row  gy-2 gx-lg-2 gx-3">
                            <div className="col-lg-5 position-relative">
                                <div className="d-flex align-items-center position-relative">
                                    <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                                        <FaCalendarAlt size={20} />
                                    </div>
                                    <div className="form-floating w-100">
                                        {isMobile ? (
                                            <input
                                                type="text"
                                                id="home-main-date"
                                                className="form-control hotel-date-range"
                                                style={{ paddingLeft: '40px', cursor: 'pointer', fontSize: '16px' }}
                                                placeholder=" "
                                                value={getMainDateDisplay() === 'Select date' || getMainDateDisplay() === 'Select dates' ? '' : getMainDateDisplay()}
                                                readOnly
                                                onClick={openMainMobileDateSheet}
                                            />
                                        ) : formData.flightType === "OneWay" ? (
                                            <DateInput
                                                variant="unstyled"
                                                id="floatingInput"
                                                className="form-control hotel-date-range"
                                                placeholder="Date"
                                                valueFormat="DD MMM YYYY"
                                                style={{ paddingLeft: '40px' }}
                                                value={formData.departureDate}
                                                onFocus={(e) => e.target.select()}
                                                onChange={(date) => handleChange("departureDate", date)}
                                                minDate={new Date()}
                                            />
                                        ) : (
                                            <DatePickerInput
                                                variant="unstyled"
                                                id="floatingInput"
                                                className="form-control hotel-date-range"
                                                placeholder="Dates"
                                                valueFormat="DD MMM YYYY"
                                                style={{ paddingLeft: '40px' }}
                                                value={formData.dateRange}
                                                onChange={(dates) => handleChange("dateRange", dates)}
                                                minDate={new Date()}
                                                numberOfColumns={breakPoint ? 1 : 2}
                                                type="range"
                                            />
                                        )}
                                        <label style={{ paddingLeft: '40px' }} htmlFor={isMobile ? 'home-main-date' : 'floatingInput'}>{formData.flightType === "OneWay" ? "Departure" : "Departure - Return"}</label>
                                    </div>
                                </div>
                            </div>
                            <div className="col-lg-4">
                                <div className="traveller ">
                                    <Popover
                                        width={300}
                                        opened={popoverOpened}
                                        onChange={setPopoverOpened}
                                        position="bottom"
                                        withArrow
                                        shadow="md"
                                        clickOutsideEvents={["mouseup", "touchend"]}
                                    >
                                        <Popover.Target>
                                            <div>
                                                <div className="d-flex align-items-center position-relative">
                                                    <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                                                        <IoMdPerson size={20} />
                                                    </div>
                                                    <div className="form-floating w-100">
                                                        <button id="floatingInput" style={{ paddingLeft: '40px' }} className="btn-sm flight-traveler-btn-size form-control text-start" onClick={() => setPopoverOpened((o) => !o)}>
                                                            {formData.adults + formData.children + formData.infants} traveller{formData.adults + formData.children + formData.infants !== 1 ? 's' : ''}, {formData.cabinClassTitle}
                                                        </button>
                                                        <label style={{ paddingLeft: '40px' }} htmlFor="floatingInput">Travellers, Cabin class</label>
                                                    </div>
                                                </div>
                                                {/* <div className="small flight-traveller-label mt-3 mt-md-0">Travelers, Cabin class</div>
                                <button className="btn-sm text-start" onClick={() => setPopoverOpened((o) => !o)}>
                                    {formData.adults + formData.children + formData.infants} traveler{formData.adults + formData.children + formData.infants !== 1 ? 's' : ''}, {formData.cabinClassTitle}
                                </button> */}
                                            </div>
                                        </Popover.Target>
                                        <Popover.Dropdown>
                                            <div className="p-2">
                                                <div>
                                                    <div className="e484bb5b7a mt-2">
                                                        <div className="c5aae0350e">
                                                            <label className="small " >
                                                                Adults
                                                            </label>
                                                        </div>
                                                        <div className="e301a14002">
                                                            <div className="e301a14002">
                                                                <button type="button" onClick={() => handleCountChange('adults', false)} className="adult-modal-btn" disabled={!canDecreaseTraveler('adults')}>
                                                                    <FaMinus />
                                                                </button>
                                                                <span className="mx-2" aria-hidden="true">
                                                                    {formData.adults}
                                                                </span>
                                                                <button type="button" onClick={() => handleCountChange('adults', true)} className="adult-modal-btn" disabled={!canIncreaseTraveler('adults')}>
                                                                    <FaPlus />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="e484bb5b7a mt-2">
                                                        <div className="c5aae0350e">
                                                            <label className="small " >
                                                                Children
                                                            </label>
                                                        </div>
                                                        <div className="e301a14002">
                                                            <div className="e301a14002">
                                                                <button type="button" onClick={() => handleCountChange('children', false)} className="adult-modal-btn" disabled={!canDecreaseTraveler('children')}>
                                                                    <FaMinus />
                                                                </button>
                                                                <span className="mx-2" aria-hidden="true">
                                                                    {formData.children}
                                                                </span>
                                                                <button type="button" onClick={() => handleCountChange('children', true)} className="adult-modal-btn" disabled={!canIncreaseTraveler('children')}>
                                                                    <FaPlus />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="e484bb5b7a mt-2">
                                                        <div className="c5aae0350e">
                                                            <label className="small " >
                                                                Infant
                                                            </label>
                                                        </div>
                                                        <div className="e301a14002">
                                                            <div className="e301a14002">
                                                                <button type="button" onClick={() => handleCountChange('infants', false)} className="adult-modal-btn" disabled={!canDecreaseTraveler('infants')}>
                                                                    <FaMinus />
                                                                </button>
                                                                <span className="mx-2" aria-hidden="true">
                                                                    {formData.infants}
                                                                </span>
                                                                <button type="button" onClick={() => handleCountChange('infants', true)} className="adult-modal-btn" disabled={!canIncreaseTraveler('infants')}>
                                                                    <FaPlus />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <hr />
                                                    <p className="fw-bold small">Cabin Class</p>
                                                    <select onChange={(e) => handleChange("cabinClass", e.target.value)} value={formData.cabinClassTitle} className="height-25 form-select">
                                                        {cabinClassOptions.map(option => (
                                                            <option key={option.value} value={option.title}>{option.title}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <button onClick={() => setPopoverOpened(false)} type="button" className="btn mt-3 w-100 btn-outline-success">Done</button>
                                            </div>
                                        </Popover.Dropdown>
                                    </Popover>
                                </div>
                            </div>
                            <div className="col-lg-3">
                                <button className="btn btn-success search-btn-styling-home bg-color w-100 h-100" onClick={handleSearch}>
                                    Search
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )
            }

            {renderMobileDateSheet()}
        </div >
    );
}
