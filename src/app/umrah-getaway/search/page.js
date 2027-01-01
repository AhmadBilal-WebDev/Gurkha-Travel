'use client'
import React, { useEffect, useState } from 'react'
import UmrahGetAway from '@/components/Home/Search/UmrahGetAway'
import { MdTune } from 'react-icons/md'
import ResetFilter from '@/components/UmrahGetAway/Listing/Filter/ResetFilter';
import filterStyles from '@/components/UmrahGetAway/Listing/Filter/UmrahFilter.module.css';
import ListingCard from '@/components/UmrahGetAway/Listing/ListingCard';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import PackageFilterLoader from '@/components/Loader/PackageFilterLoader';
import UmrahGetAwayCardLoader from '@/components/Loader/UmrahGetAwayCardLoader';
import Main from '@/components/UmrahGetAway/Listing/Filter/Main';
import { FilterProvider, useFilters } from '@/components/UmrahGetAway/Listing/Filter/FilterContext';
import UmrahPagination from '@/components/UmrahGetAway/Listing/UmrahPagination';
import ResultsHeader from '@/components/UmrahGetAway/Listing/ResultsHeader';
import MobileFilterSheet, {
  MobileFilterTrigger,
  MobileSortSheet,
  getActiveUmrahFilterCount,
} from '@/components/UmrahGetAway/Listing/Filter/MobileFilterSheet';
import mobileFilterStyles from '@/components/UmrahGetAway/Listing/Filter/MobileFilterSheet.module.css';
import { MdEdit, MdLocationOn, MdPeople } from 'react-icons/md';
import moment from 'moment';
import { streamCustomizedPackageSearch } from '@/util/streamCustomizedPackageSearch';

export default function page() {
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();
  const [packageList, setPackageList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDesktop, setIsDesktop] = useState(false);
  const [searchData, setSearchData] = useState({});
  const [passengerCount, setPassengerCount] = useState({ totalAdults: 0, totalChildren: 0 });
  const [activeSearchKey, setActiveSearchKey] = useState(searchKey);

  // Drop previous search results as soon as the query changes (avoid stale filters)
  if (activeSearchKey !== searchKey) {
    setActiveSearchKey(searchKey);
    setPackageList([]);
    setIsLoading(true);
  }

  useEffect(() => {
    const controller = new AbortController();

    async function getPackages() {
      var searchList = {};
      if (localStorage.getItem('umrah_getaway_search')) {
        searchList = JSON.parse(localStorage.getItem('umrah_getaway_search'));
        setSearchData(searchList);
      }

      if (!searchList?.rooms) {
        setIsLoading(false);
        setPackageList([]);
        return;
      }

      const roomsArray = searchList.rooms.map(room => ({
        adults: room.adults,
        children: room.childrenAges.map(age => ({ age: Number(age) }))
      }));

      const totals = roomsArray.reduce(
        (acc, room) => {
          acc.totalAdults += room.adults;
          acc.totalChildren += room.children.length;
          return acc;
        },
        { totalAdults: 0, totalChildren: 0 }
      );
      setPassengerCount(totals);
      const request = {
        "journeyType": searchList?.journey_type,
        "makkahNights": searchList?.makkah_nights,
        "madinahNights": searchList?.madinah_nights,
        "departureCity": searchList?.departure_city,
        "departureDate": searchList?.departure_date,
        "dateType": searchList.dateType,
        "currency": "GBP",
        "rooms": roomsArray,
        "legs": [
          {
            "origin": searchList?.departure_city,
            "destination": searchList?.journey_type === "madinahFirst" ? "MED" : "JED",
            "departure_date": searchList?.departure_date
          },
          {
            "origin": searchList?.journey_type === "madinahFirst" ? "JED" : "MED",
            "destination": searchList?.departure_city,
            "departure_date": ''
          }
        ],
        "adult": totals?.totalAdults,
        "child": totals?.totalChildren,
        "infant": 0,
        "isBackend": true,
        "CabinType": "no",
        "MaxStopsQuantity": "All",
        "PricingSourceType": "All",
        "IsRefundable": false,
        "RequestOptions": "fifty",
        "NearByAirports": false,
        "Target": "Test",
        "AirTripType": "Return",
        "ConversationId": "395923377895446",
        "stream": true,
      }
      if (searchList?.dateType === 'flexible') {
        request.flexibleDays = searchList?.flexibleDays;
      }

      setIsLoading(true);
      setPackageList([]);

      let latestPackages = [];
      let flushTimer = null;
      let shownFirstBatch = false;

      const flushPackages = () => {
        flushTimer = null;
        if (controller.signal.aborted) return;
        setPackageList(latestPackages);
        if (latestPackages.length > 0) shownFirstBatch = true;
      };

      try {
        await streamCustomizedPackageSearch({
          request,
          signal: controller.signal,
          onPackages: (packages) => {
            latestPackages = packages;
            // Show the first batch immediately, then coalesce later stream chunks
            // so the listing is not fully re-filtered/re-rendered on every event.
            if (!shownFirstBatch && packages.length > 0) {
              if (flushTimer) {
                clearTimeout(flushTimer);
                flushTimer = null;
              }
              flushPackages();
              return;
            }
            if (!flushTimer) {
              flushTimer = setTimeout(flushPackages, 200);
            }
          },
          onDone: () => {
            if (flushTimer) {
              clearTimeout(flushTimer);
              flushTimer = null;
            }
            flushPackages();
          },
        });
        if (!controller.signal.aborted) {
          if (flushTimer) {
            clearTimeout(flushTimer);
            flushTimer = null;
          }
          flushPackages();
          setIsLoading(false);
        }
      } catch (error) {
        if (flushTimer) clearTimeout(flushTimer);
        if (error?.name === 'AbortError') return;
        setIsLoading(false);
        setPackageList([]);
        console.log(error);
      }
    }
    getPackages();
    return () => controller.abort();
  }, [searchKey])


  return (
    <FilterProvider key={searchKey} packages={packageList}>
      <PageContent isLoading={isLoading} packageList={packageList} searchData={searchData} passengerCount={passengerCount} />
    </FilterProvider>
  )
}

function MobileUmrahFilters({ ready = true }) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const filterState = useFilters();
  const activeCount = getActiveUmrahFilterCount(filterState);
  const sortActive = Boolean(filterState.sortBy && filterState.sortBy !== 'default');
  const total = filterState.filteredPackages?.length || 0;

  if (!ready) return null;

  return (
    <>
      <MobileFilterTrigger
        activeCount={activeCount}
        sortActive={sortActive}
        onOpenFilters={() => setFiltersOpen(true)}
        onOpenSort={() => setSortOpen(true)}
      />
      <p className={`d-md-none ${mobileFilterStyles.resultCount}`}>
        {total} package{total !== 1 ? 's' : ''} found
      </p>
      <MobileFilterSheet opened={filtersOpen} onClose={() => setFiltersOpen(false)} />
      <MobileSortSheet opened={sortOpen} onClose={() => setSortOpen(false)} />
    </>
  );
}

function PageContent({ isLoading, packageList, searchData, passengerCount }) {
  const {
    filteredPackages,
    priceType,
  } = useFilters();
  const [visibleCount, setVisibleCount] = React.useState(10);
  const itemsPerPage = 10;
  const [isDesktop, setIsDesktop] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  const currentPackages = filteredPackages.slice(0, visibleCount);
  const hasMore = visibleCount < filteredPackages.length;

  const loadMore = React.useCallback(() => {
    setVisibleCount(prev => Math.min(prev + itemsPerPage, filteredPackages.length));
  }, [filteredPackages.length]);

  React.useEffect(() => {
    setVisibleCount(10);
  }, [filteredPackages.length]);

  useEffect(() => {
    // Check screen size on mount and resize
    const checkScreenSize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);

    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  return (
    <div className='umrahgetaway-hotels'>
      {/* Desktop: always visible */}
      <div className='ugg-search-header d-none d-md-block'>
        <div className='container'>
          <UmrahGetAway variant="listing" />
        </div>
      </div>

      {/* Mobile: compact summary + collapsible search */}
      <div className='d-block d-md-none'>
        <div className='msb-bar'>
          <div
            className='d-flex align-items-center gap-3 cursor-pointer'
            onClick={() => setShowMobileSearch(prev => !prev)}
          >
            {/* Icon */}
            <div className='msb-icon'>
              <MdLocationOn size={20} color="#c9a227" />
            </div>

            {/* Info */}
            <div className='flex-grow-1' style={{ minWidth: 0 }}>
              <div className='msb-title'>
                {searchData?.departure_city || 'Search'}
                {(searchData?.makkah_nights || searchData?.madinah_nights) && (
                  <span className='msb-title-secondary'>
                    {' '}· {searchData?.makkah_nights ?? 0}N Makkah · {searchData?.madinah_nights ?? 0}N Madinah
                  </span>
                )}
              </div>
              <div className='msb-subtitle'>
                <MdPeople size={12} className='msb-subtitle-icon' />
                {passengerCount?.totalAdults > 0
                  ? `${passengerCount.totalAdults} Adult${passengerCount.totalAdults !== 1 ? 's' : ''}${passengerCount.totalChildren > 0 ? `, ${passengerCount.totalChildren} Child${passengerCount.totalChildren !== 1 ? 'ren' : ''}` : ''}`
                  : 'Tap to search'}
                {searchData?.departure_date && (
                  <span className='msb-subtitle-date'>· {moment(searchData.departure_date).format('DD-MM-YYYY')}</span>
                )}
              </div>
            </div>

            {/* Modify button */}
            <button
              onClick={e => { e.stopPropagation(); setShowMobileSearch(prev => !prev); }}
              className='msb-modify-btn'
            >
              <MdEdit size={13} />
              Modify Search
            </button>
          </div>
        </div>

        {/* Smooth collapsible search panel */}
        <div
          className='msb-collapse'
          style={{ maxHeight: showMobileSearch ? '900px' : '0' }}
        >
          <div className='msb-collapse-inner'>
            <UmrahGetAway variant="listing" onSearch={() => setShowMobileSearch(false)} />
          </div>
        </div>
      </div>
      <div className='container my-0 my-md-4'>
        <div className='row mt-1 mt-md-4'>
          <div className='col-md-12 col-lg-3 col-sm-12 col-12'>
            {/* Mobile: Filters + Sort */}
            <MobileUmrahFilters ready={!isLoading || packageList.length > 0} />

            {/* Desktop: Sidebar Filters */}
            <div className={`${filterStyles.filterBox} d-none d-md-block`}>
              <div className={filterStyles.header}>
                <h3 className={filterStyles.title}>
                  <span className={filterStyles.titleIcon}><MdTune size={18} /></span>
                  Filters
                </h3>
                {!isLoading || packageList.length > 0 ? <ResetFilter variant="link" /> : null}
              </div>
              {isLoading && !packageList.length ? <PackageFilterLoader /> : <Main isDesktop={isDesktop} />}
            </div>
          </div>
          <div className='col-md-12 col-lg-9 col-sm-12 col-12'>
            {isLoading && !packageList.length ? <UmrahGetAwayCardLoader /> : (
              <div>
                <div className="d-none d-md-block">
                  <ResultsHeader count={filteredPackages.length} searchData={searchData} />
                </div>
                {filteredPackages.length === 0 && !isLoading ? (
                  <div className='text-center my-5'>
                    <Image src="/images/search-not-found.svg" alt="No Packages Found" className='w-100' width={150} height={200} />
                    <h4 className='mt-3'>No Packages Found</h4>
                    <p className='text-muted'>We couldn't find any packages that match your filters. Try adjusting your filters to see more options.</p>
                  </div>
                ) : (
                  <>
                    <ListingCard packageList={currentPackages} priceType={priceType} searchData={searchData} passengerCount={passengerCount} />
                    <UmrahPagination hasMore={hasMore} onLoadMore={loadMore} />
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
