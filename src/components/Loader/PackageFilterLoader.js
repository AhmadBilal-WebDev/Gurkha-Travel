import React from "react";

export default function PackageFilterLoader() {
    return (
        <div className="package-filter-loader">
            {[0, 1, 2, 3].map((item) => (
                <div key={item} className="hotel-filter-sidebar__section">
                    <div className="placeholder-glow">
                        <span className="placeholder rounded col-5 mb-3"></span>
                        <div
                            className="bg-light rounded w-100 placeholder-glow"
                            style={{ height: item === 0 ? "220px" : "42px" }}
                        >
                            <span className="placeholder col-12 h-100 rounded"></span>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
