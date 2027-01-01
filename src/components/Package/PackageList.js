'use client'
import React, { useEffect, useMemo, useState } from 'react'
import PackageCard from './PackageCard';
import PackageCardLoader from '../Loader/PackageCardLoader';
import { useSearchParams, useParams, useRouter } from "next/navigation";
import PackagePagination from './PackagePagination';
import Link from 'next/link';
import { FaHome } from 'react-icons/fa';
import { Playfair } from 'next/font/google';
import Filter from './Filter';
import '@/components/Hotels/HotelListing/HotelCard.css';
import './PackageList.css';
const playfair = Playfair({
    weight: '700',
    subsets: ['latin']
})

function getPackageMinPrice(item) {
    const validPrices = item?.price_Details?.filter((p) => p.type !== "without_beds");
    const minPrice = validPrices?.reduce(
        (min, p) => (Number(p.sale_per_person) < min ? Number(p.sale_per_person) : min),
        validPrices?.[0]?.sale_per_person
    );
    return Number(minPrice) || 0;
}

export default function PackageList({ category_slug, listingLayout = false }) {
    const searchParams = useSearchParams();
    const params = useParams();
    const router = useRouter();
    const [packageResponse, setPackageResponse] = useState({});
    const [packageList, setPackageList] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [progress, setProgress] = useState(0);
    const sort = searchParams.get('sort') || 'recommended';
    const refreshKey = searchParams.get('r') || '';
    const fetchQuery = useMemo(() => {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('sort');
        nextParams.delete('r');
        return nextParams.toString();
    }, [searchParams]);
    const sortedPackageList = useMemo(() => {
        if (!Array.isArray(packageList)) return [];
        if (sort === 'price-asc') {
            return [...packageList].sort((a, b) => getPackageMinPrice(a) - getPackageMinPrice(b));
        }
        if (sort === 'price-desc') {
            return [...packageList].sort((a, b) => getPackageMinPrice(b) - getPackageMinPrice(a));
        }
        return packageList;
    }, [packageList, sort]);

    const handleSort = (value) => {
        const nextParams = new URLSearchParams(searchParams);
        if (value === 'recommended') {
            nextParams.delete('sort');
        } else {
            nextParams.set('sort', value);
        }
        nextParams.delete('page');
        const query = nextParams.toString();
        router.push(query ? `?${query}` : '?', { scroll: false });
    };

    useEffect(() => {
        async function getPackages() {
            setIsLoading(true);
            setProgress(0);
            const progressInterval = setInterval(() => {
                setProgress(prev => {
                    if (prev < 90) return prev + 10;
                    return prev;
                });
            }, 200);
            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/packages/search?category_slug=${category_slug !== 'umrah-packages' ? params.slug : category_slug}&${fetchQuery}`, {
                    cache: 'no-store',
                    headers: {
                        'Content-Type': 'application/json',
                        // 'ngrok-skip-browser-warning': 'true' 
                    }
                });
                const response = await res.json();
                setIsLoading(false)
                setProgress(100);
                setTimeout(() => {
                    setIsLoading(false);
                }, 300);
                if (response.Success) {
                    // console.log(response);
                    setPackageResponse(response?.Content);
                    setPackageList(response?.Content?.packages)
                }
            } catch (error) {
                setIsLoading(false)
                console.log(error)
            }
        }
        getPackages();
    }, [fetchQuery, refreshKey, category_slug, params.slug]);
    return (
        <div className={listingLayout ? "container mt-2 mb-5" : "container my-5"}>
            <div className="row">
                <div className="col-md-3 col-sm-12 col-12">
                    <Filter />
                </div>
                <div className="col-md-9 col-sm-12 col-12">
                    {isLoading ? (
                        <div>
                            <div
                                className='mb-3 rounded-3 p-3'
                                style={{
                                    backgroundColor: '#f8fbf8',
                                    border: '1px solid #e3efe5'
                                }}
                            >
                                <div className='d-flex align-items-center justify-content-between gap-2 flex-wrap mb-2'>
                                    <div className='d-flex align-items-center gap-2'>
                                        <div
                                            className="spinner-border spinner-border-sm"
                                            role="status"
                                            style={{ color: '#198754' }}
                                        >
                                            <span className="visually-hidden">Loading...</span>
                                        </div>
                                        <span className='fw-semibold' style={{ color: '#245c3d' }}>
                                            Searching packages...
                                        </span>
                                    </div>
                                    <span className='small fw-semibold' style={{ color: '#198754' }}>
                                        {progress}%
                                    </span>
                                </div>

                                <div
                                    className="progress overflow-hidden"
                                    style={{
                                        height: '6px',
                                        backgroundColor: '#e6efe8',
                                        borderRadius: '999px'
                                    }}
                                >
                                    <div
                                        className="progress-bar"
                                        role="progressbar"
                                        aria-label="Searching packages"
                                        aria-valuenow={progress}
                                        aria-valuemin="0"
                                        aria-valuemax="100"
                                        style={{
                                            width: `${progress}%`,
                                            borderRadius: '999px',
                                            background: 'linear-gradient(90deg, #198754 0%, #47b475 100%)',
                                            transition: 'width 0.3s ease'
                                        }}
                                    />
                                </div>
                            </div>
                            <PackageCardLoader />
                        </div>
                    ) : (
                        <div>
                            {packageList.length === 0 ? (
                                <div className='text-center packge-card-notfound'>
                                    <h3 className={playfair.className}>No Packages Found</h3>
                                    <p>We couldn’t find any packages matching your search criteria. Try adjusting your filters or search again with different dates.</p>
                                    <Link href='/'><button className='btn btn-success mx-1'><FaHome /> Go Back Home</button></Link>
                                </div>
                            ) : (
                                <div>
                                    <div className="hotel-results-head package-results-head">
                                        <div className="hotel-results-head__copy">
                                            <h2 className="hotel-results-head__title">
                                                {packageResponse?.pagination?.total} package{packageResponse?.pagination?.total > 1 ? 's' : ''} found
                                            </h2>
                                            <p className="hotel-results-head__subtitle">
                                                Price per person, VAT & taxes included
                                            </p>
                                        </div>
                                        <div className="hotel-results-head__actions">
                                            <div className="hotel-results-head__tabs" role="tablist" aria-label="Sort packages">
                                                <button
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={sort === 'recommended'}
                                                    className={`hotel-results-head__tab${sort === 'recommended' ? ' is-active' : ''}`}
                                                    onClick={() => handleSort('recommended')}
                                                >
                                                    Recommended
                                                </button>
                                                <button
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={sort === 'price-asc'}
                                                    className={`hotel-results-head__tab${sort === 'price-asc' ? ' is-active' : ''}`}
                                                    onClick={() => handleSort('price-asc')}
                                                >
                                                    Lowest Price
                                                </button>
                                                <button
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={sort === 'price-desc'}
                                                    className={`hotel-results-head__tab${sort === 'price-desc' ? ' is-active' : ''}`}
                                                    onClick={() => handleSort('price-desc')}
                                                >
                                                    Highest Price
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    <PackageCard packageList={sortedPackageList} />
                                    {packageResponse?.pagination?.last_page > 1 && (
                                        <PackagePagination pdata={packageResponse.pagination} />
                                    )}
                                </div>
                            )}
                        </div>

                    )}
                </div>
            </div>
        </div>
    )
}
