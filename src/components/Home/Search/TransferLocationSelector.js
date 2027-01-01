'use client'
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Popover } from "@mantine/core";
import { notifications } from '@mantine/notifications';
import { FaMapMarkerAlt, FaTimes, FaSearch, FaGlobeAmericas, FaCheck } from 'react-icons/fa';
import styles from './HotelLocationSelector.module.css';
import MobileTransferLocationSelector from './MobileTransferLocationSelector';
import { fetchPlaceDetails, fetchPlacesAutocomplete } from '@/util/placesApi';

export default function TransferLocationSelector({
    value,
    onChange,
    onPlaceSelected,
    detailLoader,
    isMobile,
    label = "Location",
    placeholder = "Enter location",
    inputName = "transferLocation",
    listingUI = false,
    fieldLabel = "",
}) {
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [recentSearches, setRecentSearches] = useState([]);
    const [predictions, setPredictions] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [mobileModalOpen, setMobileModalOpen] = useState(false);
    // Only set when user actually picks a place — not when typed text matches a result
    const [selectedPlaceId, setSelectedPlaceId] = useState(null);
    const inputRef = useRef(null);
    const searchTimeout = useRef(null);

    // Popular destinations for transfers
    const popularDestinations = [
        { name: 'Jeddah Airport', country: 'Saudi Arabia', icon: '✈️', placeId: 'ChIJm0kSHuldwxURNFByRg7r-Dg' },
        { name: 'Makkah', country: 'Saudi Arabia', icon: '🕋', placeId: 'ChIJqVPl4WdmwxURkq3mVvmZ8Ak' },
        { name: 'Madinah', country: 'Saudi Arabia', icon: '🕌', placeId: 'ChIJ4VIcbGeDxhURFEz7tq5z4Vc' },
        { name: 'Dubai Airport', country: 'United Arab Emirates', icon: '✈️', placeId: 'ChIJvRKfbfVDXz4R-9nf8tN1RRA' },
        { name: 'Riyadh Airport', country: 'Saudi Arabia', icon: '✈️', placeId: 'ChIJp5PeVdaEXz4R9Y4gvUdI5zE' },
        { name: 'Istanbul Airport', country: 'Turkey', icon: '✈️', placeId: 'ChIJ_UnBV0CzyhQRWh5tDp-0PrQ' },
    ];

    // Load recent searches from localStorage
    useEffect(() => {
        const savedRecent = localStorage.getItem(`recentTransferSearches_${inputName}`);
        if (savedRecent) {
            setRecentSearches(JSON.parse(savedRecent));
        }
    }, [inputName]);

    // Clear selection highlight if input is cleared externally
    useEffect(() => {
        if (!value) {
            setSelectedPlaceId(null);
        }
    }, [value]);

    // Recent list: highlight current destination (e.g. modify search) without treating typed text as a pick
    const isRecentLocationSelected = useCallback((location) => {
        if (selectedPlaceId && location.placeId === selectedPlaceId) return true;
        if (!searchQuery && value && location.name === value) return true;
        return false;
    }, [selectedPlaceId, searchQuery, value]);

    // Search results: only highlight after an explicit click (never by typed spelling)
    const isPredictionSelected = useCallback((prediction) => {
        return !!(selectedPlaceId && prediction.place_id === selectedPlaceId);
    }, [selectedPlaceId]);

    // Search Google Places API via REST
    const searchPlaces = useCallback(async (query) => {
        if (!query || query.length < 2) {
            setPredictions([]);
            return;
        }

        setIsLoading(true);

        try {
            const data = await fetchPlacesAutocomplete(query);
            setIsLoading(false);

            if (data.status === 'OK' && data.predictions) {
                setPredictions(data.predictions.slice(0, 8)); // Limit to 8 results
            } else {
                setPredictions([]);
            }
        } catch (error) {
            console.error('Error fetching places:', error);
            setIsLoading(false);
            setPredictions([]);
        }
    }, []);

    // Debounced search
    useEffect(() => {
        if (searchTimeout.current) {
            clearTimeout(searchTimeout.current);
        }

        if (searchQuery) {
            searchTimeout.current = setTimeout(() => {
                searchPlaces(searchQuery);
            }, 300);
        } else {
            setPredictions([]);
        }

        return () => {
            if (searchTimeout.current) {
                clearTimeout(searchTimeout.current);
            }
        };
    }, [searchQuery, searchPlaces]);

    // Search for location and get fresh Place ID
    const searchAndGetPlaceId = useCallback(async (locationName) => {
        try {
            const data = await fetchPlacesAutocomplete(locationName);

            if (data.status === 'OK' && data.predictions && data.predictions.length > 0) {
                // Get the first (best) match
                const firstMatch = data.predictions[0];
                return firstMatch.place_id;
            } else {
                console.error('No results found for:', locationName);
                notifications.show({
                    title: 'Location Not Found',
                    message: 'Could not find this location. Please search again.',
                    color: 'orange',
                });
                return null;
            }
        } catch (error) {
            console.error('Error searching for place:', error);
            return null;
        }
    }, []);

    // Persist lat/lng on a recent entry once place details resolve
    const updateRecentSearchWithDetails = useCallback((locationName, details) => {
        const storageKey = `recentTransferSearches_${inputName}`;
        const recent = JSON.parse(localStorage.getItem(storageKey) || '[]');
        const index = recent.findIndex((item) => item.name === locationName);

        if (index === -1) return;

        recent[index] = {
            ...recent[index],
            lat: details.lat,
            lng: details.lng,
            city: details.city || recent[index].city,
            country: details.country || recent[index].country,
            placeId: details.placeId || recent[index].placeId,
        };
        setRecentSearches(recent);
        localStorage.setItem(storageKey, JSON.stringify(recent));
    }, [inputName]);

    // Get place details via REST API
    const getPlaceDetails = useCallback(async (placeId, displayName = null) => {
        if (!placeId) {
            console.warn('No placeId provided to getPlaceDetails');
            return false;
        }
        detailLoader?.(true);
        try {
            const data = await fetchPlaceDetails(placeId);

            if (data.status === 'OK' && data.result) {
                const place = data.result;
                const placeWithDisplayName = {
                    ...place,
                    displayName: displayName || place.name
                };
                onPlaceSelected(placeWithDisplayName);

                if (displayName) {
                    const lat = place.geometry?.location?.lat;
                    const lng = place.geometry?.location?.lng;
                    let city = '';
                    let country = '';

                    place.address_components?.forEach((component) => {
                        if (component.types.includes('locality')) {
                            city = component.long_name;
                        } else if (component.types.includes('postal_town') && !city) {
                            city = component.long_name;
                        }
                        if (component.types.includes('country')) {
                            country = component.long_name;
                        }
                    });

                    if (lat != null && lng != null) {
                        updateRecentSearchWithDetails(displayName, {
                            lat,
                            lng,
                            city,
                            country,
                            placeId,
                        });
                    }
                }
                return true;
            }

            console.error('Place details API error:', data.status, data.error_message);
            notifications.show({
                title: 'Location Error',
                message: 'Could not load location details. Please try searching again.',
                color: 'red',
            });
            return false;
        } catch (error) {
            console.error('Error fetching place details:', error);
            notifications.show({
                title: 'Location Error',
                message: 'Could not load location details. Please try searching again.',
                color: 'red',
            });
            return false;
        } finally {
            detailLoader?.(false);
        }
    }, [onPlaceSelected, detailLoader, updateRecentSearchWithDetails]);

    // Add to recent searches (merge/update existing by name so lat/lng can be filled later)
    const addToRecentSearches = (location) => {
        if (!location.name) return;

        const filtered = recentSearches.filter((item) => item.name !== location.name);
        const existing = recentSearches.find((item) => item.name === location.name);
        const merged = {
            ...existing,
            ...location,
            // Prefer newly provided coords; keep prior ones if the new pick has none yet
            lat: location.lat ?? existing?.lat ?? null,
            lng: location.lng ?? existing?.lng ?? null,
            city: location.city || existing?.city || '',
            country: location.country || existing?.country || '',
            placeId: location.placeId || existing?.placeId || null,
        };
        const newList = [merged, ...filtered].slice(0, 5);

        setRecentSearches(newList);
        localStorage.setItem(`recentTransferSearches_${inputName}`, JSON.stringify(newList));
    };

    const buildPlaceFromStoredLocation = (location) => ({
        geometry: {
            location: {
                lat: location.lat,
                lng: location.lng,
            },
        },
        place_id: location.placeId || '',
        address_components: [
            ...(location.city
                ? [{ types: ['locality'], long_name: location.city }]
                : []),
            ...(location.country
                ? [{ types: ['country'], long_name: location.country }]
                : []),
        ],
        displayName: location.name,
        formatted_address: location.country
            ? `${location.name}, ${location.country}`
            : location.name,
        name: location.name,
    });

    const hasValidCoords = (location) => {
        const lat = Number(location?.lat);
        const lng = Number(location?.lng);
        return Number.isFinite(lat) && Number.isFinite(lng);
    };

    // Resolve coords for recent/popular: prefer stored lat/lng, then placeId, then name lookup
    const resolveLocationDetails = async (location) => {
        if (hasValidCoords(location)) {
            onPlaceSelected(buildPlaceFromStoredLocation(location));
            return;
        }

        detailLoader?.(true);
        try {
            let placeId = location.placeId || null;
            if (!placeId) {
                placeId = await searchAndGetPlaceId(location.name);
            }
            if (placeId) {
                setSelectedPlaceId(placeId);
                // getPlaceDetails manages detailLoader itself
                await getPlaceDetails(placeId, location.name);
            } else {
                detailLoader?.(false);
            }
        } catch (error) {
            detailLoader?.(false);
            console.error('Error resolving location details:', error);
        }
    };

    const handlePredictionSelect = (prediction) => {
        const mainText = prediction.structured_formatting?.main_text || '';
        const secondaryText = prediction.structured_formatting?.secondary_text || '';

        if (inputRef.current) {
            inputRef.current.value = mainText;
            onChange({ target: { value: mainText } });
        }

        // Save to recent searches
        const locationData = {
            name: mainText,
            country: secondaryText,
            icon: '📍',
            placeId: prediction.place_id
        };
        addToRecentSearches(locationData);

        // Get place details with display name
        getPlaceDetails(prediction.place_id, mainText);

        setSelectedPlaceId(prediction.place_id);
        setDropdownOpen(false);
        setSearchQuery('');
        setPredictions([]);
    };

    const handleLocationSelect = (location) => {
        // Update input field immediately for instant feedback
        if (inputRef.current) {
            inputRef.current.value = location.name;
            onChange({ target: { value: location.name } });
        }

        setSelectedPlaceId(location.placeId || null);
        // Close dropdown immediately
        setDropdownOpen(false);
        setSearchQuery('');
        setPredictions([]);

        addToRecentSearches(location);
        resolveLocationDetails(location);
    };

    const handleClear = (e) => {
        e.stopPropagation();
        if (inputRef.current) {
            inputRef.current.value = '';
            onChange({ target: { value: '' } });
        }
        setSelectedPlaceId(null);
        setSearchQuery('');
        setPredictions([]);
        setMobileModalOpen(false);
    };

    const handleDropdownOpen = () => {
        setDropdownOpen(true);
    };

    const handleInputChange = (e) => {
        const nextValue = e.target.value;
        setSearchQuery(nextValue);
        // Typing means the previous pick is no longer the active selection
        setSelectedPlaceId(null);
        onChange(e);
        if (!dropdownOpen) {
            setDropdownOpen(true);
        }
    };

    // Handle mobile selection
    const handleMobileSelect = (selection) => {
        if (selection.type === 'prediction') {
            // Handle prediction selection
            if (inputRef.current) {
                inputRef.current.value = selection.mainText;
                onChange({ target: { value: selection.mainText } });
            }

            // Close modal immediately
            setMobileModalOpen(false);

            // Save to recent searches
            const locationData = {
                name: selection.mainText,
                country: selection.secondaryText,
                icon: '📍',
                placeId: selection.prediction.place_id
            };
            addToRecentSearches(locationData);
            setSelectedPlaceId(selection.prediction.place_id);

            // Get place details with display name in background
            getPlaceDetails(selection.prediction.place_id, selection.mainText);
        } else if (selection.type === 'recent' || selection.type === 'popular') {
            // Handle recent/popular selection
            const location = selection.location;

            if (inputRef.current) {
                inputRef.current.value = location.name;
                onChange({ target: { value: location.name } });
            }

            setSelectedPlaceId(location.placeId || null);
            // Close modal immediately
            setMobileModalOpen(false);

            addToRecentSearches(location);
            resolveLocationDetails(location);
        }
    };

    // Desktop view
    if (!isMobile) {
        return (
            <Popover
                opened={dropdownOpen}
                onChange={setDropdownOpen}
                position="bottom-start"
                width={listingUI ? 360 : "target"}
                shadow="md"
                offset={8}
                withinPortal={listingUI}
                zIndex={listingUI ? 10060 : undefined}
                clickOutsideEvents={["mouseup", "touchend"]}
                middlewares={{ flip: false, shift: false }}
            >
                <Popover.Target>
                    {listingUI ? (
                        <div className="transfer-modify-location">
                            <FaMapMarkerAlt className="transfer-modify-location__icon" aria-hidden="true" />
                            <div className="transfer-modify-location__text">
                                <label htmlFor={inputName} className="transfer-modify-location__label">
                                    {fieldLabel || label}
                                </label>
                                <input
                                    type="text"
                                    id={inputName}
                                    name={inputName}
                                    className="transfer-modify-location__input"
                                    placeholder={placeholder}
                                    value={value}
                                    onChange={handleInputChange}
                                    onFocus={(e) => {
                                        e.target.select();
                                        handleDropdownOpen();
                                    }}
                                    onClick={handleDropdownOpen}
                                    ref={inputRef}
                                    autoComplete="off"
                                />
                            </div>
                            {value && (
                                <button
                                    className="transfer-modify-location__clear"
                                    onClick={handleClear}
                                    type="button"
                                    aria-label="Clear selection"
                                >
                                    <FaTimes />
                                </button>
                            )}
                        </div>
                    ) : (
                    <div className="form-floating d-flex align-items-center w-100 position-relative">
                        <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                            <FaMapMarkerAlt size={20} />
                        </div>
                        <input
                            type="text"
                            id={inputName}
                            name={inputName}
                            className="form-control"
                            style={{ paddingLeft: '40px', paddingRight: value ? '40px' : '12px', cursor: 'text' }}
                            placeholder=" "
                            value={value}
                            onChange={handleInputChange}
                            onFocus={(e) => {
                                e.target.select();
                                handleDropdownOpen();
                            }}
                            onClick={handleDropdownOpen}
                            ref={inputRef}
                            autoComplete="off"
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
                        <label htmlFor={inputName} style={{ paddingLeft: '40px' }}>{placeholder}</label>
                    </div>
                    )}
                </Popover.Target>
                <Popover.Dropdown className={styles.customDropdown}>
                    <div className={styles.dropdownContent}>
                        {/* Search Results from Google API */}
                        {searchQuery && predictions.length > 0 && (
                            <div className={styles.section}>
                                <div className={styles.sectionHeader}>
                                    <FaSearch className={styles.sectionIcon} />
                                    Search Results
                                </div>
                                {predictions
                                    .sort((a, b) => {
                                        const isSelectedA = isPredictionSelected(a);
                                        const isSelectedB = isPredictionSelected(b);
                                        if (isSelectedA && !isSelectedB) return -1;
                                        if (!isSelectedA && isSelectedB) return 1;
                                        return 0;
                                    })
                                    .map((prediction) => {
                                    const mainText = prediction.structured_formatting?.main_text || prediction.description;
                                    const isSelected = isPredictionSelected(prediction);
                                    return (
                                        <div
                                            key={prediction.place_id}
                                            className={`${styles.locationOption} ${isSelected ? styles.selectedLocation : ''}`}
                                            onClick={() => handlePredictionSelect(prediction)}
                                        >
                                            <div className={styles.locationIconWrapper}>
                                                <FaMapMarkerAlt className={styles.locationIcon} />
                                            </div>
                                            <div className={styles.locationDetails}>
                                                <div className={styles.locationName}>
                                                    {mainText}
                                                </div>
                                                <div className={styles.locationCountry}>
                                                    {prediction.structured_formatting?.secondary_text || ''}
                                                </div>
                                            </div>
                                            {isSelected && (
                                                <div className={styles.checkIcon}>
                                                    <FaCheck />
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Loading State */}
                        {searchQuery && isLoading && (
                            <div className={styles.section}>
                                <div className='placeholder-glow p-2'>
                                    <span className="placeholder col-12 mb-1 rounded" style={{ height: '36px' }}></span>
                                    <span className="placeholder col-12 mb-1 rounded" style={{ height: '36px' }}></span>
                                    <span className="placeholder col-12 mb-1 rounded" style={{ height: '36px' }}></span>
                                    <span className="placeholder col-12 mb-1 rounded" style={{ height: '36px' }}></span>
                                </div>
                            </div>
                        )}

                        {/* No Results */}
                        {searchQuery && !isLoading && predictions.length === 0 && (
                            <div className={styles.section}>
                                <div className={styles.emptyState}>
                                    No locations found
                                </div>
                            </div>
                        )}

                        {/* Recent Searches - Only show when no search query */}
                        {!searchQuery && recentSearches.length > 0 && (
                            <div className={styles.section}>
                                <div className={styles.sectionHeader}>
                                    <FaSearch className={styles.sectionIcon} />
                                    Recent Searches
                                </div>
                                {recentSearches
                                    .sort((a, b) => {
                                        const isSelectedA = isRecentLocationSelected(a);
                                        const isSelectedB = isRecentLocationSelected(b);
                                        if (isSelectedA && !isSelectedB) return -1;
                                        if (!isSelectedA && isSelectedB) return 1;
                                        return 0;
                                    })
                                    .map((location, index) => {
                                    const isSelected = isRecentLocationSelected(location);
                                    return (
                                        <div
                                            key={`recent-${index}`}
                                            className={`${styles.locationOption} ${isSelected ? styles.selectedLocation : ''}`}
                                            onClick={() => handleLocationSelect(location)}
                                        >
                                            <div className={styles.locationIconWrapper}>
                                                <FaMapMarkerAlt className={styles.locationIcon} />
                                            </div>
                                            <div className={styles.locationDetails}>
                                                <div className={styles.locationName}>{location.name}</div>
                                                <div className={styles.locationCountry}>{location.country}</div>
                                            </div>
                                            {isSelected && (
                                                <div className={styles.checkIcon}>
                                                    <FaCheck />
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        {!searchQuery && recentSearches.length === 0 && (
                            <div className={styles.section}>
                                <div className={styles.emptyState}>
                                    <FaMapMarkerAlt size={32} style={{ opacity: 0.3, marginBottom: '8px' }} />
                                    <div>Start typing to search for locations</div>
                                </div>
                            </div>
                        )}
                        {/* Popular Destinations - Only show when no search query */}
                        {/* {!searchQuery && (
                            <div className={styles.section}>
                                <div className={styles.sectionHeader}>
                                    <FaGlobeAmericas className={styles.sectionIcon} />
                                    Popular Destinations
                                </div>
                                {popularDestinations.map((location, index) => (
                                    <div
                                        key={`popular-${index}`}
                                        className={styles.locationOption}
                                        onClick={() => handleLocationSelect(location)}
                                    >
                                        <div className={styles.locationIconWrapper}>
                                            <FaMapMarkerAlt className={styles.locationIcon} />
                                        </div>
                                        <div className={styles.locationDetails}>
                                            <div className={styles.locationName}>{location.name}</div>
                                            <div className={styles.locationCountry}>{location.country}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )} */}
                    </div>
                </Popover.Dropdown>
            </Popover>
        );
    }

    // Mobile view
    return (
        <>
            <div
                className="form-floating d-flex align-items-center w-100 position-relative"
                onClick={() => setMobileModalOpen(true)}
            >
                <div className="position-absolute" style={{ left: '12px', zIndex: 1, color: '#222020bb' }}>
                    <FaMapMarkerAlt size={20} />
                </div>
                <input
                    type="text"
                    id={inputName}
                    name={inputName}
                    className="form-control"
                    style={{ paddingLeft: '40px', paddingRight: value ? '40px' : '12px', cursor: 'pointer' }}
                    placeholder=" "
                    value={value}
                    onChange={handleInputChange}
                    ref={inputRef}
                    autoComplete="off"
                    readOnly
                />
                {value && (
                    <button
                        className={styles.clearButton}
                        onClick={(e) => {
                            e.stopPropagation();
                            handleClear(e);
                        }}
                        type="button"
                        aria-label="Clear selection"
                    >
                        <FaTimes />
                    </button>
                )}
                <label htmlFor={inputName} style={{ paddingLeft: '40px' }}>{placeholder}</label>
            </div>

            <MobileTransferLocationSelector
                isOpen={mobileModalOpen}
                onClose={() => setMobileModalOpen(false)}
                onSelect={handleMobileSelect}
                selectedValue={value}
                selectedPlaceId={selectedPlaceId}
                recentSearches={recentSearches}
                label={placeholder}
            />
        </>
    );
}
