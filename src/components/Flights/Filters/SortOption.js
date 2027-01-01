'use client'
import React, { useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import moment from 'moment'
import {
    useFlightList,
    getMaxLegDuration,
    buildRecommendedScores,
    compareRecommended,
} from '../FlightListingContext'
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { AirportList } from '@/util/AirportList';
import styles from './SortOption.module.css';

function getCityName(code) {
    const airportCode = String(code || '').trim().toUpperCase();
    if (!airportCode) return '';
    const airport = AirportList.find((item) => item.airportCode === airportCode);
    return airport?.cityName || airportCode;
}

function getHeaderCopy(searchParams, totalFlights, allCount) {
    const tripType = searchParams.get('AirTripType');
    const tripLabel =
        tripType === 'Return' ? 'Return' : tripType === 'MultiCity' ? 'Multi-city' : 'One way';

    let fromCode = searchParams.get('DepartureCode');
    let toCode = searchParams.get('ArrivalCode');
    let dateValue = searchParams.get('DepartureDate');

    if (tripType === 'MultiCity') {
        fromCode = searchParams.get('flight1_from');
        toCode = searchParams.get('flight1_to');
        let index = 1;
        while (searchParams.get(`flight${index + 1}_from`)) index += 1;
        toCode = searchParams.get(`flight${index}_to`) || toCode;
        dateValue = searchParams.get('flight1_date');
    }

    const fromCity = getCityName(fromCode);
    const toCity = getCityName(toCode);
    const flightWord = totalFlights === 1 ? 'flight' : 'flights';
    const isFiltered = totalFlights !== allCount;

    let title = `${totalFlights} ${flightWord}`;
    if (fromCity && toCity) title = `${totalFlights} ${flightWord} from ${fromCity} to ${toCity}`;
    else if (fromCity) title = `${totalFlights} ${flightWord} from ${fromCity}`;

    if (totalFlights === 0) {
        title = fromCity && toCity
            ? `No flights from ${fromCity} to ${toCity}`
            : 'No flights match your filters';
    } else if (isFiltered) {
        title = fromCity && toCity
            ? `Showing ${totalFlights} of ${allCount} flights from ${fromCity} to ${toCity}`
            : `Showing ${totalFlights} of ${allCount} flights`;
    }

    const adults = Number(searchParams.get('adult')) || 0;
    const children = Number(searchParams.get('child')) || 0;
    const infants = Number(searchParams.get('infant')) || 0;
    const priceLabel = children + infants > 0 ? 'price per passenger, taxes included' : 'price per adult, taxes included';
    const dateLabel = dateValue ? moment(dateValue).format('ddd D MMM') : '';
    const subtitle = [tripLabel, dateLabel, priceLabel].filter(Boolean).join(' · ');

    return { title, subtitle };
}

export default function SortOption() {
    const searchParams = useSearchParams();
    const { allFlights, filteredFlights, totalFlights, sort, setSort, setCurrentPage } = useFlightList();

    const prices = useMemo(() => {
        const priceSource = filteredFlights?.length ? filteredFlights : allFlights;
        if (!priceSource || priceSource.length === 0) {
            return { cheapest: 0, fastest: 0, recommended: 0 };
        }

        const getPrice = (flight) => parseFloat(flight?.pricing?.total_amount || 0);

        const cheapest = Math.min(...priceSource.map(getPrice));

        const fastestFlight = [...priceSource].sort(
            (a, b) => getMaxLegDuration(a) - getMaxLegDuration(b)
        )[0];
        const fastest = getPrice(fastestFlight);

        const recommendedScores = buildRecommendedScores(priceSource);
        const recommendedFlight = [...priceSource].sort((a, b) =>
            compareRecommended(a, b, recommendedScores)
        )[0];
        const recommended = getPrice(recommendedFlight);

        return { cheapest, fastest, recommended };
    }, [filteredFlights, allFlights]);

    const handleSortChange = (sortType) => {
        setSort(sortType);
        setCurrentPage(1);
    };

    const currency =
        filteredFlights?.[0]?.pricing?.currency ||
        allFlights?.[0]?.pricing?.currency ||
        'GBP';

    const { title, subtitle } = getHeaderCopy(
        searchParams,
        totalFlights,
        allFlights?.length || 0
    );

    const options = [
        { value: 'recommended', label: 'Best', price: prices.recommended },
        { value: 'price-asc', label: 'Cheapest', price: prices.cheapest },
        { value: 'duration-asc', label: 'Fastest', price: prices.fastest },
    ];

    return (
        <div className={styles.header}>
            <div className={styles.copy}>
                <h2 className={styles.title}>{title}</h2>
                <p className={styles.subtitle}>{subtitle}</p>
            </div>
            <div className={styles.sorts} role="tablist" aria-label="Sort flights">
                {options.map((option) => {
                    const active = sort === option.value;
                    return (
                        <button
                            key={option.value}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            className={`${styles.sortBtn}${active ? ` ${styles.sortBtnActive}` : ''}`}
                            onClick={() => handleSortChange(option.value)}
                        >
                            <span className={styles.sortLabel}>{option.label}</span>
                            <span className={styles.sortPrice}>
                                <PriceDisplay price={option.price} currency={currency} />
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    )
}
