'use client'

import PackageModifySearch from './PackageModifySearch'

export default function PackageListingModify() {
    return (
        <>
            <div className="hotel-search-modify d-none d-md-block">
                <div className="container">
                    <div className="hotel-search-modify__card">
                        <div className="hotel-search-modify__body">
                            <PackageModifySearch />
                        </div>
                    </div>
                </div>
            </div>

            <div className="d-block d-md-none hotel-mobile-search">
                <div className="container">
                    <PackageModifySearch mobileCompact />
                </div>
            </div>
        </>
    )
}
