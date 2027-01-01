'use client'
import React from 'react'
import { usePackageList } from '../PackageListingContext'
import { Autocomplete } from '@mantine/core';
import { FiSearch } from 'react-icons/fi';
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';

export default function SearchBar() {
    const { hotelNames, setSearch, search } = usePackageList();
    return (
        <div className='hotel-filter'>
            <p className='hotel-filter-section__label'>Search by name</p>
            <Autocomplete
                value={search || ''}
                onChange={(value)=>setSearch(value)}
                placeholder="Hotel name"
                data={hotelNames || []}
                limit={10}
                withScrollArea={false}
                maxDropdownHeight={200}
                leftSection={<FiSearch size={16} aria-hidden="true" />}
                leftSectionPointerEvents="none"
                comboboxProps={{ 
                    withinPortal: false,
                    zIndex: 10000,
                    transitionProps: { duration: 0 }
                }}
            />
        </div>
    )
}
