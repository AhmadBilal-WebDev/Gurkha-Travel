'use client'
import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Checkbox, RangeSlider, Select } from "@mantine/core";
import { useSearchParams, useRouter } from "next/navigation";
import { DatePicker } from '@mantine/dates';
import moment from 'moment';
import PackageFilterLoader from '../Loader/PackageFilterLoader';
import { ConvertPrice } from '../Currency/ConvertPrice';
import { useCurrency } from '@/util/currency';
import { FiFilter } from "react-icons/fi";
import { IoArrowBack } from "react-icons/io5";
import { MdFilterListAlt } from "react-icons/md";
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';
import sheetStyles from '@/components/Hotels/HotelListing/Filters/MobileFilterSheet.module.css';
import './PackageFilter.css';

const STAR_OPTIONS = [
    { value: '5', label: '5 stars' },
    { value: '4', label: '4 stars' },
    { value: '3', label: '3 stars' },
    { value: '2', label: '2 stars' },
    { value: '1', label: '1 star' },
];

const formatPrice = (value) => {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return value ?? '';
    return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
};

export default function Filter() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const { currency, rates } = useCurrency();
    const [searchDate, setSearchDate] = useState(moment());
    const [flightFilter, setFlightFilter] = useState([]);
    const [durationFilter, setDurationFilter] = useState([]);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [portalReady, setPortalReady] = useState(false);
    // const [nameFilter, setNameFilter] = useState([]);
    const [priceRange, setPriceRange] = useState([0, 0]);
    const [minPrice, setMinPrice] = useState(0);
    const [maxPrice, setMaxPrice] = useState(0);
    const [apiMinPrice, setApiMinPrice] = useState(null);
    const [apiMaxPrice, setApiMaxPrice] = useState(null);
    const [apiCurrency, setApiCurrency] = useState('');
    const [displayCurrency, setDisplayCurrency] = useState('');
    const [selectedDurations, setSelectedDurations] = useState(null);
    const [selectedDepartures, setSelectedDepartures] = useState(null);
    const [selectedRating, setSelectedRating] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        setPortalReady(true);
    }, []);
    useEffect(() => {
        getFilters();
    }, [searchParams.get('date')]);
    useEffect(() => {
        const urlDate = searchParams.get('date');
        if (urlDate) setSearchDate(urlDate);

        const durationsFromURL = searchParams.get('duration');
        const departuresFromURL = searchParams.get('flight_departure');
        const ratingFromURL = searchParams.getAll('star_rating[]');
        if (durationsFromURL) setSelectedDurations(durationsFromURL);
        if (departuresFromURL) setSelectedDepartures(departuresFromURL);
        if (ratingFromURL) setSelectedRating(ratingFromURL);
    }, [searchParams]);
    useEffect(() => {
        if (!filtersOpen) return;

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
    }, [filtersOpen]);

    // Convert between API (actual) currency and user's display currency
    const convertToDisplay = (value) => {
        if (value == null || isNaN(value)) return 0;
        if (!apiCurrency || !currency || !rates?.[apiCurrency] || !rates?.[currency] || apiCurrency === currency) {
            return Number(value);
        }
        const { newprice } = ConvertPrice(value, apiCurrency, currency, rates);
        return Math.round(Number(newprice));
    };
    const convertToBase = (value) => {
        if (value == null || isNaN(value)) return 0;
        if (!apiCurrency || !currency || !rates?.[apiCurrency] || !rates?.[currency] || apiCurrency === currency) {
            return Number(value);
        }
        const { newprice } = ConvertPrice(value, currency, apiCurrency, rates);
        return Math.round(Number(newprice));
    };

    // Convert API prices (currency_code) into the user's selected currency once rates are ready
    useEffect(() => {
        if (apiMinPrice == null || apiMaxPrice == null || !apiCurrency) return;

        const { newcurrency, newprice: minConverted } = ConvertPrice(apiMinPrice, apiCurrency, currency, rates);
        const { newprice: maxConverted } = ConvertPrice(apiMaxPrice, apiCurrency, currency, rates);
        const minConvertedNum = Math.round(Number(minConverted));
        const maxConvertedNum = Math.round(Number(maxConverted));

        setDisplayCurrency(newcurrency || apiCurrency);
        setMinPrice(minConvertedNum - 2);
        setMaxPrice(maxConvertedNum);

        const minPriceFromURL = searchParams.get('min_price');
        const maxPriceFromURL = searchParams.get('max_price');
        if (minPriceFromURL && maxPriceFromURL) {
            // URL stores actual (API) prices — convert to display for the slider
            setPriceRange([
                convertToDisplay(Number(minPriceFromURL)),
                convertToDisplay(Number(maxPriceFromURL)),
            ]);
        } else {
            setPriceRange([minConvertedNum, maxConvertedNum]);
        }
    }, [apiMinPrice, apiMaxPrice, apiCurrency, currency, rates, searchParams]);
    async function getFilters() {

        setIsLoading(true);
        const urlDate = searchParams.get('date');
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/packages/filters?date=${urlDate}`, {
                cache: 'no-store',
                headers: {
                    'Content-Type': 'application/json',
                    // 'ngrok-skip-browser-warning': 'true' 
                }
            });
            const response = await res.json();
            setIsLoading(false)
            if (response.Success) {
                const ListDuration = response.Content.durations.map((item) => ({
                    value: String(item.days),
                    label: item.label,
                }));
                const ListDeparture = response.Content.flight_departures.map((item) => ({
                    value: item.departure,
                    label: item.departure,
                }));
                setFlightFilter(ListDeparture)
                setDurationFilter(ListDuration)
                const sourceCurrency = response.Content?.currency_code || '';
                const sourceMin = Number(response.Content?.price_range?.min_price) || 0;
                const sourceMax = Number(response.Content?.price_range?.max_price) || 0;
                setApiCurrency(sourceCurrency);
                setApiMinPrice(sourceMin);
                setApiMaxPrice(sourceMax);
                setDisplayCurrency(sourceCurrency);
                // setNameFilter(response.Content.package_names)
            }
        } catch (error) {
            setIsLoading(false)
            console.log(error)
        }
    }
    const handleDateChange = (date) => {
        const params = new URLSearchParams(searchParams);
        params.set('date', date);
        router.push(`?${decodeURIComponent(params.toString())}`, { scroll: false })
    }

    const handleDurationChange = (value) => {
        const params = new URLSearchParams(searchParams);
        if (value === null) {
            params.delete('duration');
        } else {
            params.set('duration', value);
        }
        router.push(`?${decodeURIComponent(params.toString())}`, { scroll: false })
        setSelectedDurations(value);
    };

    const handleDepartureChange = (departure) => {
        const params = new URLSearchParams(searchParams);
        if (departure === null) {
            params.delete('flight_departure');
        } else {
            params.set('flight_departure', departure);
        }
        router.push(`?${decodeURIComponent(params.toString())}`, { scroll: false })
        setSelectedDepartures(departure);
    };
    const handleRatingChange = (event) => {
        const value = event?.target?.value ?? event;
        const updated = selectedRating.includes(value)
            ? selectedRating.filter((d) => d !== value)
            : [...selectedRating, value];
        updateURL({ star_rating: updated })
        setSelectedRating(updated);
    };
    const handlePriceRangeChange = (value) => {
        setPriceRange(value);
    };
    const handlePriceRangeChangeEnd = (value) => {
        const params = new URLSearchParams(searchParams);
        // Submit actual (API) prices in URL so the API filters correctly
        params.set('min_price', convertToBase(value[0]));
        params.set('max_price', convertToBase(value[1]));
        router.push(`?${decodeURIComponent(params.toString())}`, { scroll: false });
    };
    const updateURL = (newParams) => {
        const params = new URLSearchParams(searchParams);

        Object.entries(newParams).forEach(([key, value]) => {
            params.delete(`${key}[]`);

            if (Array.isArray(value)) {
                value.forEach((v) => {
                    if (v) params.append(`${key}[]`, v);
                });
            } else if (value) {
                params.set(key, value);
            } else {
                params.delete(key);
            }
        });

        router.push(`?${decodeURIComponent(params.toString())}`, { scroll: false });
    };
    const handleResetFilters = () => {
        const params = new URLSearchParams(searchParams);

        // Keep only the date parameter, remove all other filters
        const dateParam = params.get('date');
        params.delete('duration');
        params.delete('flight_departure');
        params.delete('star_rating[]');
        params.delete('min_price');
        params.delete('max_price');

        // Reset state
        setSelectedDurations(null);
        setSelectedDepartures(null);
        setSelectedRating([]);
        setPriceRange([minPrice, maxPrice]);

        // Keep date and sort in URL if they exist
        const keepParams = new URLSearchParams();
        if (dateParam) keepParams.set('date', dateParam);
        const sortParam = params.get('sort');
        if (sortParam) keepParams.set('sort', sortParam);
        const refreshParam = params.get('r');
        if (refreshParam) keepParams.set('r', refreshParam);
        const newParams = keepParams.toString();
        router.push(newParams ? `?${newParams}` : '?', { scroll: false });
    };
    const isDateApplied = Boolean(searchParams.get('date'));
    const isPriceApplied = Boolean(searchParams.get('min_price') || searchParams.get('max_price'));
    const isRatingApplied = searchParams.getAll('star_rating[]').length > 0;
    const isDurationApplied = Boolean(searchParams.get('duration'));
    const isDepartureApplied = Boolean(searchParams.get('flight_departure'));
    const activeCount = [isDateApplied, isPriceApplied, isRatingApplied, isDurationApplied, isDepartureApplied]
        .filter(Boolean).length;

    const selectComboboxProps = {
        withinPortal: true,
        zIndex: 10060,
        position: 'bottom-start',
        transitionProps: { duration: 0 },
    };

    const renderFilterFields = (isMobile = false) => (
        <>
            <div className="hotel-filter-sidebar__section">
                <div className="hotel-filter">
                    <p className="hotel-filter-section__label">Date</p>
                    <div className="package-date-filter">
                        <DatePicker minDate={new Date()} value={searchDate} onChange={handleDateChange} />
                    </div>
                </div>
            </div>
            <div className="hotel-filter-sidebar__section">
                <div className="hotel-filter">
                    <p className="hotel-filter-section__label">Price</p>
                    <RangeSlider
                        className="hotel-filter-slider"
                        pushOnOverlap={false}
                        value={priceRange}
                        onChange={handlePriceRangeChange}
                        onChangeEnd={handlePriceRangeChangeEnd}
                        min={minPrice}
                        max={maxPrice}
                        color="#1a7a3c"
                        step={1}
                        label={null}
                    />
                    <div className="hotel-filter-price-ends">
                        <span>{displayCurrency} {formatPrice(priceRange[0])}</span>
                        <span>{displayCurrency} {formatPrice(priceRange[1])}</span>
                    </div>
                </div>
            </div>
            <div className="hotel-filter-sidebar__section">
                <div className="hotel-filter">
                    <p className="hotel-filter-section__label">Stars</p>
                    <div className="hotel-filter-checkbox-group">
                        {STAR_OPTIONS.map((option) => (
                            <Checkbox
                                key={option.value}
                                onChange={handleRatingChange}
                                checked={selectedRating.includes(option.value)}
                                className="hotel-filter-checkbox"
                                value={option.value}
                                label={option.label}
                            />
                        ))}
                    </div>
                </div>
            </div>
            <div className="hotel-filter-sidebar__section">
                <div className="hotel-filter">
                    <p className="hotel-filter-section__label">Duration</p>
                    <Select
                        searchable
                        clearable="true"
                        data={durationFilter}
                        value={selectedDurations}
                        onChange={handleDurationChange}
                        placeholder="Select Duration"
                        withScrollArea={false}
                        maxDropdownHeight={160}
                        styles={isMobile ? { input: { fontSize: 16 } } : undefined}
                        comboboxProps={isMobile ? selectComboboxProps : undefined}
                    />
                </div>
            </div>
            <div className="hotel-filter-sidebar__section">
                <div className="hotel-filter">
                    <p className="hotel-filter-section__label">Departure From</p>
                    <Select
                        searchable
                        clearable="true"
                        data={flightFilter}
                        value={selectedDepartures}
                        onChange={handleDepartureChange}
                        placeholder="Select Departure From"
                        withScrollArea={false}
                        maxDropdownHeight={160}
                        styles={isMobile ? { input: { fontSize: 16 } } : undefined}
                        comboboxProps={isMobile ? selectComboboxProps : undefined}
                    />
                </div>
            </div>
        </>
    );

    return (
        <div className="package-filter-ui">
            <div className={`${sheetStyles.triggerBar} d-md-none`}>
                <button
                    type="button"
                    className={`${sheetStyles.triggerBtn}${activeCount > 0 ? ` ${sheetStyles.triggerBtnActive}` : ''}`}
                    onClick={() => setFiltersOpen(true)}
                >
                    <MdFilterListAlt size={14} aria-hidden />
                    Filters
                    {activeCount > 0 ? <span className={sheetStyles.triggerBadge}>{activeCount}</span> : null}
                </button>
            </div>

            <div className="filter_box hotel-filter-sidebar rounded-4 d-none d-md-block">
                <div className="hotel-filter-sidebar__header">
                    <FiFilter className="hotel-filter-sidebar__icon" size={18} />
                    <p className="hotel-filter-sidebar__title">Filters</p>
                </div>
                {isLoading ? (
                    <PackageFilterLoader />
                ) : (
                    <>
                        {renderFilterFields(false)}
                        <div className="hotel-filter-sidebar__footer">
                            <div className="hotel-filter-reset">
                                <button type="button" onClick={handleResetFilters} className="hotel-filter-reset__btn">
                                    Reset filters
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {filtersOpen && portalReady ? createPortal(
                <>
                    <div className={sheetStyles.mask} onClick={() => setFiltersOpen(false)} aria-hidden="true" />
                    <div className={`${sheetStyles.sheet} package-filter-sheet`} role="dialog" aria-modal="true" aria-label="Filter Packages">
                        <div className={sheetStyles.header}>
                            <button type="button" className={sheetStyles.headerBtn} onClick={() => setFiltersOpen(false)} aria-label="Close filters">
                                <IoArrowBack size={18} />
                            </button>
                            <h3 className={sheetStyles.headerTitle}>Filter Packages</h3>
                            <button type="button" className={`${sheetStyles.headerBtn} ${sheetStyles.headerBtnReset}`} onClick={handleResetFilters}>
                                Reset
                            </button>
                        </div>

                        <div className={sheetStyles.body}>
                            {isLoading ? (
                                <PackageFilterLoader />
                            ) : (
                                renderFilterFields(true)
                            )}
                        </div>

                        <div className={sheetStyles.footer}>
                            <button type="button" className={sheetStyles.resetBtn} onClick={handleResetFilters}>
                                Reset
                            </button>
                            <button type="button" className={sheetStyles.applyBtn} onClick={() => setFiltersOpen(false)}>
                                Apply Filters
                            </button>
                        </div>
                    </div>
                </>,
                document.body
            ) : null}
        </div>
    )
}
