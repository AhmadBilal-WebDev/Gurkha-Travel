import React from 'react'
import '../Hotels/HotelListing/HotelCard.css'

const SkeletonHead = () => (
    <div className="hotel-results-head hotel-results-head--skeleton" aria-hidden="true">
        <div className="hotel-results-head__copy">
            <span className="hlc-skel hlc-skel--heading"></span>
            <span className="hlc-skel hlc-skel--subheading"></span>
        </div>
        <div className="hotel-results-head__actions">
            <div className="hotel-results-head__tabs">
                <span className="hlc-skel hlc-skel--tab"></span>
                <span className="hlc-skel hlc-skel--tab"></span>
                <span className="hlc-skel hlc-skel--tab"></span>
            </div>
        </div>
    </div>
);

const SkeletonMap = () => (
    <div className="hotel-map-skel d-none d-md-block" aria-hidden="true">
        <span className="hlc-skel hotel-map-skel__canvas"></span>
        <span className="hlc-skel hotel-map-skel__btn"></span>
    </div>
);

const SkeletonCard = () => (
    <div className="col-12 mb-3 px-0">
        <article className="hlc-card hlc-card--skeleton" aria-hidden="true">
            <div className="hlc-card__layout">
                <div className="hlc-card__media">
                    <span className="hlc-skel hlc-skel--media"></span>
                    <div className="hlc-card__media-badges">
                        <span className="hlc-skel hlc-skel--badge"></span>
                        <span className="hlc-skel hlc-skel--badge hlc-skel--badge-end"></span>
                    </div>
                </div>

                <div className="hlc-card__body">
                    <div className="hlc-card__main">
                        <div className="hlc-card__intro">
                            <div className="hlc-card__meta">
                                <span className="hlc-skel hlc-skel--score"></span>
                            </div>
                            <h3 className="hlc-card__title">
                                <span className="hlc-skel hlc-skel--title"></span>
                            </h3>
                            <p className="hlc-card__location">
                                <span className="hlc-skel hlc-skel--address"></span>
                            </p>
                        </div>
                        <div className="hlc-card__chips">
                            <span className="hlc-skel hlc-skel--chip"></span>
                            <span className="hlc-skel hlc-skel--chip"></span>
                            <span className="hlc-skel hlc-skel--chip"></span>
                            <span className="hlc-skel hlc-skel--chip"></span>
                        </div>
                    </div>

                    <div className="hlc-card__aside">
                        <div className="hlc-card__rating">
                            <span className="hlc-skel hlc-skel--stars"></span>
                        </div>
                        <div className="hlc-card__price">
                            <span className="hlc-skel hlc-skel--strike"></span>
                            <span className="hlc-skel hlc-skel--nightly"></span>
                            <span className="hlc-skel hlc-skel--total"></span>
                            <span className="hlc-skel hlc-skel--note"></span>
                        </div>
                        <span className="hlc-skel hlc-skel--cta"></span>
                    </div>
                </div>
            </div>
        </article>
    </div>
);

export default function HotelCardLoader() {
    return (
        <div className="hotel-listing-ui" role="status" aria-label="Loading hotels">
            <SkeletonHead />
            <SkeletonMap />
            <div className="container hotel-card px-0">
                <div className="row">
                    <SkeletonCard />
                    <SkeletonCard />
                    <SkeletonCard />
                    <SkeletonCard />
                    <SkeletonCard />
                </div>
            </div>
        </div>
    )
}
