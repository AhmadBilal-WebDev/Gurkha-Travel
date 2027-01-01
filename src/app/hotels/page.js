'use client'
import { useEffect, useRef, useState } from "react";
import { MdFilterListAlt } from "react-icons/md";
import SearchBar from '@/components/Hotels/HotelListing/Filters/SearchBar';
import HotelCard from '@/components/Hotels/HotelListing/HotelCard';
import PriceRange from '@/components/Hotels/HotelListing/Filters/PriceRange';
import SortOption from '@/components/Hotels/HotelListing/Filters/SortOption';
import StarFilter from '@/components/Hotels/HotelListing/Filters/StarFilter';
import MealType from '@/components/Hotels/HotelListing/Filters/MealType';
import PropertyTypeFilter from '@/components/Hotels/HotelListing/Filters/PropertyTypeFilter';
import DiscountFilter from '@/components/Hotels/HotelListing/Filters/DiscountFilter';
import GuestRatingFilter from '@/components/Hotels/HotelListing/Filters/GuestRatingFilter';
import DistanceFilter from '@/components/Hotels/HotelListing/Filters/DistanceFilter';
import ResetFilter from "@/components/Hotels/HotelListing/Filters/ResetFilter";
import MobileFilterSheet, {
    MobileFilterTrigger,
    getActiveHotelFilterCount,
} from '@/components/Hotels/HotelListing/Filters/MobileFilterSheet';
import { HotelListProvider, useHotelList } from '@/components/Hotels/HotelListing/HotelListingContext';
import HotelListingPaginations from '@/components/Hotels/HotelListing/HotelListingPaginations';
import HotelMap from '@/components/Hotels/HotelListing/HotelMap';
import { useSearchParams } from "next/navigation";
import HotelCardLoader from "@/components/Loader/HotelCardLoader";
import HotelModify from "@/components/Home/Search/ModifySearch/HotelModify";
import "@/components/Home/Search/ModifySearch/HotelModify.css";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { mergeHotels, streamHotelSearch } from "@/util/streamHotelSearch";
import { createHotelCoordinateFiller } from "@/util/fillHotelCoordinates";
import '@/components/Hotels/HotelListing/HotelCard.css';
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';
import { FiFilter } from "react-icons/fi";

function getSearchAdultsCount() {
    if (typeof window === 'undefined') return 0;
    try {
        const rooms = JSON.parse(localStorage.getItem('searchRoomSelection') || '[]');
        if (!Array.isArray(rooms)) return 0;
        return rooms.reduce((sum, room) => sum + Number(room?.adults || 0), 0);
    } catch {
        return 0;
    }
}

function MobileHotelFilters({ ready = true, onOpenMap }) {
    const [filtersOpen, setFiltersOpen] = useState(false);
    const filterState = useHotelList();
    const activeCount = getActiveHotelFilterCount(filterState);

    if (!ready && !onOpenMap) return null;

    return (
        <>
            <MobileFilterTrigger
                activeCount={activeCount}
                showFilters={ready}
                onOpenFilters={() => setFiltersOpen(true)}
                onOpenMap={onOpenMap}
            />
            <MobileFilterSheet opened={filtersOpen} onClose={() => setFiltersOpen(false)} />
        </>
    );
}

function PropertiesFound({ hasResults, city, filtersReady = true, onOpenMap }) {
    const { totalHotels, sort, setSort } = useHotelList();
    const [adults, setAdults] = useState(0);

    useEffect(() => {
        setAdults(getSearchAdultsCount());
    }, [hasResults]);

    const mobileActions = (
        <MobileHotelFilters ready={filtersReady} onOpenMap={onOpenMap} />
    );

    if (!hasResults) return mobileActions;

    const hotelLabel = totalHotels === 1 ? 'hotel' : 'hotels';
    const adultsLabel = adults > 0
        ? `${adults} adult${adults !== 1 ? 's' : ''}`
        : 'your search';
    return (
        <div className="hotel-results-head">
            <div className="hotel-results-head__copy">
                <h2 className="hotel-results-head__title">
                    {totalHotels} {hotelLabel}{city ? ` in ${city}` : ''}
                </h2>
                <p className="hotel-results-head__subtitle">
                    Price per night for {adultsLabel}, VAT & taxes included
                </p>
            </div>

            {mobileActions}

            <div className="hotel-results-head__actions">
                <div className="hotel-results-head__tabs" role="tablist" aria-label="Sort hotels">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={sort === 'recommended'}
                        className={`hotel-results-head__tab${sort === 'recommended' ? ' is-active' : ''}`}
                        onClick={() => setSort('recommended')}
                    >
                        Recommended
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={sort === 'price-asc'}
                        className={`hotel-results-head__tab${sort === 'price-asc' ? ' is-active' : ''}`}
                        onClick={() => setSort('price-asc')}
                    >
                        Lowest Price
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={sort === 'price-desc'}
                        className={`hotel-results-head__tab${sort === 'price-desc' ? ' is-active' : ''}`}
                        onClick={() => setSort('price-desc')}
                    >
                        Highest Price
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function Page() {
    const [progress, setProgress] = useState(0);
    const [isDesktop, setIsDesktop] = useState(false);
    const mapRef = useRef(null);
    const searchParams = useSearchParams();
    const city = searchParams.get("city");
    const countryCode = searchParams.get("code");
    const currency = searchParams.get("currency");
    const check_in = searchParams.get("checkIn");
    const check_out = searchParams.get("checkOut");
    const clientNationality = searchParams.get("nationality");
    const lat = searchParams.get("lat");
    const long = searchParams.get("lng");
    const location = searchParams.get("location");
    const country = searchParams.get("country");
    const place = searchParams.get("place");
    const refreshKey = searchParams.get("r") || "";
    const rooms = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('searchRoomSelection')) || [] : [];
    const queryParams = { city, countryCode, currency, check_in, check_out, lat, long, rooms, location, country, clientNationality, refreshKey };
    const queryClient = useQueryClient();
    const hotelQueryKey = ['hotels', queryParams];
    const { data: hotelsList = [], isFetching } = useQuery({
        queryKey: hotelQueryKey,
        queryFn: ({ signal }) => fetchHotelsFn({ queryKey: hotelQueryKey, signal, queryClient }),
        enabled: !!city && !!check_in && !!check_out,
        refetchOnWindowFocus: false,
        refetchOnMount: 'always',
        gcTime: 1000 * 60 * 5,
        staleTime: 0,
    });

    const hasHotels = hotelsList.length > 0;
    const showInitialLoader = isFetching && !hasHotels;
    const isStreaming = isFetching && hasHotels;

    // useEffect(() => {
    //     console.log('Hotel list:', hotelsList);
    // }, [hotelsList]);

    useEffect(() => {
        // Check screen size on mount and resize
        const checkScreenSize = () => {
            setIsDesktop(window.innerWidth >= 768);
        };

        checkScreenSize();
        window.addEventListener('resize', checkScreenSize);

        return () => window.removeEventListener('resize', checkScreenSize);
    }, []);

    useEffect(() => {
        if (isFetching) {
            setProgress((prev) => (hasHotels ? Math.max(prev, 35) : 0));
            const interval = setInterval(() => {
                setProgress((prev) => {
                    const cap = hasHotels ? 95 : 90;
                    return prev < cap ? prev + (hasHotels ? 5 : 10) : prev;
                });
            }, 1500);
            return () => clearInterval(interval);
        }
        setProgress(100);
    }, [isFetching, hasHotels]);

    return (
        <div>
            <HotelListProvider
                key={searchParams.toString()}
                hotels={hotelsList}
                place={place}
                city={city}
                location={location}
            >
                {/* Desktop: always visible */}
                <div className="hotel-search-modify d-none d-md-block">
                    <div className="container">
                        <div className="hotel-search-modify__card">
                            <div className="hotel-search-modify__body">
                                <HotelModify />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Mobile: summary card, modify opens search modal */}
                <div className='d-block d-md-none hotel-mobile-search'>
                    <div className="container">
                        <HotelModify mobileCompact />
                    </div>
                </div>

                <div className='container mt-2 mb-5'>
                    <div className='row'>
                        <div className='col-md-3 col-sm-12 col-12'>
                            {/* Desktop: Sidebar Filters */}
                            <div className='filter_box hotel-filter-sidebar rounded-4 d-none d-md-block'>
                                <div className="hotel-filter-sidebar__header">
                                    <FiFilter className="hotel-filter-sidebar__icon" size={18} />
                                    <p className="hotel-filter-sidebar__title">Filters</p>
                                </div>
                                <div className="hotel-filter-sidebar__section">
                                    <SearchBar />
                                </div>
                                <div className="hotel-filter-sidebar__section">
                                    <PriceRange />
                                </div>
                                <div className="hotel-filter-sidebar__section">
                                    <StarFilter />
                                </div>
                                <GuestRatingFilter wrapSection />
                                <div className="hotel-filter-sidebar__section">
                                    <MealType />
                                </div>
                                <PropertyTypeFilter wrapSection />
                                <DiscountFilter wrapSection />
                                <DistanceFilter wrapSection />
                                {/* <div className="hotel-filter-sidebar__section">
                                    <SortOption />
                                </div> */}
                                <div className="hotel-filter-sidebar__footer">
                                    <ResetFilter />
                                </div>
                            </div>
                        </div>
                        <div className='col-md-9 col-sm-12 col-12'>
                            {/* {isFetching && (
                                <div className="hotel-search-loader mb-3">
                                    <div className="hotel-search-loader__header">
                                        <div className="hotel-search-loader__spinner" role="status" aria-label="Loading">
                                            <span className="visually-hidden">Loading...</span>
                                        </div>
                                        <div className="hotel-search-loader__text">
                                            <p className="hotel-search-loader__title">
                                                {isStreaming ? 'Finding more stays for you' : 'Searching hotels'}
                                            </p>
                                            <p className="hotel-search-loader__subtitle">
                                                {isStreaming
                                                    ? 'Looking for the best matches nearby…'
                                                    : 'Looking for the best matches nearby…'}
                                            </p>
                                        </div>
                                        <span className="hotel-search-loader__percent">{progress}%</span>
                                    </div>
                                    <div className="hotel-search-loader__track">
                                        <div
                                            className="hotel-search-loader__bar"
                                            role="progressbar"
                                            aria-valuenow={progress}
                                            aria-valuemin="0"
                                            aria-valuemax="100"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                </div>
                            )} */}
                            {showInitialLoader && <HotelCardLoader />}
                            {!showInitialLoader && (
                                <PropertiesFound
                                    hasResults={hasHotels}
                                    city={city || location}
                                    filtersReady={!isFetching}
                                    onOpenMap={hasHotels ? () => mapRef.current?.openMap() : undefined}
                                />
                            )}
                            {hasHotels && (
                                <HotelMap
                                    ref={mapRef}
                                    hotels={hotelsList}
                                    lat={lat}
                                    long={long}
                                    location={location || city}
                                />
                            )}
                            <HotelCard isLoading={showInitialLoader} />
                            <HotelListingPaginations />
                        </div>
                    </div>
                </div>
            </HotelListProvider>
        </div>
    )
}

async function fetchHotelsFn({ queryKey, signal, queryClient }) {
    const [, params] = queryKey;
    const {
        city,
        countryCode,
        currency,
        check_in,
        check_out,
        lat,
        long,
        rooms,
        location,
        country,
        clientNationality,
    } = params;

    const searchData = {
        city,
        countryCode,
        currency,
        check_in,
        check_out,
        lat,
        long,
        location,
        country,
        clientNationality,
    };
    localStorage.setItem('HotelSearchData', JSON.stringify(searchData));

    // Clear previous results so UI starts fresh for this search
    queryClient.setQueryData(queryKey, []);

    const request = {
        checkIn: check_in,
        checkOut: check_out,
        destination: {
            city,
            latitude: lat,
            longitude: long,
            countryCode,
            clientNationality,
        },
        currency,
        rooms,
    };

    // Missing lat/lng → Places geocode in background; listing is not blocked
    const fillMissingCoordinates = createHotelCoordinateFiller({
        queryClient,
        queryKey,
        city,
        country,
        signal,
    });

    try {
        const hotels = await streamHotelSearch({
            request,
            signal,
            onProvider: ({ hotels: chunk }) => {
                if (!chunk?.length) return;
                queryClient.setQueryData(queryKey, (prev = []) => mergeHotels(prev, chunk));
                fillMissingCoordinates(chunk);
            },
        });
        return hotels;
    } catch (err) {
        if (err?.name === 'AbortError') throw err;
        throw new Error(err?.message || 'Failed to fetch hotels');
    }
}
