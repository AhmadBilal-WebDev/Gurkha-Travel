'use client';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useState, Suspense } from 'react';
import Index from '@/components/Transfer/Listing/Index';
import { TransferListProvider } from '@/components/Transfer/Listing/TransferListingContext';
import TransferListingLoader from '../../components/Loader/TransferListingLoader';
import TransferModifySearch from '@/components/Transfer/Listing/TransferModifySearch';
import { PackageModeBanner } from '@/components/Store/PackageModeHelper';
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';
function TransferPageContent() {
    const searchParams = useSearchParams();
    // Convert to normal object
    const params = Object.fromEntries(searchParams.entries());

    const [transfers, setTransfers] = useState([]);
    const [loading, setLoading] = useState(true);

    const getTransfers = async (params) => {
        try {
            // Support both new (pickupLatitude) and legacy (fromLat) URL keys
            const pickupLatitude = params.pickupLatitude ?? params.fromLat ?? null;
            const pickupLongitude = params.pickupLongitude ?? params.fromLng ?? null;
            const dropoffLatitude = params.dropoffLatitude ?? params.toLat ?? null;
            const dropoffLongitude = params.dropoffLongitude ?? params.toLng ?? null;

            const adults = Number(params.adults) || 0;
            const children = Number(params.children) || 0;
            const infants = Number(params.infants) || 0;
            const passengers = Number(params.passengers) || adults + children + infants || 1;

            const searchPayload = {
                pickupLocation: params.pickupLocation || '',
                dropoffLocation: params.dropoffLocation || '',
                pickupLatitude: pickupLatitude === '' || pickupLatitude == null ? null : Number(pickupLatitude),
                pickupLongitude: pickupLongitude === '' || pickupLongitude == null ? null : Number(pickupLongitude),
                dropoffLatitude: dropoffLatitude === '' || dropoffLatitude == null || dropoffLatitude === 'null'
                    ? null
                    : Number(dropoffLatitude),
                dropoffLongitude: dropoffLongitude === '' || dropoffLongitude == null || dropoffLongitude === 'null'
                    ? null
                    : Number(dropoffLongitude),
                pickupDate: params.pickupDate || '',
                pickupTime: params.pickupTime || '',
                passengers,
                adults: adults || passengers,
                children,
                infants,
                transferType: params.transferType || 'one-way',
            };

            if (params.dropoffDate) searchPayload.dropoffDate = params.dropoffDate;
            if (params.dropoffTime) searchPayload.dropoffTime = params.dropoffTime;

            // Package mode often passes airport-list labels like "King Abdulaziz Intl."
            // which the transfer API cannot resolve — swap to city name when possible.
            const pickup = searchPayload.pickupLocation || '';
            if (/\b(Intl\.?|Arpt\.?)\b/i.test(pickup) && !pickup.includes(',')) {
                try {
                    const { AirportList } = await import('@/util/AirportList');
                    const airport = AirportList.find((a) => a.airportName === pickup);
                    if (airport?.cityName) {
                        searchPayload.pickupLocation = airport.cityName;
                    }
                } catch (e) {
                    console.warn('Could not resolve abbreviated pickup location', e);
                }
            }

            const res = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/transfers/search`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    cache: 'no-store',
                    body: JSON.stringify(searchPayload),
                }
            );

            const data = await res.json();
            return data?.data?.transfers || [];
        } catch (error) {
            console.error('Error fetching transfers:', error);
            return [];
        }
    };

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setTransfers([]);
            const result = await getTransfers(params);
            setTransfers(result);
            setLoading(false);
        };

        fetchData();
    }, [searchParams]); // re-run when URL changes

    return (
        <div>
            <PackageModeBanner serviceName="transfer" />

            <div className="hotel-search-modify d-none d-md-block">
                <div className="container">
                    <div className="hotel-search-modify__card">
                        <div className="hotel-search-modify__body">
                            <TransferModifySearch />
                        </div>
                    </div>
                </div>
            </div>

            <div className='d-block d-md-none transfer-mobile-search'>
                <div className="container">
                    <TransferModifySearch mobileCompact />
                </div>
            </div>

            {loading ? <TransferListingLoader /> : (
                <>
                    <div className='container mb-5 mt-3'>
                        <TransferListProvider key={searchParams.toString()} transfers={transfers}>
                            <Index searchParams={params} />
                        </TransferListProvider>
                    </div>
                </>
            )}
        </div>
    )
}

export default function page() {
    return (
        <Suspense fallback={<TransferListingLoader />}>
            <TransferPageContent />
        </Suspense>
    );
}
