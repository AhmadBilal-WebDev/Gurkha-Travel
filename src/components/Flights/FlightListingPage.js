'use client'
import React, { useEffect, useState, useRef } from 'react'
import FlightCard from '@/components/Flights/FlightCard';
import SortOption from '@/components/Flights/Filters/SortOption';
import DepartureTimes from '@/components/Flights/Filters/DepartureTimes';
import JourneyDuration from '@/components/Flights/Filters/JourneyDuration';
import AirlineFilter from '@/components/Flights/Filters/AirlineFilter';
import BaggageFilter from '@/components/Flights/Filters/BaggageFilter';
import CancellationFilter from '@/components/Flights/Filters/CancellationFilter';
import ResetFilter from '@/components/Flights/Filters/ResetFilter';
import LayoverTime from './Filters/Layovertime';
import Stops from '@/components/Flights/Filters/Stops';
import MobileFilterSheet, {
    MobileFilterTrigger,
    getActiveFlightFilterCount,
} from '@/components/Flights/Filters/MobileFilterSheet';
import { useSearchParams } from 'next/navigation';
import FlightListingFullLoader from '@/components/Loader/FlightListingFullLoader';
import { FlightProvider, useFlightList } from '@/components/Flights/FlightListingContext';
import FlightListingPaginations from '@/components/Flights/FlightListingPaginations';
import FlightModifySearch from '@/components/Flights/FlightModifySearch';
import { PackageModeBanner } from '../Store/PackageModeHelper';
import { FiFilter } from 'react-icons/fi';
import '@/components/Flights/Filters/FlightFilters.css';

function MobileFlightFilters({ stuck = false }) {
    const [filtersOpen, setFiltersOpen] = useState(false);
    const filterState = useFlightList();
    const activeCount = getActiveFlightFilterCount(filterState);

    return (
        <>
            <MobileFilterTrigger
                stuck={stuck}
                activeCount={activeCount}
                showSort={false}
                onOpenFilters={() => setFiltersOpen(true)}
            />
            <MobileFilterSheet opened={filtersOpen} onClose={() => setFiltersOpen(false)} />
        </>
    );
}

export default function FlightListingPage() {
    const searchParams = useSearchParams();
    const [flightList, setFlightList] = useState([]);
    const [isDesktop, setIsDesktop] = useState(false);
    const [showModifySearch, setShowModifySearch] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isFilterStuck, setIsFilterStuck] = useState(false);
    const filterSentinelRef = useRef(null);
    useEffect(() => {
        async function getFlights() {
            setIsLoading(true);
            setFlightList([]);
            const airTripType = searchParams.get('AirTripType');
            // Build legs array for all flight types
            const legs = [];

            if (airTripType === 'MultiCity') {
                // Build multi-city request with legs array
                let index = 1;
                while (searchParams.get(`flight${index}_from`)) {
                    legs.push({
                        origin: searchParams.get(`flight${index}_from`),
                        destination: searchParams.get(`flight${index}_to`),
                        departure_date: searchParams.get(`flight${index}_date`)
                    });
                    index++;
                }
            } else if (airTripType === 'Return') {
                // Return trip - 2 legs
                legs.push({
                    origin: searchParams.get('DepartureCode'),
                    destination: searchParams.get('ArrivalCode'),
                    departure_date: searchParams.get('DepartureDate')
                });
                legs.push({
                    origin: searchParams.get('ArrivalCode'),
                    destination: searchParams.get('DepartureCode'),
                    departure_date: searchParams.get('ReturnDate')
                });
            } else {
                // One-way trip - 1 leg
                legs.push({
                    origin: searchParams.get('DepartureCode'),
                    destination: searchParams.get('ArrivalCode'),
                    departure_date: searchParams.get('DepartureDate')
                });
            }

            // Unified params for all flight types
            const params = {
                "legs": legs,
                "adult": Number(searchParams.get('adult')) || 1,
                "child": Number(searchParams.get('child')) || 0,
                "infant": Number(searchParams.get('infant')) || 0,
                "CabinType": searchParams.get('CabinType') || "Y",
                "MaxStopsQuantity": "All",
                "PricingSourceType": "All",
                "IsRefundable": false,
                "RequestOptions": "fifty",
                "NearByAirports": false,
                "AirTripType": airTripType,
                "Target": "Test",
                "ConversationId": "395923377895446"
            };
            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flights/search`,
                    {
                        method: 'POST',
                        // cache: 'no-store',
                        headers: {
                            'Content-Type': 'application/json',
                            // 'ngrok-skip-browser-warning': '69420',
                        },
                        body: JSON.stringify(params)
                    });
                const response = await res.json();
                setIsLoading(false)
                // console.log("Flight search response:", response);
                if (response.success) {
                    // Enrich flights so listing cards can group multi-city / return legs
                    // even when API omits search_criteria or uses alternate trip_type values
                    const flights = (response?.data?.flights || []).map((flight) => {
                        const existingCriteria = flight?.search_criteria || {}
                        const normalizedTripType =
                            airTripType === 'MultiCity'
                                ? 'multicity'
                                : airTripType === 'Return'
                                  ? 'return'
                                  : airTripType === 'OneWay'
                                    ? 'one_way'
                                    : flight?.trip_type

                        return {
                            ...flight,
                            trip_type: flight?.trip_type || normalizedTripType,
                            search_criteria: {
                                ...existingCriteria,
                                AirTripType:
                                    existingCriteria.AirTripType || airTripType || '',
                                legs:
                                    Array.isArray(existingCriteria.legs) &&
                                    existingCriteria.legs.length > 0
                                        ? existingCriteria.legs
                                        : legs,
                                adult: existingCriteria.adult ?? params.adult,
                                child: existingCriteria.child ?? params.child,
                                infant: existingCriteria.infant ?? params.infant,
                            },
                        }
                    })
                    setFlightList(flights)
                }
            } catch (error) {
                setIsLoading(false)
                console.log(error)
            }
        }
        getFlights();
        setShowModifySearch(false);
    }, [searchParams.toString()]);

    useEffect(() => {
        // Check screen size on mount and resize
        const checkScreenSize = () => {
            setIsDesktop(window.innerWidth >= 992);
        };

        checkScreenSize();
        window.addEventListener('resize', checkScreenSize);

        return () => window.removeEventListener('resize', checkScreenSize);
    }, []);

    useEffect(() => {
        const sentinel = filterSentinelRef.current;
        if (!sentinel || isLoading) return;

        let ticking = false;
        const updateStuck = () => {
            setIsFilterStuck(sentinel.getBoundingClientRect().bottom <= 0);
            ticking = false;
        };
        const onScroll = () => {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(updateStuck);
            }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        updateStuck();
        return () => window.removeEventListener('scroll', onScroll);
    }, [isLoading]);
    return (
        <div className="flight-listing-page">
            <PackageModeBanner serviceName="flight" />
            <FlightProvider key={searchParams.toString()} flights={flightList} infiniteScroll>
                <div className="flight-search-modify">
                    <div className="container-fluid flight-listing-shell px-3 px-xl-4">
                        <FlightModifySearch
                            showModifySearch={showModifySearch}
                            setShowModifySearch={setShowModifySearch}
                            isDesktop={isDesktop}
                        />
                    </div>
                </div>
                <div className="container-fluid flight-listing-shell px-3 px-xl-4">
                {isLoading ? (
                    <div className="flight-listing-results">
                        <FlightListingFullLoader />
                    </div>
                ) : (
                    <div className='flight-listing-results'>
                        <div ref={filterSentinelRef} className="filter-scroll-sentinel d-lg-none" aria-hidden="true" />
                        <MobileFlightFilters stuck={isFilterStuck} />
                        <div className='row g-3'>
                            <div className='col-lg-3 d-none d-lg-block'>
                                <div className='filter_box flight-filter-sidebar rounded-4'>
                                    <div className="flight-filter-sidebar__header">
                                        <FiFilter className="flight-filter-sidebar__icon" size={18} />
                                        <p className="flight-filter-sidebar__title">Filters</p>
                                    </div>
                                    <div className="flight-filter-sidebar__section">
                                        <Stops />
                                    </div>
                                    <div className="flight-filter-sidebar__section">
                                        <AirlineFilter />
                                    </div>
                                    <div className="flight-filter-sidebar__section">
                                        <BaggageFilter />
                                    </div>
                                    <div className="flight-filter-sidebar__section">
                                        <CancellationFilter />
                                    </div>
                                    <div className="flight-filter-sidebar__section">
                                        <DepartureTimes />
                                    </div>
                                    <div className="flight-filter-sidebar__section">
                                        <JourneyDuration />
                                    </div>
                                    <div className="flight-filter-sidebar__section">
                                        <LayoverTime />
                                    </div>
                                    <div className="flight-filter-sidebar__footer">
                                        <ResetFilter />
                                    </div>
                                </div>
                            </div>
                            <div className='col-lg-9 col-12'>
                                <SortOption />
                                <FlightCard />
                                <FlightListingPaginations />
                            </div>
                        </div>
                    </div>
                )}
                </div>
            </FlightProvider>
        </div>
    )
}
