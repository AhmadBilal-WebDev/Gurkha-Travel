"use client";

import React, { useState } from "react";
import { FiFilter } from "react-icons/fi";
import TransferCard from "./TransferCard";
import TransferInfo from "./TransferInfo";
import TransferRouteMap from "./TransferRouteMap";
import { useTransferList } from "./TransferListingContext";
import SearchBar from "./Filters/SearchBar";
import PriceRange from "./Filters/PriceRange";
import VehicleCategoryFilter from "./Filters/VehicleCategoryFilter";
import TransmissionFilter from "./Filters/TransmissionFilter";
import PassengerCapacityFilter from "./Filters/PassengerCapacityFilter";
import LuggageCapacityFilter from "./Filters/LuggageCapacityFilter";
import ResetFilter from "./Filters/ResetFilter";
import "@/components/Hotels/HotelListing/Filters/HotelFilters.css";
import TransferResultsHeader from "./TransferResultsHeader";
import MobileFilterSheet, {
  MobileFilterTrigger,
  getActiveTransferFilterCount,
} from "./Filters/MobileFilterSheet";
import TransferPaginations from "./TransferListingPaginations";

function MobileTransferFilters() {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterState = useTransferList();
  const activeCount = getActiveTransferFilterCount(filterState);

  return (
    <>
      <MobileFilterTrigger
        activeCount={activeCount}
        onOpenFilters={() => setFiltersOpen(true)}
      />
      <MobileFilterSheet opened={filtersOpen} onClose={() => setFiltersOpen(false)} />
    </>
  );
}

export default function Index({ searchParams }) {
  const { transfers, availableTransmissions, availableCategories } = useTransferList();

  return (
    <div>
      <div className="row align-items-stretch d-none d-md-flex mb-3">
        <div className="col-md-3">
          <TransferInfo searchInfo={searchParams} />
        </div>
        <div className="col-md-9">
          <TransferRouteMap searchParams={searchParams} />
        </div>
      </div>

      <div className="row">
        <div className="col-md-3 col-sm-12 col-12">
          <MobileTransferFilters />

          <div className="filter_box hotel-filter-sidebar rounded-4 d-none d-md-block">
            <div className="hotel-filter-sidebar__header">
              <FiFilter className="hotel-filter-sidebar__icon" size={18} />
              <p className="hotel-filter-sidebar__title">Filters</p>
            </div>

            <div className="hotel-filter-sidebar__section">
              <SearchBar />
            </div>

            <div className="hotel-filter-sidebar__section">
              <PriceRange />
            </div>

            {availableCategories?.filter(Boolean).length > 0 && (
              <div className="hotel-filter-sidebar__section">
                <VehicleCategoryFilter />
              </div>
            )}

            {availableTransmissions?.length > 0 && (
              <div className="hotel-filter-sidebar__section">
                <TransmissionFilter />
              </div>
            )}

            <div className="hotel-filter-sidebar__section">
              <PassengerCapacityFilter />
            </div>

            <div className="hotel-filter-sidebar__section">
              <LuggageCapacityFilter />
            </div>

            <div className="hotel-filter-sidebar__footer">
              <ResetFilter />
            </div>
          </div>
        </div>

        <div className="col-md-9 col-sm-12 col-12">
          <TransferResultsHeader searchParams={searchParams} />
          <TransferCard transfers={transfers} searchParams={searchParams} />
          <TransferPaginations />
        </div>
      </div>
    </div>
  );
}
