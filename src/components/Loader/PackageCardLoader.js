import React from 'react'
import styles from '../Package/PackageCard.module.css';

function PackageCardSkeleton() {
    return (
        <div className="mb-4">
            <div className={styles.card} aria-hidden="true">
                <div className={styles.media}>
                    <div className="placeholder-glow h-100">
                        <span className="placeholder col-12 h-100"></span>
                    </div>
                </div>
                <div className={styles.body}>
                    <div className="placeholder-glow">
                        <span className="placeholder col-8"></span>
                    </div>
                    <div className="placeholder-glow mt-2">
                        <span className="placeholder col-12"></span>
                        <span className="placeholder col-10"></span>
                    </div>
                    <div className="placeholder-glow mt-3">
                        <span className="placeholder col-6"></span>
                    </div>
                </div>
                <div className={styles.aside}>
                    <div className="placeholder-glow">
                        <span className="placeholder col-8"></span>
                        <span className="placeholder col-6 mt-2"></span>
                    </div>
                    <div className="placeholder-glow">
                        <span className="placeholder col-12" style={{ height: 42 }}></span>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default function PackageCardLoader() {
    return (
        <div>
            <PackageCardSkeleton />
            <PackageCardSkeleton />
            <PackageCardSkeleton />
        </div>
    )
}
