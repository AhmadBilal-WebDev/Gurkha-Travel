
import FlightListingPage from "@/components/Flights/FlightListingPage";
import FlightListingFullLoader from "@/components/Loader/FlightListingFullLoader";
import { Suspense } from "react";
export default function page() {

    return (
        <div>
            <Suspense fallback={
                <div className="flight-listing-page">
                    <div className="container-fluid flight-listing-shell px-3 px-xl-4">
                        <div className="flight-listing-results">
                            <FlightListingFullLoader />
                        </div>
                    </div>
                </div>
            }>
                <FlightListingPage />
            </Suspense>
        </div>
    )
}
