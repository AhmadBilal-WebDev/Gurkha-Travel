"use client";
import { useCallback, useEffect } from "react";
import { createContext, useContext, useState, useMemo } from "react";
const TransferListContext = createContext();
import { ConvertPrice } from "@/components/Currency/ConvertPrice";
import { useCurrency } from "@/util/currency";

export function TransferListProvider({ children, transfers }) {
    const [convertedTransfers, setConvertedTransfers] = useState([]);
    const [search, setSearch] = useState(null);
    const { currency, rates } = useCurrency();
    
    // Filter states
    const [vehicleCategory, setVehicleCategory] = useState([]);
    const [transmissionType, setTransmissionType] = useState([]);
    const [passengerCapacity, setPassengerCapacity] = useState([]);
    const [luggageCapacity, setLuggageCapacity] = useState([]);
    const [sort, setSort] = useState("recommended");
    
    // Price range states
    const [minPrice, setMinPrice] = useState(0);
    const [maxPrice, setMaxPrice] = useState(0);
    const [resetPrice, setResetPrice] = useState(0);
    const [priceRange, setPriceRange] = useState([0, 0]);
    
    // Infinite scroll pagination
    const [visibleCount, setVisibleCount] = useState(10);
    const itemsPerPage = 10;
    
    // Available options
    const [vehicleNames, setVehicleNames] = useState([]);
    const [availableCategories, setAvailableCategories] = useState([]);
    const [availableTransmissions, setAvailableTransmissions] = useState([]);

    // Convert transfers prices to selected currency
    useEffect(() => {
        if (transfers && transfers.length > 0) {
            const transferListNew = transfers.map((item) => {
                const { newcurrency, newprice } = ConvertPrice(item.fare,item.currency, currency,rates);
                return {
                    ...item,
                    convertedCurrency: newcurrency,
                    convertedPrice: newprice,
                };
            });

            // Set price range
            const prices = transferListNew
                .map((t) => Number(t?.convertedPrice))
                .filter((price) => Number.isFinite(price));
            const min = prices.length ? Math.min(...prices) : 0;
            const max = prices.length ? Math.max(...prices) : 0;
            setMinPrice(min);
            setMaxPrice(max);
            setPriceRange([min, max]);

            // Extract unique values for filters
            const vehicleNames = [...new Set(transferListNew.map((t) => t.vehicle_details?.name))];
            const categories = [...new Set(transferListNew.map((t) => t.vehiclecategory?.name))];
            const transmissions = [
              ...new Set(
                transferListNew
                  .map((t) => t.vehicle_details?.transmission_type)
                  .filter(Boolean)
              ),
            ];

            setVehicleNames(vehicleNames);
            setAvailableCategories(categories);
            setAvailableTransmissions(transmissions);
            setConvertedTransfers(transferListNew);
        } else {
            setConvertedTransfers([]);
        }
    }, [transfers, rates, currency]);

    const resetFilters = () => {
        setSearch(null);
        setVehicleCategory([]);
        setTransmissionType([]);
        setPassengerCapacity([]);
        setLuggageCapacity([]);
        setSort("recommended");
        setPriceRange([minPrice, maxPrice]);
        setResetPrice(resetPrice + 1);
        setVisibleCount(itemsPerPage);
    };

    const applyTransferFilters = (
        transferList,
        {
            search: searchOverride,
            priceRange: priceOverride,
            vehicleCategory: categoryOverride,
            transmissionType: transmissionOverride,
            passengerCapacity: passengerOverride,
            luggageCapacity: luggageOverride,
        } = {}
    ) => {
        const activeSearch = searchOverride !== undefined ? searchOverride : search;
        const activePrice = priceOverride ?? priceRange;
        const activeCategory = categoryOverride ?? vehicleCategory;
        const activeTransmission = transmissionOverride ?? transmissionType;
        const activePassenger = passengerOverride ?? passengerCapacity;
        const activeLuggage = luggageOverride ?? luggageCapacity;

        let result = [...transferList];

        if (activeSearch !== null && activeSearch !== '') {
            result = result.filter((t) =>
                t.vehicle_details?.name?.toLowerCase().includes(String(activeSearch).toLowerCase())
            );
        }

        result = result.filter(
            (t) => {
                const price = Number(t.convertedPrice);
                return price >= Number(activePrice[0]) && price <= Number(activePrice[1]);
            }
        );

        if (activeCategory.length > 0) {
            result = result.filter((t) =>
                activeCategory.includes(t.vehiclecategory?.name)
            );
        }

        if (activeTransmission.length > 0) {
            result = result.filter((t) =>
                activeTransmission.includes(t.vehicle_details?.transmission_type)
            );
        }

        if (activePassenger.length > 0) {
            result = result.filter((t) => {
                const capacity = t.vehicle_details?.passenger_capacity;
                return activePassenger.some((range) => {
                    if (range === '1-4') return capacity >= 1 && capacity <= 4;
                    if (range === '5-7') return capacity >= 5 && capacity <= 7;
                    if (range === '8-12') return capacity >= 8 && capacity <= 12;
                    if (range === '12+') return capacity > 12;
                    return false;
                });
            });
        }

        if (activeLuggage.length > 0) {
            result = result.filter((t) => {
                const capacity = t.vehicle_details?.luggage_capacity;
                return activeLuggage.some((range) => {
                    if (range === '1-2') return capacity >= 1 && capacity <= 2;
                    if (range === '3-4') return capacity >= 3 && capacity <= 4;
                    if (range === '5-6') return capacity >= 5 && capacity <= 6;
                    if (range === '6+') return capacity > 6;
                    return false;
                });
            });
        }

        return result;
    };

    const matchesPassengerRange = (capacity, range) => {
        if (range === '1-4') return capacity >= 1 && capacity <= 4;
        if (range === '5-7') return capacity >= 5 && capacity <= 7;
        if (range === '8-12') return capacity >= 8 && capacity <= 12;
        if (range === '12+') return capacity > 12;
        return false;
    };

    const matchesLuggageRange = (capacity, range) => {
        if (range === '1-2') return capacity >= 1 && capacity <= 2;
        if (range === '3-4') return capacity >= 3 && capacity <= 4;
        if (range === '5-6') return capacity >= 5 && capacity <= 6;
        if (range === '6+') return capacity > 6;
        return false;
    };

    const getTransferFilterCounts = useCallback(
        (draft = {}) => {
            const categoryBase = applyTransferFilters(convertedTransfers, {
                ...draft,
                vehicleCategory: [],
            });
            const passengerBase = applyTransferFilters(convertedTransfers, {
                ...draft,
                passengerCapacity: [],
            });
            const luggageBase = applyTransferFilters(convertedTransfers, {
                ...draft,
                luggageCapacity: [],
            });
            const transmissionBase = applyTransferFilters(convertedTransfers, {
                ...draft,
                transmissionType: [],
            });

            const vehicleCategory = {};
            availableCategories.forEach((category) => {
                vehicleCategory[category] = categoryBase.filter(
                    (item) => item.vehiclecategory?.name === category
                ).length;
            });

            const passengerCapacity = {
                '1-4': 0,
                '5-7': 0,
                '8-12': 0,
                '12+': 0,
            };
            passengerBase.forEach((item) => {
                const capacity = Number(item.vehicle_details?.passenger_capacity);
                Object.keys(passengerCapacity).forEach((range) => {
                    if (matchesPassengerRange(capacity, range)) passengerCapacity[range] += 1;
                });
            });

            const luggageCapacity = {
                '1-2': 0,
                '3-4': 0,
                '5-6': 0,
                '6+': 0,
            };
            luggageBase.forEach((item) => {
                const capacity = Number(item.vehicle_details?.luggage_capacity);
                Object.keys(luggageCapacity).forEach((range) => {
                    if (matchesLuggageRange(capacity, range)) luggageCapacity[range] += 1;
                });
            });

            const transmissionType = {};
            availableTransmissions.forEach((type) => {
                transmissionType[type] = transmissionBase.filter(
                    (item) => item.vehicle_details?.transmission_type === type
                ).length;
            });

            return {
                vehicleCategory,
                passengerCapacity,
                luggageCapacity,
                transmissionType,
            };
        },
        [convertedTransfers, availableCategories, availableTransmissions, search, priceRange, vehicleCategory, transmissionType, passengerCapacity, luggageCapacity]
    );

    const filterCounts = useMemo(
        () => getTransferFilterCounts(),
        [getTransferFilterCounts]
    );

    const countMatchingTransfers = useCallback(
        (draft = {}) => applyTransferFilters(convertedTransfers, draft).length,
        [
            convertedTransfers,
            search,
            priceRange,
            vehicleCategory,
            transmissionType,
            passengerCapacity,
            luggageCapacity,
            minPrice,
            maxPrice,
        ]
    );

    const filteredTransfers = useMemo(() => {
        const result = applyTransferFilters(convertedTransfers);

        if (sort === "price-asc") result.sort((a, b) => a?.convertedPrice - b?.convertedPrice);
        if (sort === "price-desc") result.sort((a, b) => b?.convertedPrice - a?.convertedPrice);

        return result;
    }, [convertedTransfers, search, priceRange, vehicleCategory, transmissionType, passengerCapacity, luggageCapacity, sort]);

    // Reset visible window whenever filters / results change
    useEffect(() => {
        setVisibleCount(itemsPerPage);
    }, [filteredTransfers, itemsPerPage]);

    const paginatedTransfers = useMemo(() => {
        return filteredTransfers.slice(0, visibleCount);
    }, [filteredTransfers, visibleCount]);

    const hasMore = visibleCount < filteredTransfers.length;

    const loadMore = () => {
        setVisibleCount((prev) => Math.min(prev + itemsPerPage, filteredTransfers.length));
    };

    return (
        <TransferListContext.Provider
            value={{
                transfers: paginatedTransfers,
                totalTransfers: filteredTransfers.length,
                setSearch,
                setPriceRange,
                setVehicleCategory,
                setTransmissionType,
                setPassengerCapacity,
                setLuggageCapacity,
                setSort,
                hasMore,
                loadMore,
                itemsPerPage,
                minPrice,
                maxPrice,
                sort,
                vehicleCategory,
                transmissionType,
                passengerCapacity,
                luggageCapacity,
                search,
                priceRange,
                vehicleNames,
                availableCategories,
                availableTransmissions,
                resetPrice,
                resetFilters,
                countMatchingTransfers,
                filterCounts,
                getTransferFilterCounts,
            }}
        >
            {children}
        </TransferListContext.Provider>
    );
}

export function useTransferList() {
    return useContext(TransferListContext);
}
