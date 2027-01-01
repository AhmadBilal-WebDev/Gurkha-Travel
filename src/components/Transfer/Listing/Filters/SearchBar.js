'use client'
import React from 'react'
import { useTransferList } from '../TransferListingContext'
import { Autocomplete } from '@mantine/core';
import { FiSearch } from 'react-icons/fi';
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';
export default function SearchBar() {
    const { vehicleNames, setSearch, search } = useTransferList();

    return (
        <div className='hotel-filter'>
            <p className='hotel-filter-section__label'>Search by vehicle</p>
            <Autocomplete
                value={search || ''}
                onChange={(value) => setSearch(value)}
                placeholder="Vehicle name"
                data={vehicleNames || []}
                leftSection={<FiSearch size={16} aria-hidden="true" />}
                leftSectionPointerEvents="none"
                searchable
                withScrollArea={false}
                maxDropdownHeight={200}
                styles={{
                    // iOS Safari zooms inputs with font-size < 16px
                    input: { fontSize: 16 },
                }}
                comboboxProps={{
                    withinPortal: false,
                    zIndex: 10000,
                    position: 'bottom-start',
                    middlewares: { flip: false, shift: false },
                    transitionProps: { duration: 0 }
                }}
            />
        </div>
    )
}
