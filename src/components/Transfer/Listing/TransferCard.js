"use client";

import Image from "next/image";
import React, { useState } from "react";
import moment from "moment";
import { GiGearStickPattern } from "react-icons/gi";
import { GoPerson } from "react-icons/go";
import { PiSuitcaseRolling } from "react-icons/pi";
import { MdCalendarMonth } from "react-icons/md";
import { FaCar, FaLocationDot } from "react-icons/fa6";
import { GoArrowRight } from "react-icons/go";
import { Tooltip } from "@mantine/core";
import { useTransferStore } from "@/components/Store/TransferStore";
import { useRouter } from "next/navigation";
import VehicleDetail from "./VehicleDetail";
import { usePackageMode } from "@/components/Store/PackageModeHelper";
import { useHolidayPackageStore } from "@/components/Store/HolidayPackageStore";
import PriceDisplay from "@/components/Currency/PriceDisplay";
import { TRANSFER_PROVIDER_CODES } from "@/util/ProviderCodeList";
import ListingEmptyState from "@/components/Loader/ListingEmptyState";
import styles from "./TransferCard.module.css";

/** custom and C00T0001T mean the same transfer provider */
const isTransferCustom = (item) => {
  const provider = item?.provider;
  return (
    provider === "custom" ||
    provider === TRANSFER_PROVIDER_CODES.custom ||
    String(item?.transfer_type_code || "").toUpperCase() === "CUSTOM"
  );
};

const capitalizeFirstLetter = (str) => {
  if (!str || typeof str !== "string") return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
};

const formatTripType = (tripType) => {
  if (!tripType) return "";
  return tripType.replace(/[_-]/g, " ");
};

const formatTransferRoute = (location) => {
  const pickup = location?.pickup_address?.trim();
  const dropoff = location?.dropoff_address?.trim();
  if (pickup && dropoff) return `${pickup} – ${dropoff}`;
  return pickup || dropoff || "";
};

const formatPickupDateTime = (date, time) => {
  if (!date) return "";
  const dateLabel = moment(date).format("DD MMM YYYY");
  if (!time) return dateLabel;
  const timeLabel = moment(time, ["HH:mm:ss", "HH:mm"]).format("hh:mm A");
  return `${dateLabel} · ${timeLabel}`;
};

/** Fingerprint for matching selected vs listing transfers (ids often differ after FX/package normalize). */
const getTransferFingerprint = (transfer) => {
  if (!transfer) return "";

  const name = String(transfer.vehicle_details?.name || "")
    .toLowerCase()
    .trim();
  const category = String(
    transfer.vehicle_details?.category ||
      transfer.vehiclecategory?.name ||
      "",
  )
    .toLowerCase()
    .trim();
  const trip = String(transfer.trip_type || "")
    .toLowerCase()
    .trim();
  const provider = String(
    transfer.provider || transfer.transfer_type_code || "",
  )
    .toLowerCase()
    .trim();
  const pax = String(transfer.vehicle_details?.passenger_capacity ?? "");
  const bags = String(transfer.vehicle_details?.luggage_capacity ?? "");
  const image = String(transfer.vehicle_image || "").trim();

  return [name, category, trip, provider, pax, bags, image].join("|");
};

const isSameTransfer = (a, b) => {
  if (!a || !b) return false;
  if (a.id != null && b.id != null && String(a.id) === String(b.id)) {
    return true;
  }
  const keyA = getTransferFingerprint(a);
  const keyB = getTransferFingerprint(b);
  return Boolean(keyA && keyA !== "||||||") && keyA === keyB;
};

export default function TransferCard({ transfers, searchParams }) {
  const { setSelectedTransfer } = useTransferStore();
  const { selectedData } = useHolidayPackageStore();
  const router = useRouter();
  const {
    isPackageMode,
    isEditMode,
    handleTransferSelection,
    handleContinueWithoutTransfer,
  } = usePackageMode();
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isSkippingTransfer, setIsSkippingTransfer] = useState(false);

  const onContinueWithoutTransfer = async () => {
    if (isSkippingTransfer) return;
    setIsSkippingTransfer(true);
    try {
      await handleContinueWithoutTransfer();
    } finally {
      setIsSkippingTransfer(false);
    }
  };

  if (
    (!transfers || transfers.length === 0) &&
    !(isPackageMode || isEditMode)
  ) {
    return (
      <div className="container">
        <ListingEmptyState
          icon={<FaCar />}
          title="No transfers found"
          message="We could not find any transfers matching your search or filters. Try adjusting your search, or go back home to start a new one."
        />
      </div>
    );
  }

  // Holiday package: no transfers available → allow continue without transfer
  if (
    (!transfers || transfers.length === 0) &&
    (isPackageMode || isEditMode) &&
    !selectedData?.transfer
  ) {
    return (
      <div className="container">
        <div className="text-center my-5">
          <Image
            src="/images/search-not-found.svg"
            alt="No Transfer Found"
            className="w-100"
            width={150}
            height={200}
          />

          <h4 className="mt-3">No Transfer Found</h4>

          <p className="text-muted mb-4">
            No transfers found for this package. You can continue without a
            transfer.
          </p>

          <button
            type="button"
            className="btn btn-success"
            onClick={onContinueWithoutTransfer}
            disabled={isSkippingTransfer}
          >
            {isSkippingTransfer ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                />
                Updating package...
              </>
            ) : (
              "Continue without transfer"
            )}
          </button>
        </div>
      </div>
    );
  }

  const handleBooking = async (transfer) => {
    if (isSelecting) return;
    transfer.searchParams = searchParams;
    setSelectedTransfer(transfer);

    if (isPackageMode || isEditMode) {
      setIsSelecting(true);
      try {
        await handleTransferSelection(transfer, true);
      } finally {
        setIsSelecting(false);
      }
      return;
    }
    router.push("/transfers/checkout");
  };

  const handleViewDetail = (transfer) => {
    setSelectedVehicle({
      ...transfer,
      searchParams: transfer?.searchParams || searchParams,
    });
  };

  const renderTransferCard = (
    item,
    key,
    { isIncluded = false, priceContent } = {},
  ) => {
    const firstLocation = item?.locations?.[0];
    const routeText = formatTransferRoute(firstLocation);
    const vehicleMeta = [
      item?.vehicle_details?.category,
      item?.transfer_type_code,
    ]
      .filter(Boolean)
      .join(" · ");
    const tripTypeLabel = formatTripType(item?.trip_type);

    const pickupDate =
      searchParams?.pickupDate ||
      item?.search_criteria?.pickup_date ||
      item?.pickup_date;
    const pickupTime =
      searchParams?.pickupTime ||
      item?.search_criteria?.pickup_time ||
      item?.pickup_time;
    const pickupDateTimeLabel = formatPickupDateTime(pickupDate, pickupTime);
    const cancellationLabel = (() => {
      const policy = String(item?.cancel_policy || "").trim().toLowerCase();
      if (!policy) return "";
      if (policy !== "refundable") return "Non refundable";

      const policies = Array.isArray(item?.cancellation_policies)
        ? item.cancellation_policies
        : [];
      const firstPolicy = [...policies]
        .filter((entry) => entry?.from)
        .sort((a, b) => moment(a.from).valueOf() - moment(b.from).valueOf())[0];

      if (firstPolicy?.from) {
        return `Free cancellation until ${moment(firstPolicy.from).format("DD MMM")}`;
      }
      return "Free cancellation";
    })();

    return (
      <div
        className={`${styles.transferCard} ${isIncluded ? styles.includedCard : ""}`}
        key={key}
      >
        <div
          className={styles.cardImageWrap}
          onClick={() => handleViewDetail(item)}
        >
          {tripTypeLabel && (
            <span className={styles.tripBadge}>{tripTypeLabel}</span>
          )}

          {isIncluded && (
            <span
              className={`${styles.includedBadge}${tripTypeLabel ? ` ${styles.includedBadgeBelow}` : ""}`}
            >
              Transfer Included
            </span>
          )}

          {isTransferCustom(item) && (
            <span
              className={`${styles.alBadge}${isIncluded || tripTypeLabel ? ` ${styles.alBadgeEnd}` : ""}`}
            >
              AL
            </span>
          )}

          {item?.vehicle_image ? (
            <Image
              src={item.vehicle_image}
              alt={item?.vehicle_details?.name || "Transfer vehicle"}
              fill
              sizes="(max-width: 767px) 100vw, 50vw"
              quality={100}
              className={styles.cardImage}
            />
          ) : (
            <div className={styles.cardImagePlaceholder}>
              <FaCar />
            </div>
          )}

        </div>

        <div className={styles.cardBody}>
          <div className={styles.cardMain}>
            {vehicleMeta && (
              <p className={styles.cardVehicleMeta}>
                {vehicleMeta.toUpperCase()}
              </p>
            )}

            <p className={styles.cardVehicleName}>
              {capitalizeFirstLetter(item?.vehicle_details?.name)}
            </p>

            {routeText && (
              <Tooltip
                label={routeText}
                position="top"
                withArrow
                fz="xs"
                multiline
                maw={320}
              >
                <div className={styles.routeRow}>
                  <FaLocationDot className={styles.routeIcon} />
                  <span className={styles.routeText}>{routeText}</span>
                </div>
              </Tooltip>
            )}

            {item?.vehicle_details?.vehicle_description && (
              <Tooltip
                label={item.vehicle_details.vehicle_description}
                position="top"
                withArrow
                fz="xs"
                multiline
                maw={320}
              >
                <p
                  className={styles.cardDescription}
                  onClick={() => handleViewDetail(item)}
                >
                  {item.vehicle_details.vehicle_description}
                </p>
              </Tooltip>
            )}

            <div className={styles.featureTags}>
              <span className={styles.featureTag}>
                <GoPerson />
                1 – {item?.vehicle_details?.passenger_capacity} Pax
              </span>

              <span className={styles.featureTag}>
                <PiSuitcaseRolling />
                {item?.vehicle_details?.luggage_capacity} Bags
              </span>

              {item?.vehicle_details?.transmission_type && (
                <span className={styles.featureTag}>
                  <GiGearStickPattern />
                  {item.vehicle_details.transmission_type}
                </span>
              )}
            </div>

            {pickupDateTimeLabel && (
              <div className={styles.pickupDateRow}>
                <MdCalendarMonth className={styles.pickupDateIcon} />
                <span>{pickupDateTimeLabel}</span>
              </div>
            )}
          </div>

          <div className={styles.cardAside}>
            <span className={styles.priceLabel}>Total Price</span>
            <p className={styles.priceValue}>{priceContent}</p>
            <span className={styles.priceNote}>VAT &amp; taxes included</span>
            {cancellationLabel && (
              <span
                className={`${styles.cancelNote}${
                  String(item?.cancel_policy || "").toLowerCase() === "refundable"
                    ? ` ${styles.cancelNoteRefundable}`
                    : ` ${styles.cancelNoteDanger}`
                }`}
              >
                {cancellationLabel}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleViewDetail(item)}
              className={styles.selectBtn}
            >
              View details
              <GoArrowRight aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const showIncludedTransfer =
    (isPackageMode || isEditMode) && Boolean(selectedData?.transfer);
  const listingTransfers = showIncludedTransfer
    ? (transfers || []).filter(
        (item) => !isSameTransfer(item, selectedData.transfer),
      )
    : transfers || [];

  return (
    <>
      <div className="container px-0">
        <div className={styles.transferGrid}>
          {showIncludedTransfer &&
            renderTransferCard(selectedData.transfer, "included-transfer", {
              isIncluded: true,
              priceContent: (
                <PriceDisplay
                  price={
                    Number(selectedData.transfer.fare) ||
                    Number(selectedData.transfer.price) ||
                    0
                  }
                  currency={selectedData.transfer.currency}
                />
              ),
            })}

          {listingTransfers.map((item, index) =>
            renderTransferCard(item, index, {
              priceContent: (
                <>
                  {item?.convertedCurrency} {item?.convertedPrice}
                </>
              ),
            }),
          )}
        </div>
      </div>

      <VehicleDetail
        showModal={!!selectedVehicle}
        handleCloseModal={() => setSelectedVehicle(null)}
        selectedTransferDetail={selectedVehicle}
        handleBookNow={() => handleBooking(selectedVehicle)}
        isPackageMode={isPackageMode}
        isEditMode={isEditMode}
        isSelecting={isSelecting}
      />
    </>
  );
}
