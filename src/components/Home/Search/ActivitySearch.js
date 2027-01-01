'use client'
import React, { useEffect, useLayoutEffect, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { DateInput } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import moment from "moment";
import { FaCalendarAlt, FaSearch, FaMapMarkerAlt } from "react-icons/fa";
import styles from "@/components/Activities/Listing/Activities.module.css";
import MobileDateSheet from "./MobileDateSheet";
import MobileActivityLocationSelector from "./MobileActivityLocationSelector";
import { fetchPlaceDetails, fetchPlacesAutocomplete } from '@/util/placesApi';

const slugifyCity = (name) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');

const parseCountryFromSecondary = (secondaryText) => {
  if (!secondaryText) return '';
  const parts = secondaryText.split(',');
  return parts[parts.length - 1].trim();
};

const countryFromAddressComponents = (components = []) => {
  const country = components.find((c) => c.types?.includes('country'));
  return country?.long_name || '';
};

function SuggestionThumbnail({ label, photoUrl }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className={styles.suggestionThumbnailWrap}>
      <div className={styles.suggestionThumbnailFallback}>
        {label ? label.charAt(0) : <FaMapMarkerAlt size={16} />}
      </div>
      {photoUrl && !failed && (
        <img
          src={photoUrl}
          alt={label}
          className={`${styles.suggestionThumbnail} ${styles.suggestionThumbnailLoaded} ${loaded ? styles.suggestionThumbnailVisible : ''}`}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
};

export default function ActivitySearch() {
  const router = useRouter();
  const [formData, setFormData] = useState({ name: null, date: null });
  const [destinations, setDestinations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [googlePredictions, setGooglePredictions] = useState([]);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileDateOpen, setMobileDateOpen] = useState(false);
  const [mobileLocationOpen, setMobileLocationOpen] = useState(false);
  const mobileMinDate = React.useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const searchRef = useRef(null);
  const dropdownRef = useRef(null);
  const searchTimeout = useRef(null);
  const latestQueryRef = useRef('');

  const isActivelyTyping = searchQuery.trim() && searchQuery !== selectedLocation?.label;

  // Direct DOM updates — avoids React re-render lag while scrolling
  const syncDropdownPosition = useCallback(() => {
    const el = dropdownRef.current;
    const anchor = searchRef.current;
    if (!el || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.max(rect.width, 280);
    const left = Math.min(rect.left, window.innerWidth - width - 8);
    el.style.top = `${rect.bottom + 8}px`;
    el.style.left = `${Math.max(8, left)}px`;
    el.style.width = `${width}px`;
  }, []);

  useEffect(() => {
    setIsMounted(true);
    setIsMobile(window.innerWidth <= 768);
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useLayoutEffect(() => {
    if (!showSearchDropdown || isMobile) return;
    syncDropdownPosition();
  }, [showSearchDropdown, isMobile, syncDropdownPosition, searchQuery, googlePredictions, destinations, selectedLocation]);

  useEffect(() => {
    if (!showSearchDropdown || isMobile) return;

    let rafId = 0;
    const onScrollOrResize = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        syncDropdownPosition();
      });
    };

    window.addEventListener('resize', onScrollOrResize);
    // capture + passive: nested scroll containers, no React re-render lag
    window.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [showSearchDropdown, isMobile, syncDropdownPosition]);

  const handleDateChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      date: value,
    }))
  }

  const handleSearchSelect = (destination) => {
    setSearchQuery(destination.label);
    setSelectedLocation(destination);
    setFormData((prev) => ({
      ...prev,
      name: destination.label,
    }))
    setShowSearchDropdown(false);
    setMobileLocationOpen(false);
    setGooglePredictions([]);
  }

  const searchGooglePlaces = useCallback(async (query) => {
    if (!query || query.length < 2) {
      setGooglePredictions([]);
      return;
    }

    latestQueryRef.current = query;
    setIsGoogleLoading(true);

    try {
      const data = await fetchPlacesAutocomplete(query, { types: '(regions)' });
      if (latestQueryRef.current !== query) return;

      if (data.status === 'OK' && data.predictions?.length) {
        setGooglePredictions(data.predictions.slice(0, 5));
      } else {
        setGooglePredictions([]);
      }
    } catch (error) {
      console.error('Error fetching places:', error);
      if (latestQueryRef.current === query) {
        setGooglePredictions([]);
      }
    } finally {
      if (latestQueryRef.current === query) {
        setIsGoogleLoading(false);
      }
    }
  }, []);

  const handleGoogleSelect = async (prediction) => {
    const mainText = prediction.structured_formatting?.main_text || prediction.description;
    const secondaryText = prediction.structured_formatting?.secondary_text || '';
    let country = parseCountryFromSecondary(secondaryText) || secondaryText;

    try {
      const data = await fetchPlaceDetails(prediction.place_id);
      if (data.status === 'OK' && data.result) {
        const fromDetails = countryFromAddressComponents(data.result.address_components);
        if (fromDetails) country = fromDetails;
      }
    } catch (error) {
      console.error('Error fetching place details:', error);
    }

    const matched = destinations.find(
      (d) => d.label.toLowerCase() === mainText.toLowerCase()
    );

    handleSearchSelect({
      id: prediction.place_id,
      value: matched?.value || slugifyCity(mainText),
      label: mainText,
      country,
      source: 'google',
      placeId: prediction.place_id,
    });
  };

  const handleSearchInputChange = (e) => {
    const value = e.target.value;
    setSearchQuery(value);
    if (selectedLocation && value !== selectedLocation.label) {
      setSelectedLocation(null);
      setFormData((prev) => ({ ...prev, name: null }));
    }
    if (isMobile) {
      setMobileLocationOpen(true);
    } else {
      setShowSearchDropdown(true);
    }
  };

  useEffect(() => {
    if (isMobile) return;
    const handleClickOutside = (event) => {
      const inSearch = searchRef.current?.contains(event.target);
      const inDropdown = dropdownRef.current?.contains(event.target);
      if (!inSearch && !inDropdown) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMobile]);

  useEffect(() => {
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }

    if (isActivelyTyping) {
      searchTimeout.current = setTimeout(() => {
        searchGooglePlaces(searchQuery);
      }, 150);
    } else {
      setGooglePredictions([]);
      setIsGoogleLoading(false);
    }

    return () => {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }
    };
  }, [searchQuery, isActivelyTyping, searchGooglePlaces]);

  useEffect(() => {
    GetDestinations();
  }, []);

  const GetDestinations = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/activities/destinations`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );
      const data = await response.json();
      if (data.Success === true) {
        const NewList = data.Content.destinations
          .filter(item => item.city !== null)
          .map(item => ({
            id: item.id,
            value: item.city_slug,
            label: item.city,
            country: item.country,
            source: 'api',
          }));

        const uniqueList = [
          ...new Map(NewList.map((item) => [item.value, item])).values(),
        ];
        setDestinations(uniqueList);
      }
    } catch (error) {
      console.error('Error fetching destinations:', error);
      setDestinations([]);
    }
  }

  const filteredDestinations = isActivelyTyping
    ? destinations.filter(destination =>
      destination.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (destination.country && destination.country.toLowerCase().includes(searchQuery.toLowerCase()))
    )
    : destinations;

  const hasGoogleResults = isActivelyTyping && googlePredictions.length > 0;
  const hasLocalResults = filteredDestinations.length > 0;
  const showNoResults = isActivelyTyping && !isGoogleLoading && !hasGoogleResults && !hasLocalResults;

  const HandleSubmit = () => {
    if (formData.name === null) {
      notifications.show({
        title: 'Error',
        message: 'Please select a city',
        color: 'red',
      });
      return;
    }
    if (formData.date === null) {
      notifications.show({
        title: 'Error',
        message: 'Please select a date',
        color: 'red',
      });
      return;
    }
    const queryParams = new URLSearchParams();
    queryParams.append('city', formData.name);
    queryParams.append('date', moment(formData.date).format('YYYY-MM-DD'));
    if (selectedLocation?.country) {
      queryParams.append('country', selectedLocation.country);
    }
    router.push(`/activities?${queryParams.toString()}`);
  }

  const renderDestinationItem = (destination, isSelected = false) => {
    if (selectedLocation && !isSelected && selectedLocation.value === destination.value) return null;

    return (
      <li
        key={`${destination.source || 'api'}-${destination.value}`}
        className={`${styles.suggestionItem} ${isSelected ? styles.selectedItem : ''}`}
        onClick={() => handleSearchSelect(destination)}
      >
        <SuggestionThumbnail label={destination.label} photoUrl={destination.photoUrl} />
        <div className={styles.suggestionContent}>
          <span className={styles.suggestionTitle}>{destination.label}</span>
          <span className={styles.suggestionCategory}>{destination.country}</span>
        </div>
        {isSelected && <span className={styles.selectedBadge}>Selected</span>}
      </li>
    );
  };

  return (
    <div>
      <div className="row ">
        <div className="col-md-4 my-1">
          <div className="d-flex align-items-center position-relative">
            <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
              <FaSearch size={18} />
            </div>
            <div className={`form-floating w-100 ${styles.searchInputWrapper}`} ref={searchRef}>
              <input
                type="text"
                className="form-control hotel-date-range"
                id="floatingInput"
                placeholder="Search destinations, cities..."
                value={searchQuery}
                autoComplete="off"
                readOnly={isMobile}
                onChange={isMobile ? undefined : handleSearchInputChange}
                onFocus={() => {
                  if (isMobile) {
                    setMobileLocationOpen(true);
                  } else {
                    setShowSearchDropdown(true);
                  }
                }}
                onClick={() => {
                  if (isMobile) setMobileLocationOpen(true);
                }}
                style={{
                  paddingLeft: '40px',
                  paddingRight: selectedLocation ? '40px' : '12px',
                  cursor: isMobile ? 'pointer' : undefined,
                  fontSize: isMobile ? '16px' : undefined,
                }}
              />
              <label style={{ paddingLeft: '40px' }} htmlFor="floatingInput">Location?</label>
              {selectedLocation && (
                <button
                  className={styles.clearButton}
                  onClick={() => {
                    setSelectedLocation(null);
                    setSearchQuery('');
                    setFormData((prev) => ({ ...prev, name: null }));
                    setGooglePredictions([]);
                  }}
                  title="Clear selection"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
          <MobileActivityLocationSelector
            isOpen={isMobile && mobileLocationOpen}
            onClose={() => setMobileLocationOpen(false)}
            searchQuery={searchQuery}
            onSearchChange={handleSearchInputChange}
            onClearSearch={() => {
              setSearchQuery('');
              setSelectedLocation(null);
              setFormData((prev) => ({ ...prev, name: null }));
              setGooglePredictions([]);
            }}
            selectedLocation={selectedLocation}
            localDestinations={filteredDestinations}
            googlePredictions={googlePredictions}
            isGoogleLoading={isGoogleLoading}
            onSelectLocal={handleSearchSelect}
            onSelectGoogle={handleGoogleSelect}
          />
        </div>
        <div className="col-md-4 my-1">
          <div className="d-flex align-items-center position-relative">
            <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
              <FaCalendarAlt size={20} />
            </div>
            <div className="form-floating w-100">
              {isMobile ? (
                <input
                  type="text"
                  id="activity-mobile-date"
                  className="form-control hotel-date-range"
                  style={{ paddingLeft: '40px', cursor: 'pointer', fontSize: '16px' }}
                  placeholder=" "
                  readOnly
                  value={formData.date ? moment(formData.date).format('DD MMM YYYY') : ''}
                  onClick={() => setMobileDateOpen(true)}
                />
              ) : (
                <DateInput
                  variant="unstyled" id="floatingInput"
                  onChange={handleDateChange}
                  value={formData.date}
                  onFocus={(e) => e.target.select()}
                  className="form-control hotel-date-range"
                  placeholder="Select Date"
                  style={{ paddingLeft: '40px' }}
                  minDate={mobileMinDate}
                />
              )}
              <label style={{ paddingLeft: '40px' }} htmlFor={isMobile ? 'activity-mobile-date' : 'floatingInput'}>Date</label>
            </div>
          </div>
          <MobileDateSheet
            isOpen={mobileDateOpen}
            onClose={() => setMobileDateOpen(false)}
            mode="single"
            value={formData.date}
            minDate={mobileMinDate}
            startLabel="Date"
            subtitle="Select your activity date"
            onApply={({ value }) => handleDateChange(value)}
          />
        </div>
        <div className="col-md-4 my-1 pt-md-0">
          <button className="btn btn-success cursor-pointer search-btn-styling-home bg-color w-100 h-100" onClick={HandleSubmit}>
            Search
          </button>
        </div>
      </div>
      {isMounted && !isMobile && showSearchDropdown && createPortal(
        <div
          ref={dropdownRef}
          className={`${styles.searchDropdownPortal} activity-search-dropdown`}
        >
          <div className={styles.searchDropdownHeader}>
            <span>
              {selectedLocation && !isActivelyTyping
                ? 'Selected Location'
                : isActivelyTyping
                  ? (isGoogleLoading ? 'Searching...' : 'Search Results')
                  : 'Popular Destinations'}
            </span>
          </div>
          <ul className={styles.suggestionsList}>
            {selectedLocation && !isActivelyTyping && (
              <>
                {renderDestinationItem(selectedLocation, true)}
                {hasLocalResults && (
                  <div className={styles.divider}>
                    <span>Other Destinations</span>
                  </div>
                )}
              </>
            )}

            {isActivelyTyping && hasLocalResults && (
              <>
                <li className={styles.searchSectionLabel}>Our Destinations</li>
                {filteredDestinations.map((destination) =>
                  renderDestinationItem(destination)
                )}
              </>
            )}

            {hasGoogleResults && (
              <>
                <li className={styles.searchSectionLabel}>
                  {isGoogleLoading ? '...' : ''}
                </li>
                {googlePredictions.map((prediction) => {
                  const mainText = prediction.structured_formatting?.main_text || prediction.description;
                  const secondaryText = prediction.structured_formatting?.secondary_text || '';

                  return (
                    <li
                      key={prediction.place_id}
                      className={styles.suggestionItem}
                      onClick={() => handleGoogleSelect(prediction)}
                    >
                      <SuggestionThumbnail label={mainText} />
                      <div className={styles.suggestionContent}>
                        <span className={styles.suggestionTitle}>{mainText}</span>
                        <span className={styles.suggestionCategory}>{secondaryText}</span>
                      </div>
                    </li>
                  );
                })}
              </>
            )}

            {isActivelyTyping && !hasLocalResults && isGoogleLoading && !hasGoogleResults && (
              <li className={styles.loadingSuggestions}>Searching locations...</li>
            )}

            {showNoResults && (
              <div className={styles.noResults}>
                <p>No destinations found for &quot;{searchQuery}&quot;</p>
                <small>Try a different city or country name</small>
              </div>
            )}

            {!isActivelyTyping && filteredDestinations.map((destination) =>
              renderDestinationItem(destination)
            )}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
}
