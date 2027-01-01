'use client'
import React, { useState, useEffect, useRef, useMemo } from 'react';
import Autocomplete from "react-google-autocomplete";
import { notifications } from '@mantine/notifications';
import { MdMap } from 'react-icons/md';
import styles from './LocationPicker.module.css';
import { useGoogleMapsKey } from '@/contexts/GoogleMapsKeyContext';
import {
    buildCityBoundsLiteral,
    placeBelongsToCity,
} from '@/util/transferLocationRestrict';

export default function LocationPicker({ 
    label, 
    value, 
    onChange, 
    error, 
    placeholder,
    onOpenMap,
    required = true,
    name,
    /** Original search city — autocomplete is limited to this city */
    restrictCity = '',
    restrictLat = null,
    restrictLng = null,
}) {
    const { mapsApiKey } = useGoogleMapsKey();
    const [locationDetails, setLocationDetails] = useState({
        address: value || '',
        lat: null,
        lng: null
    });
    const selectedDisplayNameRef = useRef(null);

    useEffect(() => {
        if (value !== locationDetails.address) {
            setLocationDetails(prev => ({
                ...prev,
                address: value || ''
            }));
        }
    }, [value]);

    const autocompleteOptions = useMemo(() => {
        const options = {
            types: ["geocode", "establishment"],
            fields: [
                "name",
                "formatted_address",
                "geometry.location",
                "place_id",
                "address_components",
                "types",
            ],
        };

        const bounds = buildCityBoundsLiteral(restrictLat, restrictLng);
        if (bounds) {
            options.bounds = bounds;
            options.strictBounds = true;
            options.location = { lat: restrictLat, lng: restrictLng };
            options.radius = 45000;
        }

        return options;
    }, [restrictLat, restrictLng]);

    const handlePlaceSelected = (place, inputEl) => {
        if (!place || (!place.name && !place.formatted_address)) return;

        if (restrictCity && !placeBelongsToCity(place, restrictCity)) {
            notifications.show({
                title: 'Location not allowed',
                message: `Please select a location within ${restrictCity} only.`,
                color: 'red',
                autoClose: 3500,
            });
            if (inputEl) {
                inputEl.value = locationDetails.address || '';
            }
            return;
        }

        const address = place.name || place.formatted_address;
        const lat = place.geometry?.location?.lat();
        const lng = place.geometry?.location?.lng();

        const details = {
            address,
            lat,
            lng,
            placeId: place.place_id,
            formattedAddress: place.formatted_address || address,
        };

        selectedDisplayNameRef.current = address;
        if (inputEl) {
            inputEl.value = address;
        }

        setLocationDetails(details);
        onChange(details);
    };

    const handleInputChange = (e) => {
        const newAddress = e.target.value;
        const lockedName = selectedDisplayNameRef.current;

        if (lockedName && newAddress !== lockedName) {
            e.target.value = lockedName;
            selectedDisplayNameRef.current = null;
            return;
        }

        selectedDisplayNameRef.current = null;

        setLocationDetails(prev => ({
            ...prev,
            address: newAddress
        }));
        
        onChange({
            address: newAddress,
            lat: locationDetails.lat,
            lng: locationDetails.lng
        });
    };

    return (
        <div className={styles.root}>
            <label className={styles.label}>
                {label}{required && <span className={styles.required}>*</span>}
            </label>
            
            <div className={`${styles.control} ${error ? styles.controlError : ""}`}>
                <div className={styles.inputWrap}>
                    <Autocomplete
                        key={`loc-${name}-${restrictCity || 'any'}-${restrictLat || 0}-${restrictLng || 0}`}
                        apiKey={mapsApiKey}
                        placeholder={
                            placeholder ||
                            (restrictCity ? `Search in ${restrictCity}…` : 'Enter location')
                        }
                        className={styles.input}
                        name={name}
                        value={locationDetails.address}
                        onChange={handleInputChange}
                        onPlaceSelected={handlePlaceSelected}
                        options={autocompleteOptions}
                    />
                </div>

                <button
                    type="button"
                    className={styles.mapBtn}
                    onClick={() => onOpenMap(name, locationDetails)}
                    title="Select location from map"
                    aria-label={`Select ${label || 'location'} from map`}
                >
                    <MdMap size={20} />
                </button>
            </div>
            {error && <p className={styles.error}>{error}</p>}
        </div>
    );
}
