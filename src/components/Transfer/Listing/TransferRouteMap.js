'use client';

import React, { useEffect, useState } from 'react';
import styles from './TransferRouteMap.module.css';
import { useGoogleMapsKey } from '@/contexts/GoogleMapsKeyContext';

export default function TransferRouteMap({ searchParams }) {
    const { mapsApiKey } = useGoogleMapsKey();
    const fromLat = searchParams?.pickupLatitude ?? searchParams?.fromLat;
    const fromLng = searchParams?.pickupLongitude ?? searchParams?.fromLng;
    const toLat = searchParams?.dropoffLatitude ?? searchParams?.toLat;
    const toLng = searchParams?.dropoffLongitude ?? searchParams?.toLng;

    const hasDropoff = Boolean(toLat && toLng);
    const hasCoords = hasDropoff
        ? Boolean(fromLat && fromLng && toLat && toLng)
        : Boolean(fromLat && fromLng);

    const mapSrc = mapsApiKey && hasCoords
        ? hasDropoff
            ? `https://www.google.com/maps/embed/v1/directions?key=${mapsApiKey}&origin=${fromLat},${fromLng}&destination=${toLat},${toLng}`
            : `https://www.google.com/maps/embed/v1/view?key=${mapsApiKey}&center=${fromLat},${fromLng}&zoom=14`
        : '';

    // null = checking, true = show map, false = hide map (error / unavailable)
    const [mapOk, setMapOk] = useState(null);

    useEffect(() => {
        if (!hasCoords || !mapsApiKey) {
            setMapOk(false);
            return;
        }

        let cancelled = false;
        setMapOk(null);

        const params = new URLSearchParams({
            fromLat: String(fromLat),
            fromLng: String(fromLng),
        });
        if (hasDropoff) {
            params.set('toLat', String(toLat));
            params.set('toLng', String(toLng));
        }

        (async () => {
            try {
                const res = await fetch(`/api/maps-embed-check?${params.toString()}`, {
                    cache: 'no-store',
                });
                const data = await res.json();
                if (!cancelled) setMapOk(Boolean(data?.ok));
            } catch {
                if (!cancelled) setMapOk(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [hasCoords, hasDropoff, mapsApiKey, fromLat, fromLng, toLat, toLng]);

    const showMap = mapOk === true && Boolean(mapSrc);

    if (!showMap) return null;

    return (
        <div className={styles.wrapper}>
            <div className={styles.mapCard}>
                <iframe
                    src={mapSrc}
                    title="Transfer route map"
                    className={styles.mapFrame}
                    loading="lazy"
                    allowFullScreen
                    referrerPolicy="no-referrer-when-downgrade"
                />
            </div>
        </div>
    );
}
