'use client'
import React from 'react'
import { usePackageList } from '../PackageListingContext'
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';

export default function SortOption() {
    const { sort, setSort } = usePackageList();
    return (
        <div className="hotel-filter">
            <p className='hotel-filter-section__label'>Sort by</p>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="form-select hotel-filter-select">
                <option value="recommended">Recommended</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Hotel Name: A-Z</option>
            </select>
        </div>
    )
}
