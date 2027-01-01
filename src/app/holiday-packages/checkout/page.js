"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useHolidayPackageStore } from "@/components/Store/HolidayPackageStore";
import { Button } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { FaHotel, FaPlane, FaCar, FaEdit, FaSuitcaseRolling, FaStar, FaExchangeAlt, FaUtensils, FaShieldAlt, FaInfoCircle } from "react-icons/fa";
import styles from "./checkout.module.css";
import moment from "moment";
import airline from "@/util/airlines.json"
import { IoAirplaneSharp, IoBedOutline, IoMoonOutline } from "react-icons/io5";
import Image from "next/image";
import { GoPerson } from "react-icons/go";
import { PiSuitcaseRolling } from "react-icons/pi";
import { GiGearStickPattern } from "react-icons/gi";
import { FaLocationDot } from "react-icons/fa6";
import { LuBadgeCheck, LuCircleCheck, LuHeadphones, LuShieldCheck, LuTag } from "react-icons/lu";
import GuestInformation from "@/components/HolidayPackages/Checkout/GuestInformation";
import FlightDetail from "@/components/Flights/FlightDetail";
import { groupSegments } from "@/components/Flights/Checkout/flightHelpers";
import { ConvertPrice } from "@/components/Currency/ConvertPrice";
import { useCurrency } from "@/util/currency";
import CheckoutTimer from "@/components/UmrahGetAway/Checkout/CheckoutTimer";
import { resolveTransferSearchLocation } from "@/util/resolveTransferSearchLocation";
import PackageBookingSteps from "@/components/HolidayPackages/PackageBookingSteps";
import VehicleDetail from "@/components/Transfer/Listing/VehicleDetail";

function getHotelStarCount(hotelData) {
  const raw =
    hotelData?.stars ??
    hotelData?.star_rating ??
    hotelData?.metadata?.stars ??
    "";
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(5, Math.round(value));
}

function getStayCancellationChip(policies) {
  if (!Array.isArray(policies) || policies.length === 0) return null;

  const sortedPolicies = [...policies].sort(
    (a, b) => moment.utc(a.from).valueOf() - moment.utc(b.from).valueOf(),
  );
  const now = moment.utc();
  const allDatesInFuture = sortedPolicies.every((policy) =>
    moment.utc(policy.from).isAfter(now),
  );

  if (allDatesInFuture) {
    return { label: "Free cancellation", type: "free" };
  }

  //   return { label: "Cancellation fee applies", type: "fee" };
}

function formatTransferTripLabel(value) {
  const tripType = String(value || "").trim().toLowerCase();
  if (!tripType) return "";
  if (tripType === "return" || tripType === "all-round" || tripType === "all-around" || tripType === "all round") {
    return "All round";
  }
  if (tripType === "one-way" || tripType === "oneway" || tripType === "one way") {
    return "One way";
  }
  return String(value).replace(/[_-]/g, " ");
}

export default function HolidayPackageCheckout() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clearPackageData, hydratePackageSession } = useHolidayPackageStore();
  const { currency, rates } = useCurrency();
  const packageIdFromUrl = searchParams.get("package_id");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPackageLoading, setIsPackageLoading] = useState(true);
  const [packageLoadError, setPackageLoadError] = useState("");
  const [showGuestInfo, setShowGuestInfo] = useState(1);
  const [showTransferDetails, setShowTransferDetails] = useState(false);
  const [checkoutExpiresAt, setCheckoutExpiresAt] = useState(null);
  const [checkoutTtlMinutes, setCheckoutTtlMinutes] = useState(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [selectedData, setSelectedData] = useState(null);
  const [packagePricing, setPackagePricing] = useState({
    hotelPrice: 0,
    hotelCurrency: "",
    flightPrice: 0,
    flightCurrency: "",
    transferPrice: 0,
    transferCurrency: "",
    totalPrice: 0,
    totalTravelers: 0,
  });
  const [packageConfig, setPackageConfig] = useState({
    selectedServices: { hotel: false, flight: false, transfer: false },
    searchData: {},
  });
  const expireNotifiedRef = useRef(false);
  const initStartedRef = useRef(false);

  const normalizeSelectedServices = useCallback((services, hotelData, flightData, transferData) => {
    const isHotel = (value) => value === "hotel" || value === "stay";
    const isFlight = (value) => value === "flight";
    const isTransfer = (value) => value === "transfer" || value === "car";

    if (Array.isArray(services)) {
      const keys = services.map((item) => String(item || "").toLowerCase());
      return {
        hotel: keys.some(isHotel),
        flight: keys.some(isFlight),
        transfer: keys.some(isTransfer),
      };
    }
    if (services && typeof services === "object") {
      return {
        hotel: !!(services.hotel || services.stay),
        flight: !!services.flight,
        transfer: !!(services.transfer || services.car),
      };
    }
    return {
      hotel: !!hotelData,
      flight: !!flightData,
      transfer: !!transferData,
    };
  }, []);

  const buildSearchDataFromRequest = useCallback((searchRequest) => {
    if (!searchRequest || typeof searchRequest !== "object") return {};

    const checkIn = searchRequest?.dates?.checkIn || searchRequest?.stayDates?.checkIn || "";
    const checkOut = searchRequest?.dates?.checkOut || searchRequest?.stayDates?.checkOut || "";
    const apiRooms = Array.isArray(searchRequest?.travelers?.rooms)
      ? searchRequest.travelers.rooms
      : [];
    const roomInfo = apiRooms[0] || {};
    const rooms = apiRooms.length
      ? apiRooms.map((room) => ({
        adults: Number(room?.adults || 1),
        children: Number(room?.children || 0),
        childrenAges: Array.isArray(room?.childrenAges)
          ? room.childrenAges
          : Array.isArray(room?.child_ages)
            ? room.child_ages
            : Array.from({ length: Number(room?.children || 0) }, () => 8),
        infants: Number(room?.infants || 0),
      }))
      : [
        {
          adults: Number(searchRequest?.travelers?.simple?.adults || 1),
          children: Number(searchRequest?.travelers?.simple?.children || 0),
          childrenAges: Array.from(
            { length: Number(searchRequest?.travelers?.simple?.children || 0) },
            () => 8
          ),
          infants: Number(searchRequest?.travelers?.simple?.infantsLap || 0),
        },
      ];

    return {
      dates: { checkIn, checkOut },
      rooms,
      totalGuests: {
        adults: Number(roomInfo.adults || searchRequest?.travelers?.simple?.adults || 1),
        children: Number(roomInfo.children || searchRequest?.travelers?.simple?.children || 0),
        infants: Number(
          roomInfo.infants ||
          searchRequest?.travelers?.simple?.infantsLap ||
          0
        ),
      },
      hotel: {
        city: searchRequest?.hotelDestination?.city || searchRequest?.goingTo?.city || "",
        location:
          searchRequest?.hotelDestination?.location ||
          searchRequest?.hotelDestinationLabel ||
          searchRequest?.goingTo?.location ||
          "",
        lat: searchRequest?.hotelDestination?.latitude || searchRequest?.goingTo?.latitude || "",
        lng: searchRequest?.hotelDestination?.longitude || searchRequest?.goingTo?.longitude || "",
        country:
          searchRequest?.hotelDestination?.countryCode ||
          searchRequest?.goingTo?.countryCode ||
          "",
        dates: { checkIn, checkOut },
      },
      flight: {
        from: searchRequest?.leavingFrom?.airportCode || "",
        to: searchRequest?.goingTo?.airportCode || "",
        dates: { depart: checkIn, return: checkOut },
        tripType: "Return",
        cabinClass: searchRequest?.economyClass === "economy" ? "Y" : "Y",
        fromLocation: {
          city: searchRequest?.leavingFrom?.city || "",
          location: searchRequest?.leavingFrom?.location || "",
          lat: searchRequest?.leavingFrom?.latitude || "",
          lng: searchRequest?.leavingFrom?.longitude || "",
          country: searchRequest?.leavingFrom?.countryCode || "",
          airportCode: searchRequest?.leavingFrom?.airportCode || "",
        },
        toLocation: {
          city: searchRequest?.goingTo?.city || "",
          location: searchRequest?.goingTo?.location || "",
          lat: searchRequest?.goingTo?.latitude || "",
          lng: searchRequest?.goingTo?.longitude || "",
          country: searchRequest?.goingTo?.countryCode || "",
          airportCode: searchRequest?.goingTo?.airportCode || "",
        },
      },
      transfer: {
        pickup: {
          city: searchRequest?.transferPickup?.city || "",
          location: searchRequest?.transferPickup?.location || "",
          lat: searchRequest?.transferPickup?.latitude || "",
          lng: searchRequest?.transferPickup?.longitude || "",
          country: searchRequest?.transferPickup?.countryCode || "",
        },
        dropoff: {
          city: searchRequest?.transferDropoff?.city || "",
          location: searchRequest?.transferDropoff?.location || "",
          lat: searchRequest?.transferDropoff?.latitude || "",
          lng: searchRequest?.transferDropoff?.longitude || "",
          country: searchRequest?.transferDropoff?.countryCode || "",
        },
        dates: { pickup: checkOut },
      },
    };
  }, []);

  const normalizeHotelForStore = useCallback((hotel) => {
    if (!hotel) return { hotelData: null, selectedRooms: [] };

    const adultsPerRoom =
      Number(hotel?.search_criteria?.adults) ||
      Number(hotel?.search_criteria?.adult) ||
      2;
    const childrenPerRoom =
      Number(hotel?.search_criteria?.children) ||
      Number(hotel?.search_criteria?.child) ||
      0;

    const normalizedRooms = Array.isArray(hotel?.rooms)
      ? hotel.rooms.map((room, index) => ({
        id: room?.room_number || index + 1,
        name: room?.room_type || `Room ${index + 1}`,
        rates: [
          {
            rate_key: room?.rate_key || `${hotel?.offer?.id || "hotel"}_${index + 1}`,
            board_name: room?.board_name || "",
            currency: room?.currency || hotel?.currency || "GBP",
            price: Number(room?.unit_price ?? room?.price ?? 0),
            adults: adultsPerRoom,
            children: childrenPerRoom,
            cancellation_policies:
              room?.cancellation_policies ||
              room?.rates?.[0]?.cancellation_policies ||
              [],
            metadata: {
              room_type_id: room?.room_number || index + 1,
            },
            is_selected: true,
          },
        ],
      }))
      : [];

    const selectedRooms = Array.isArray(hotel?.rooms)
      ? hotel.rooms.map((room, index) => ({
        roomId: room?.room_number || index + 1,
        ratekey: room?.rate_key || `${hotel?.offer?.id || "hotel"}_${index + 1}`,
        qty: Number(room?.quantity || 1),
        roomTypeId: room?.room_number || index + 1,
        boardTypeId: "",
        adults: adultsPerRoom,
        children: Array.from({ length: childrenPerRoom }, () => ({ age: 8 })),
      }))
      : [];

    return {
      hotelData: {
        hotel_name: hotel?.name || hotel?.offer?.name || "",
        checkIn: hotel?.check_in || hotel?.offer?.checkIn || "",
        checkOut: hotel?.check_out || hotel?.offer?.checkOut || "",
        city: hotel?.offer?.city || hotel?.city || "",
        address: hotel?.offer?.address || hotel?.address || "",
        stars:
          hotel?.star_rating ||
          hotel?.stars ||
          hotel?.metadata?.stars ||
          hotel?.offer?.star_rating ||
          hotel?.offer?.stars ||
          hotel?.offer?.metadata?.stars ||
          "",
        provider: hotel?.offer?.provider || hotel?.provider || "",
        hotel_code: hotel?.offer?.hotel_code || hotel?.offer?.id || hotel?.hotel_code || "",
        main_images:
          hotel?.main_images ||
          hotel?.offer?.main_images ||
          hotel?.images ||
          hotel?.offer?.images ||
          [],
        rooms: normalizedRooms,
      },
      selectedRooms,
    };
  }, []);

  const normalizeTransferForStore = useCallback((transfer) => {
    if (!transfer) return null;
    const offer = transfer?.offer || transfer;
    const fare = Number(offer?.fare ?? transfer?.fare ?? 0);
    const currency = offer?.currency || transfer?.currency || "";
    const searchCriteria =
      transfer?.search_criteria || offer?.search_criteria || {};
    const searchParams =
      transfer?.searchParams ||
      offer?.searchParams ||
      (searchCriteria.pickup_location || searchCriteria.pickup_date
        ? {
          pickupLocation: searchCriteria.pickup_location,
          dropoffLocation: searchCriteria.dropoff_location,
          pickupDate: searchCriteria.pickup_date,
          pickupTime: searchCriteria.pickup_time,
          dropoffDate: searchCriteria.dropoff_date,
          dropoffTime: searchCriteria.dropoff_time,
          passengers: searchCriteria.passengers,
          transferType: searchCriteria.transfer_type,
          fromLat: searchCriteria.pickup_lat,
          fromLng: searchCriteria.pickup_lng,
          fromCountry: searchCriteria.pickup_country,
        }
        : null);
    return {
      ...offer,
      fare,
      currency,
      price: fare,
      vehicle_image: offer?.vehicle_image || transfer?.vehicle_image || null,
      vehicle_details: {
        name: "Transfer",
        vehicle_description: null,
        passenger_capacity: 1,
        luggage_capacity: 0,
        transmission_type: "-",
        ...(offer?.vehicle_details || {}),
        name:
          offer?.vehicle_details?.name ||
          transfer?.vehicle_name ||
          offer?.vehicle_name ||
          "Transfer",
      },
      searchParams,
      search_criteria: Object.keys(searchCriteria).length ? searchCriteria : undefined,
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [showGuestInfo]);

  useEffect(() => {
    let cancelled = false;

    const loadPackageFromDetailsApi = async () => {
      if (!packageIdFromUrl) {
        notifications.show({
          title: "Missing package",
          message: "Package ID is missing in the URL.",
          color: "red",
        });
        setIsPackageLoading(false);
        setPackageLoadError("Package ID is missing in the URL.");
        setSelectedData(null);
        return;
      }

      setIsPackageLoading(true);
      setPackageLoadError("");
      setSelectedData(null);
      initStartedRef.current = false;

      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/holiday-packages/details?package_id=${encodeURIComponent(packageIdFromUrl)}`,
          {
            cache: "no-store",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
          },
        );
        const data = await response.json();
        const content = data?.Content ?? data?.data ?? data;

        if (data?.Success === false || !content) {
          throw new Error(
            data?.Description ||
            data?.Title ||
            "Failed to load package details.",
          );
        }

        if (cancelled) return;

        const hotelRaw = content?.hotel || null;
        const flightRaw = content?.flight || null;
        const transferRaw = content?.transfer || null;
        const selectedServices = normalizeSelectedServices(
          content?.services,
          hotelRaw,
          flightRaw,
          transferRaw,
        );
        const searchData =
          content?.searchData ||
          content?.search_data ||
          buildSearchDataFromRequest(content?.search_request);
        const packagePricingInfo = content?.pricing || {};
        const packageCurrency =
          content?.currency || packagePricingInfo?.currency || "";
        const { hotelData, selectedRooms } = normalizeHotelForStore(hotelRaw);
        const flightData = flightRaw?.offer || flightRaw || null;
        const transferData = normalizeTransferForStore(transferRaw);

        if (transferData && packageCurrency) {
          const fromCurrency = transferData.currency || packageCurrency;
          if (fromCurrency !== packageCurrency && rates?.[fromCurrency] && rates?.[packageCurrency]) {
            const converted = ConvertPrice(
              transferData.fare,
              fromCurrency,
              packageCurrency,
              rates,
            );
            transferData.fare = Number(converted.newprice) || transferData.fare;
            transferData.currency = converted.newcurrency || packageCurrency;
            transferData.price = transferData.fare;
          } else {
            transferData.currency = fromCurrency === packageCurrency
              ? packageCurrency
              : fromCurrency;
            transferData.price = transferData.fare;
          }
        }

        const checkIn =
          content?.search_request?.dates?.checkIn ||
          hotelRaw?.check_in ||
          hotelRaw?.offer?.checkIn ||
          "";
        const checkOut =
          content?.search_request?.dates?.checkOut ||
          hotelRaw?.check_out ||
          hotelRaw?.offer?.checkOut ||
          "";
        const totalTravelers =
          packagePricingInfo?.total_travelers ||
          content?.search_request?.travelers?.rooms?.reduce(
            (acc, room) =>
              acc +
              Number(room?.adults || 0) +
              Number(room?.children || 0) +
              Number(room?.infants || 0),
            0,
          ) ||
          (Number(content?.search_request?.travelers?.simple?.adults || 0) +
            Number(content?.search_request?.travelers?.simple?.children || 0) +
            Number(content?.search_request?.travelers?.simple?.infantsLap || 0)) ||
          0;
        const totalNights =
          packagePricingInfo?.total_nights ||
          (checkIn && checkOut
            ? moment(checkOut).diff(moment(checkIn), "days")
            : 0) ||
          0;

        const hotelPrice =
          Number(packagePricingInfo?.hotel_price) ||
          Number(
            hotelRaw?.rooms?.reduce(
              (sum, room) =>
                sum +
                Number(room?.unit_price ?? room?.price ?? 0) *
                Number(room?.quantity || 1),
              0,
            ),
          ) ||
          0;
        const flightPrice =
          Number(packagePricingInfo?.flight_price) ||
          Number(flightData?.pricing?.total_amount) ||
          0;
        const transferPrice =
          Number(transferData?.fare) ||
          Number(packagePricingInfo?.transfer_price) ||
          0;
        const hotelCurrency =
          packageCurrency ||
          hotelRaw?.currency ||
          hotelRaw?.rooms?.[0]?.currency ||
          "";
        const flightCurrency =
          packageCurrency || flightData?.pricing?.currency || "";
        if (transferData) {
          if (!Number(transferData.fare) && transferPrice) {
            transferData.fare = transferPrice;
          }
          transferData.price = Number(transferData.fare) || transferPrice;
          if (packageCurrency && (!transferData.currency || transferData.currency === packageCurrency)) {
            transferData.currency = packageCurrency;
          }
        }
        const transferCurrency =
          transferData?.currency || packageCurrency || "";
        const totalPrice =
          Number(packagePricingInfo?.total_price) ||
          hotelPrice + flightPrice + transferPrice;

        const nextSelectedData = {
          packageInfo: {
            package_id: content?.package_id || packageIdFromUrl,
            currency: packageCurrency,
            hotel_price: hotelPrice,
            flight_price: flightPrice,
            transfer_price: transferPrice,
            total_price: totalPrice,
            price_per_person: Number(packagePricingInfo?.price_per_person) || 0,
            total_travelers: totalTravelers,
            total_nights: totalNights,
            savings: packagePricingInfo?.savings || 0,
          },
          hotel:
            selectedServices?.hotel && hotelData
              ? { hotelData, selectedRoom: selectedRooms }
              : null,
          flight: selectedServices?.flight && flightData ? flightData : null,
          transfer:
            selectedServices?.transfer && transferData ? transferData : null,
        };

        const nextPackagePricing = {
          hotelPrice,
          hotelCurrency,
          flightPrice,
          flightCurrency,
          transferPrice,
          transferCurrency,
          totalPrice,
          totalTravelers,
        };
        hydratePackageSession({
          selectedServices,
          searchData,
          selectedData: nextSelectedData,
          packagePricing: nextPackagePricing,
        });
        const hydrated = useHolidayPackageStore.getState();
        setSelectedData(hydrated.selectedData || nextSelectedData);
        setPackageConfig(hydrated.packageConfig || {
          selectedServices,
          searchData,
        });
        setPackagePricing({
          ...(hydrated.packagePricing || nextPackagePricing),
          totalTravelers,
        });

        if (content?.checkout_expires_at) {
          setCheckoutExpiresAt(content.checkout_expires_at);
          setCheckoutTtlMinutes(content?.checkout_ttl_minutes ?? null);
        }
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to fetch package details:", error);
        const errorMessage = error?.message || "Unable to load package details.";
        notifications.show({
          title: "Unable to load package",
          message: errorMessage,
          color: "red",
        });
        setPackageLoadError(errorMessage);
        setSelectedData(null);
      } finally {
        if (!cancelled) setIsPackageLoading(false);
      }
    };

    loadPackageFromDetailsApi();

    return () => {
      cancelled = true;
    };
  }, [
    packageIdFromUrl,
    hydratePackageSession,
    normalizeSelectedServices,
    buildSearchDataFromRequest,
    normalizeHotelForStore,
    normalizeTransferForStore,
  ]);

  const markSessionExpired = useCallback((showToast = true) => {
    setSessionExpired(true);
    if (!showToast || expireNotifiedRef.current) return;
    expireNotifiedRef.current = true;
    notifications.show({
      title: "Checkout session expired",
      message:
        "Your reserved package, price, and availability are no longer held. Search again to continue with the latest options.",
      color: "red",
    });
  }, []);

  const handleCheckoutExpire = useCallback(() => {
    markSessionExpired(true);
  }, [markSessionExpired]);

  const handleTimerGoToSearch = useCallback(() => {
    router.push("/");
  }, [router]);

  useEffect(() => {
    const packageId = selectedData?.packageInfo?.package_id;
    if (!packageId || initStartedRef.current) return;
    initStartedRef.current = true;

    const initCheckoutSession = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/holiday-packages/checkout/init`,
          {
            method: "POST",
            cache: "no-store",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ package_id: packageId }),
          },
        );
        const data = await response.json();

        if (data.Success && data?.Content?.checkout_expires_at) {
          setCheckoutExpiresAt(data.Content.checkout_expires_at);
          setCheckoutTtlMinutes(data.Content.checkout_ttl_minutes ?? null);
        } else {
          // Already expired — modal/banner only, no toast spam
          expireNotifiedRef.current = true;
          setCheckoutExpiresAt(new Date().toISOString());
          setSessionExpired(true);
        }
      } catch (err) {
        console.error("Error initializing checkout session:", err);
        expireNotifiedRef.current = true;
        setCheckoutExpiresAt(new Date().toISOString());
        setSessionExpired(true);
      }
    };

    // initCheckoutSession();
  }, [selectedData?.packageInfo?.package_id, markSessionExpired]);

  // const handleRemoveService = (serviceType) => {
  //   const validation = validatePackage();

  //   // Check if removing would leave less than 2 services
  //   const currentServiceCount = Object.values(packageConfig.selectedServices)
  //     .filter(Boolean).length;

  //   if (currentServiceCount <= 2) {
  //     notifications.show({
  //       title: "Cannot Remove",
  //       message: "Package must have at least 2 services",
  //       color: "orange",
  //     });
  //     return;
  //   }

  //   removeService(serviceType);
  //   notifications.show({
  //     title: "Service Removed",
  //     message: `${serviceType} has been removed from your package`,
  //     color: "blue",
  //   });
  // };

  const handleChangeService = (serviceType) => {
    const packageId = selectedData?.packageInfo?.package_id || "";

    // Change room/hotel — keep packageMode so detail opens in package edit context
    if (serviceType === "hotel") {
      const hotel = selectedData?.hotel?.hotelData || {};
      const hotelName = hotel.hotel_name || hotel.name || "hotel";
      const hotelId = hotel.hotel_code || hotel.id || "";
      const provider = hotel.provider || "";
      if (!hotelId) {
        notifications.show({
          title: "Hotel unavailable",
          message: "Hotel details are missing. Please reload checkout and try again.",
          color: "orange",
        });
        return;
      }
      const params = new URLSearchParams({
        packageId: String(packageId),
        id: String(hotelId),
        code: provider,
        packageMode: "true",
        edit: "true",
      });
      router.push(`/hotels/${makingSlug(hotelName)}?${params.toString()}`);
      return;
    }

    // For flight, build URL with search parameters
    if (serviceType === "flight") {
      const flightData = packageConfig.searchData.flight || {};
      const dates = packageConfig.searchData.dates || {};
      const guests = packageConfig.searchData.totalGuests || {};
      const tripType = flightData.tripType === "OneWay" ? "OneWay" : "Return";
      const departureDate = flightData.dates?.depart || dates.checkIn || "";
      const returnDate = tripType === "OneWay"
        ? ""
        : (flightData.dates?.return || dates.checkOut || "");

      const params = new URLSearchParams();
      params.append("packageMode", "true");
      params.append("edit", "true");
      if (packageId) params.append("packageId", packageId);
      params.append("DepartureCode", flightData.from || "");
      params.append("ArrivalCode", flightData.to || "");
      params.append("DepartureDate", departureDate);
      if (returnDate) params.append("ReturnDate", returnDate);
      params.append("adult", guests.adults || 1);
      params.append("child", guests.children || 0);
      params.append("infant", guests.infants || 0);
      params.append("CabinType", flightData.cabinClass || "Y");
      params.append("AirTripType", tripType);

      router.push(`/flights?${params.toString()}`);
      return;
    }

    // For transfer, build URL with search parameters
    if (serviceType === "transfer") {
      const hotelData = packageConfig.searchData.hotel || {};
      const flightData = packageConfig.searchData.flight || {};
      const transferData = packageConfig.searchData.transfer || {};
      const dates = packageConfig.searchData.dates || {};
      const guests = packageConfig.searchData.totalGuests || {};

      // Pickup: prefer hotel; fallback arrival/departure airport
      let pickupLat, pickupLng, pickupLocation, pickupCountry;
      let dropoffLat, dropoffLng, dropoffLocation, dropoffCountry;

      if (hotelData.lat && hotelData.lng) {
        pickupLat = hotelData.lat;
        pickupLng = hotelData.lng;
        pickupLocation = resolveTransferSearchLocation(hotelData);
        pickupCountry = hotelData.country;
      } else if (flightData.toLocation?.lat) {
        pickupLat = flightData.toLocation.lat;
        pickupLng = flightData.toLocation.lng;
        pickupLocation = resolveTransferSearchLocation(flightData.toLocation);
        pickupCountry = flightData.toLocation.country;
      } else if (flightData.fromLocation?.lat) {
        pickupLat = flightData.fromLocation.lat;
        pickupLng = flightData.fromLocation.lng;
        pickupLocation = resolveTransferSearchLocation(flightData.fromLocation);
        pickupCountry = flightData.fromLocation.country;
      }

      // When hotel is pickup, use arrival airport as dropoff when available
      if (hotelData.lat && hotelData.lng && flightData.toLocation?.lat) {
        dropoffLat = flightData.toLocation.lat;
        dropoffLng = flightData.toLocation.lng;
        dropoffLocation = resolveTransferSearchLocation(flightData.toLocation);
        dropoffCountry = flightData.toLocation.country;
      }

      const passengerCount =
        Number(guests.adults || 0) + Number(guests.children || 0) || 1;

      const params = new URLSearchParams();
      params.append("packageMode", "true");
      params.append("edit", "true");
      if (packageId) params.append("packageId", packageId);
      params.append("transferType", "all-round");
      params.append("pickupLatitude", pickupLat || "");
      params.append("pickupLongitude", pickupLng || "");
      params.append("pickupLocation", pickupLocation || "");
      params.append("fromCountry", pickupCountry || "");
      params.append("dropoffLatitude", dropoffLat || "");
      params.append("dropoffLongitude", dropoffLng || "");
      params.append("dropoffLocation", dropoffLocation || "");
      params.append("toCountry", dropoffCountry || "");
      params.append(
        "pickupDate",
        transferData.dates?.pickup
        || transferData.dates?.check_in
        || hotelData.dates?.checkIn
        || dates.checkIn
        || hotelData.dates?.checkOut
        || dates.checkOut
        || ""
      );
      params.append("pickupTime", transferData.dates?.pickupTime || "10:00");
      params.append("passengers", String(passengerCount));

      router.push(`/transfers?${params.toString()}`);
      return;
    }
  };
  const makingSlug = (name) => {
    return String(name || "hotel")
      .toLowerCase()
      .replace(/ /g, "-")
      .replace(/[^\w-]+/g, "");
  };
  const handleProceedToPayment = async () => {
    if (sessionExpired) {
      notifications.show({
        title: "Checkout session expired",
        message: "Please search again to continue with the latest package options.",
        color: "red",
      });
      return;
    }

    const validation = (() => {
      const errors = [];
      const selectedCount = Object.values(
        packageConfig?.selectedServices || {},
      ).filter(Boolean).length;

      if (selectedCount < 2) {
        errors.push("At least 2 services must be selected");
      }

      Object.entries(packageConfig?.selectedServices || {}).forEach(
        ([service, isSelected]) => {
          if (isSelected && !selectedData?.[service]) {
            errors.push(`${service} must be selected`);
          }
        },
      );

      return { isValid: errors.length === 0, errors };
    })();

    if (!validation.isValid) {
      notifications.show({
        title: "Invalid Package",
        message: validation.errors.join(", "),
        color: "red",
      });
      return;
    }
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setShowGuestInfo(2);
    }, 2000);

  };
  const clearDataAndRedirect = () => {
    clearPackageData();
    router.push("/");
  };
  const packageStep = showGuestInfo === 2 ? 6 : 5;

  if (isPackageLoading) {
    return (
      <>
        <PackageBookingSteps current={5} band />
        <div className={`${styles.page} ${styles.checkoutSkeletonPage}`}>
          <div className={styles.inner}>
            <div className={styles.layout}>
              <div className={styles.mainCol}>
                <div>
                  <header className={styles.checkoutSkeletonHeader}>
                    <div className={styles.checkoutSkeletonBrandRow}>
                      <div className={styles.checkoutSkeletonLineLg} />
                      <div className={styles.checkoutSkeletonLineSm} />
                    </div>
                    <div className={styles.checkoutSkeletonProgressRow}>
                      <div className={styles.checkoutSkeletonStepper}>
                        <div className={styles.checkoutSkeletonStep}>
                          <div className={styles.checkoutSkeletonStepCircle} />
                          <div className={styles.checkoutSkeletonStepText} />
                        </div>
                        <div className={styles.checkoutSkeletonStep}>
                          <div className={styles.checkoutSkeletonStepCircle} />
                          <div className={styles.checkoutSkeletonStepText} />
                        </div>
                      </div>
                      <div className={styles.checkoutSkeletonTimer} />
                    </div>
                  </header>
                </div>

                <div className={styles.checkoutSkeletonHotelCard}>
                  <div className={styles.checkoutSkeletonHotelMedia} />
                  <div className={styles.checkoutSkeletonHotelBody}>
                    <div className={styles.checkoutSkeletonHotelTop}>
                      <div className={styles.checkoutSkeletonHotelCopy}>
                        <div className={styles.checkoutSkeletonLineXs} />
                        <div className={styles.checkoutSkeletonLineMd} />
                        <div className={styles.checkoutSkeletonLineSm} />
                      </div>
                      <div className={styles.checkoutSkeletonButton} />
                    </div>
                    <div className={styles.checkoutSkeletonHotelDates}>
                      <div>
                        <div className={styles.checkoutSkeletonLineXs} />
                        <div className={styles.checkoutSkeletonLineMd} />
                      </div>
                      <div className={styles.checkoutSkeletonHotelNights} />
                      <div className={styles.checkoutSkeletonHotelDateEnd}>
                        <div className={styles.checkoutSkeletonLineXs} />
                        <div className={styles.checkoutSkeletonLineMd} />
                      </div>
                    </div>
                    <div className={styles.checkoutSkeletonChipRow}>
                      <div className={styles.checkoutSkeletonChip} />
                      <div className={styles.checkoutSkeletonChip} />
                      <div className={styles.checkoutSkeletonChip} />
                      <div className={styles.checkoutSkeletonChip} />
                    </div>
                  </div>
                </div>

                <div className={styles.checkoutSkeletonFlightCard}>
                  {[0, 1].map((leg) => (
                    <div key={leg} className={styles.checkoutSkeletonFlightLeg}>
                      <div className={styles.checkoutSkeletonFlightTop}>
                        <div className={styles.checkoutSkeletonFlightCopy}>
                          <div className={styles.checkoutSkeletonLineXs} />
                          <div className={styles.checkoutSkeletonFlightNameRow}>
                            <div className={styles.checkoutSkeletonBadge} />
                            <div>
                              <div className={styles.checkoutSkeletonLineMd} />
                              <div className={styles.checkoutSkeletonLineXs} />
                            </div>
                          </div>
                        </div>
                        {leg === 0 && (
                          <div className={styles.checkoutSkeletonFlightActions}>
                            <div className={styles.checkoutSkeletonButton} />
                            <div className={styles.checkoutSkeletonButton} />
                          </div>
                        )}
                      </div>
                      <div className={styles.checkoutSkeletonFlightTimeline}>
                        <div>
                          <div className={styles.checkoutSkeletonLineMd} />
                          <div className={styles.checkoutSkeletonLineXs} />
                        </div>
                        <div className={styles.checkoutSkeletonFlightMid}>
                          <div className={styles.checkoutSkeletonLineXs} />
                          <div className={styles.checkoutSkeletonFlightTrack} />
                          <div className={styles.checkoutSkeletonLineXs} />
                        </div>
                        <div className={styles.checkoutSkeletonHotelDateEnd}>
                          <div className={styles.checkoutSkeletonLineMd} />
                          <div className={styles.checkoutSkeletonLineXs} />
                        </div>
                      </div>
                      <div className={styles.checkoutSkeletonChipRow}>
                        <div className={styles.checkoutSkeletonChip} />
                        <div className={styles.checkoutSkeletonChip} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className={styles.checkoutSkeletonTransferCard}>
                  <div className={styles.checkoutSkeletonTransferMedia} />
                  <div className={styles.checkoutSkeletonTransferCopy}>
                    <div className={styles.checkoutSkeletonLineXs} />
                    <div className={styles.checkoutSkeletonLineMd} />
                    <div className={styles.checkoutSkeletonLineSm} />
                    <div className={styles.checkoutSkeletonChipRow}>
                      <div className={styles.checkoutSkeletonChip} />
                      <div className={styles.checkoutSkeletonChip} />
                      <div className={styles.checkoutSkeletonChip} />
                    </div>
                  </div>
                  <div className={styles.checkoutSkeletonTransferActions}>
                    <div className={styles.checkoutSkeletonButton} />
                    <div className={styles.checkoutSkeletonButton} />
                  </div>
                </div>
              </div>

              <aside className={styles.sidebar}>
                <div className={styles.checkoutSkeletonSummary}>
                  <div className={styles.checkoutSkeletonSummaryHero}>
                    <div className={styles.checkoutSkeletonHeroBadge} />
                    <div className={styles.checkoutSkeletonHeroRoute} />
                    <div className={styles.checkoutSkeletonHeroMeta} />
                  </div>
                  <div className={styles.checkoutSkeletonSummaryBody}>
                    {[0, 1, 2].map((item) => (
                      <div key={item} className={styles.checkoutSkeletonSummaryService}>
                        <div className={styles.checkoutSkeletonSummaryThumb} />
                        <div className={styles.checkoutSkeletonSummaryCopy}>
                          <div className={styles.checkoutSkeletonLineXs} />
                          <div className={styles.checkoutSkeletonLineMd} />
                          <div className={styles.checkoutSkeletonLineXs} />
                        </div>
                      </div>
                    ))}
                    <div className={styles.checkoutSkeletonPriceRow} />
                    <div className={styles.checkoutSkeletonPriceRow} />
                    <div className={styles.checkoutSkeletonPriceRow} />
                    <div className={styles.checkoutSkeletonDivider} />
                    <div className={styles.checkoutSkeletonPriceRow} />
                    <div className={styles.checkoutSkeletonTotal} />
                    <div className={styles.checkoutSkeletonHelp} />
                    <div className={styles.checkoutSkeletonCta} />
                    <div className={styles.checkoutSkeletonCtaSecondary} />
                  </div>
                </div>

                <div className={styles.checkoutSkeletonTrust}>
                  <div className={styles.checkoutSkeletonTrustHeader}>
                    <div className={styles.checkoutSkeletonTrustIcon} />
                    <div className={styles.checkoutSkeletonLineMd} />
                  </div>
                  <div className={styles.checkoutSkeletonTrustList}>
                    {[0, 1, 2, 3].map((item) => (
                      <div key={item} className={styles.checkoutSkeletonTrustItem}>
                        <div className={styles.checkoutSkeletonTrustIcon} />
                        <div className={styles.checkoutSkeletonSummaryCopy}>
                          <div className={styles.checkoutSkeletonLineMd} />
                          <div className={styles.checkoutSkeletonLineSm} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={styles.checkoutSkeletonTrustHelp}>
                    <div className={styles.checkoutSkeletonTrustIcon} />
                    <div className={styles.checkoutSkeletonSummaryCopy}>
                      <div className={styles.checkoutSkeletonLineMd} />
                      <div className={styles.checkoutSkeletonLineSm} />
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!selectedData) {
    return (
      <>
        <PackageBookingSteps current={packageStep} band />
        <div className={styles.page}>
          <div className={styles.inner}>
            <div className={styles.serviceCard}>
              <h2 className={styles.serviceTitle}>Unable to load package</h2>
              <p className={styles.serviceMeta}>
                {packageLoadError || "No active package found for this checkout link."}
              </p>
              <Button mt="md" onClick={() => router.push("/")}>
                Go to home
              </Button>
            </div>
          </div>
        </div>
      </>
    );
  }
  const convertToNumber = (amount, fromCurrency) => {
    if (!amount) return 0;
    if (!fromCurrency || currency === fromCurrency || !rates[fromCurrency] || !rates[currency]) {
      return Number(amount);
    }
    const conversion = ConvertPrice(amount, fromCurrency, currency, rates);
    return parseFloat(conversion.newprice);
  };

  const handlePriceConversion = (amount, fromCurrency) => {
    const converted = convertToNumber(amount, fromCurrency);
    const displayCurrency = (fromCurrency && rates[fromCurrency] && rates[currency]) ? currency : (fromCurrency || currency);
    return displayCurrency + ' ' + converted.toFixed(2);
  };

  const formatHotelStayPrice = (amount, fromCurrency) => {
    const converted = convertToNumber(amount, fromCurrency);
    const displayCurrency = (fromCurrency && rates[fromCurrency] && rates[currency]) ? currency : (fromCurrency || currency);
    try {
      return new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: displayCurrency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(converted);
    } catch {
      return handlePriceConversion(amount, fromCurrency);
    }
  };

  const calculatedTotalNumber = (
    (selectedData.hotel ? convertToNumber(packagePricing.hotelPrice, packagePricing.hotelCurrency) : 0) +
    (selectedData.flight ? convertToNumber(packagePricing.flightPrice, packagePricing.flightCurrency) : 0) +
    (selectedData.transfer ? convertToNumber(packagePricing.transferPrice, packagePricing.transferCurrency) : 0)
  );
  const calculatedTotal = calculatedTotalNumber.toFixed(2);

  const totalPax =
    Number(packagePricing?.totalTravelers) ||
    Number(selectedData?.packageInfo?.total_travelers) ||
    Number(packageConfig?.searchData?.totalGuests?.adults || 0) +
    Number(packageConfig?.searchData?.totalGuests?.children || 0) +
    Number(packageConfig?.searchData?.totalGuests?.infants || 0) ||
    0;
  const averagePerPerson =
    totalPax > 0 ? calculatedTotalNumber / totalPax : 0;
  const flightAdults = Number(packageConfig?.searchData?.totalGuests?.adults || 0);
  const flightChildren = Number(packageConfig?.searchData?.totalGuests?.children || 0);
  const flightInfants = Number(packageConfig?.searchData?.totalGuests?.infants || 0);
  const flightGuestBits = [
    flightAdults > 0 ? `${flightAdults} ${flightAdults === 1 ? "adult" : "adults"}` : "",
    flightChildren > 0 ? `${flightChildren} ${flightChildren === 1 ? "child" : "children"}` : "",
    flightInfants > 0 ? `${flightInfants} ${flightInfants === 1 ? "infant" : "infants"}` : "",
  ].filter(Boolean);
  const flightPriceLabel = flightGuestBits.length
    ? `Flight`
    : "Flight";

  const hotelNights = selectedData?.hotel?.hotelData
    ? moment(selectedData.hotel.hotelData.checkOut).diff(moment(selectedData.hotel.hotelData.checkIn), 'days')
    : 0;
  const hotelStarCount = getHotelStarCount(selectedData?.hotel?.hotelData);
  const hotelLocationText =
    selectedData?.hotel?.hotelData?.address ||
    selectedData?.hotel?.hotelData?.city ||
    "";
  const selectedHotelStayItems = (selectedData?.hotel?.hotelData?.rooms || [])
    .filter((item) => selectedData?.hotel?.selectedRoom?.some((room) => room?.roomId === item.id))
    .flatMap((item) =>
      (item?.rates || [])
        .filter((rate) => selectedData?.hotel?.selectedRoom?.some((room) => room?.ratekey === rate.rate_key))
        .map((rateItem) => ({
          roomName: item?.name || "",
          boardName: rateItem?.board_name || "",
          cancellation: getStayCancellationChip(
            rateItem?.cancellation_policies || item?.cancellation_policies,
          ),
        })),
    );
  const hotelCancellationChips = selectedHotelStayItems
    .map((item) => item.cancellation)
    .filter(Boolean)
    .filter((chip, index, list) => list.findIndex((item) => item.label === chip.label) === index);
  const transferTripLabel = formatTransferTripLabel(
    selectedData?.transfer?.searchParams?.transferType ||
    selectedData?.transfer?.search_criteria?.transfer_type ||
    selectedData?.transfer?.trip_type ||
    packageConfig?.searchData?.transfer?.transferType,
  );
  const transferPickupText =
    selectedData?.transfer?.searchParams?.pickupLocation ||
    selectedData?.transfer?.search_criteria?.pickup_location ||
    selectedData?.transfer?.locations?.[0]?.pickup_address ||
    selectedData?.transfer?.locations?.[0]?.pickup_city ||
    packageConfig?.searchData?.transfer?.pickup?.location ||
    packageConfig?.searchData?.transfer?.pickup?.city ||
    "";
  const transferDropoffText =
    selectedData?.transfer?.searchParams?.dropoffLocation ||
    selectedData?.transfer?.search_criteria?.dropoff_location ||
    selectedData?.transfer?.locations?.[0]?.dropoff_address ||
    selectedData?.transfer?.locations?.[0]?.dropoff_city ||
    packageConfig?.searchData?.transfer?.dropoff?.location ||
    packageConfig?.searchData?.transfer?.dropoff?.city ||
    "";
  const transferPassengerCapacity = selectedData?.transfer?.vehicle_details?.passenger_capacity;
  const transferLuggageCapacity = selectedData?.transfer?.vehicle_details?.luggage_capacity;
  const transferTransmission = String(selectedData?.transfer?.vehicle_details?.transmission_type || "").trim();
  const summaryHeroImage = selectedData?.hotel?.hotelData?.main_images?.[0]?.url || "";
  const summaryFromCity =
    packageConfig?.searchData?.flight?.fromLocation?.city ||
    selectedData?.flight?.segments?.[0]?.departure?.city ||
    "";
  const summaryToCity =
    packageConfig?.searchData?.goingTo?.city ||
    packageConfig?.searchData?.flight?.toLocation?.city ||
    selectedData?.hotel?.hotelData?.city ||
    selectedData?.flight?.segments?.[selectedData?.flight?.segments?.length - 1]?.arrival?.city ||
    "";
  const summaryCheckIn =
    selectedData?.hotel?.hotelData?.checkIn ||
    packageConfig?.searchData?.dates?.checkIn ||
    "";
  const summaryCheckOut =
    selectedData?.hotel?.hotelData?.checkOut ||
    packageConfig?.searchData?.dates?.checkOut ||
    "";
  const summaryDateLabel = (() => {
    if (!summaryCheckIn) return "";
    const start = moment(summaryCheckIn);
    const end = summaryCheckOut ? moment(summaryCheckOut) : null;
    if (!start.isValid()) return "";
    if (end?.isValid()) {
      if (start.isSame(end, "month")) {
        return `${start.format("D")} – ${end.format("D MMM YYYY")}`;
      }
      return `${start.format("D MMM")} – ${end.format("D MMM YYYY")}`;
    }
    return start.format("D MMM YYYY");
  })();
  const summaryAdults = Number(packageConfig?.searchData?.totalGuests?.adults || 0);
  const summaryMetaBits = [
    summaryDateLabel,
    hotelNights > 0 ? `${hotelNights} ${hotelNights === 1 ? "night" : "nights"}` : "",
    summaryAdults > 0 ? `${summaryAdults} ${summaryAdults === 1 ? "adult" : "adults"}` : "",
  ].filter(Boolean);
  const summaryStayMeta = selectedHotelStayItems
    .map((item) => [item.roomName, item.boardName].filter(Boolean).join(" · "))
    .filter(Boolean)
    .join(", ");
  const summaryFlightGroups = selectedData?.flight ? groupSegments(selectedData.flight) : [];
  const summaryFlightFirst = summaryFlightGroups[0]?.segments?.[0];
  const summaryFlightLastGroup = summaryFlightGroups[summaryFlightGroups.length - 1];
  const summaryFlightLast = summaryFlightLastGroup?.segments?.[summaryFlightLastGroup.segments.length - 1];
  const summaryFlightAirlineData = summaryFlightFirst?.airline?.code
    ? airline.find((item) => item.iata === summaryFlightFirst.airline.code)
    : null;
  const summaryFlightAirlineName =
    summaryFlightFirst?.airline?.name ||
    summaryFlightAirlineData?.name ||
    summaryFlightFirst?.airline?.code ||
    "";
  const summaryFlightLogo =
    summaryFlightFirst?.airline?.logo_url ||
    summaryFlightAirlineData?.logo ||
    "";
  const summaryFlightTrip =
    selectedData?.flight?.trip_type === "multicity" || summaryFlightGroups.length > 2
      ? "multi-city"
      : summaryFlightGroups.length > 1 || selectedData?.flight?.trip_type === "return"
        ? "return"
        : selectedData?.flight
          ? "one way"
          : "";
  const summaryFlightStops =
    summaryFlightGroups[0]?.segments?.length === 1 && summaryFlightGroups[0]?.segments?.[0]?.stops === 0
      ? "Direct"
      : summaryFlightGroups[0]?.segments?.length
        ? `${summaryFlightGroups[0].segments.length - 1} ${summaryFlightGroups[0].segments.length - 1 === 1 ? "stop" : "stops"}`
        : "";
  const summaryFlightMeta = [
    summaryFlightFirst?.departure?.datetime
      ? `${moment(summaryFlightFirst.departure.datetime).format("HH:mm")} – ${moment(summaryFlightLast?.arrival?.datetime).format("HH:mm")}`
      : "",
    summaryFlightStops,
  ].filter(Boolean).join(" · ");
  const summaryTransferCategory =
    selectedData?.transfer?.vehicle_details?.category ||
    selectedData?.transfer?.vehiclecategory?.name ||
    "";
  const summaryTransferMeta = [
    transferTripLabel,
    transferPassengerCapacity ? `1 - ${transferPassengerCapacity} passengers` : "",
  ].filter(Boolean).join(" · ");

  const getLegBadgeClass = (label, idx) => {
    if (selectedData.flight?.trip_type === 'multicity') return styles.flightLegBadgeMulti;
    if (idx === 0 || label === 'Departure') return styles.flightLegBadgeOut;
    return styles.flightLegBadgeReturn;
  };

  return (
    <>
      <PackageBookingSteps current={packageStep} band />
      <div className={styles.page}>
        <div className={styles.inner}>


          <div className={styles.layout}>
            <div className={styles.mainCol}>
              <div>
                <header className={styles.header}>
                  <h1 className={styles.headerTitle}>Your holiday package</h1>
                  <p className={styles.headerSubtitle}>
                    Check your stay, flights and transfer before adding guest details.
                  </p>

                  <div className={styles.checkoutProgressRow}>
                    <div className={styles.stepper} aria-label="Checkout progress">
                      <div className={`${styles.step} ${showGuestInfo === 1 ? styles.stepActive : styles.stepDone}`}>
                        <div className={styles.stepNum}>{showGuestInfo > 1 ? "✓" : "1"}</div>
                        <span className={styles.stepLabelTitle}>Review package</span>
                      </div>
                      <div className={`${styles.step} ${showGuestInfo === 2 ? styles.stepActive : ""}`}>
                        <div className={styles.stepNum}>2</div>
                        <span className={styles.stepLabelTitle}>Guest details</span>
                      </div>
                    </div>

                    {checkoutExpiresAt && (
                      <div className={styles.checkoutTimerWrap}>
                        <CheckoutTimer
                          compact
                          expiresAt={checkoutExpiresAt}
                          ttlMinutes={checkoutTtlMinutes}
                          onExpire={handleCheckoutExpire}
                          packageData={selectedData}
                          onGoToSearch={handleTimerGoToSearch}
                        />
                      </div>
                    )}
                  </div>
                </header>
              </div>

              {showGuestInfo === 1 ? (
                <>
                  {/* Hotel Section */}
                  {selectedData.hotel && (
                    <section className={styles.hotelStayCard}>
                      <div className={styles.hotelStayMedia}>
                        {selectedData?.hotel?.hotelData?.main_images?.length !== 0 && selectedData?.hotel?.hotelData?.main_images?.[0]?.url ? (
                          <Image
                            fill
                            sizes="(max-width: 768px) 100vw, 180px"
                            className={styles.hotelStayImage}
                            src={selectedData?.hotel?.hotelData?.main_images[0]?.url}
                            alt={selectedData?.hotel?.hotelData?.hotel_name}
                          />
                        ) : (
                          <div className={styles.hotelStayPlaceholder}>
                            <FaHotel />
                          </div>
                        )}
                      </div>

                      <div className={styles.hotelStayContent}>
                        <div className={styles.hotelStayTop}>
                          <div className={styles.hotelStayInfo}>
                            <div className={styles.hotelStayKicker}>
                              <FaHotel />
                              <span>Hotel</span>
                            </div>
                            <div className={styles.hotelStayNameRow}>
                              <h2 className={styles.hotelStayName}>
                                {selectedData?.hotel?.hotelData?.hotel_name}
                              </h2>
                              {hotelStarCount > 0 && (
                                <span className={styles.hotelStayStars} aria-label={`${hotelStarCount} star hotel`}>
                                  {Array.from({ length: hotelStarCount }).map((_, index) => (
                                    <FaStar key={index} />
                                  ))}
                                </span>
                              )}
                            </div>
                            {hotelLocationText && (
                              <p className={styles.hotelStayAddress}>
                                <FaLocationDot className={styles.hotelStayAddressIcon} />
                                <span>{hotelLocationText}</span>
                              </p>
                            )}
                          </div>

                          <div className={styles.hotelStayAside}>
                            {/* <div className={styles.hotelStayPrice}>
                              {formatHotelStayPrice(packagePricing.hotelPrice, packagePricing.hotelCurrency)}
                            </div> */}
                            <button
                              type="button"
                              className={styles.hotelStayChangeBtn}
                              onClick={() => handleChangeService("hotel")}
                            >
                              <FaExchangeAlt />
                              Change room
                            </button>
                          </div>
                        </div>

                        <div className={styles.hotelStayDates}>
                          <div>
                            <div className={styles.hotelStayDateLabel}>Check-in</div>
                            <div className={styles.hotelStayDateValue}>
                              {moment(selectedData?.hotel?.hotelData?.checkIn).format("DD MMM YYYY")}
                            </div>
                          </div>
                          <div className={styles.hotelStayNights}>
                            <IoMoonOutline />
                            <span>
                              {hotelNights} {hotelNights === 1 ? "night" : "nights"}
                            </span>
                          </div>
                          <div className={styles.hotelStayDateEnd}>
                            <div className={styles.hotelStayDateLabel}>Check-out</div>
                            <div className={styles.hotelStayDateValue}>
                              {moment(selectedData?.hotel?.hotelData?.checkOut).format("DD MMM YYYY")}
                            </div>
                          </div>
                        </div>

                        {(selectedHotelStayItems.length > 0 || hotelCancellationChips.length > 0) && (
                          <div className={styles.hotelStayChips}>
                            {selectedHotelStayItems.map((item, index) => (
                              <span key={`${item.roomName}-${item.boardName}-${index}`} className={styles.hotelStayChip}>
                                <IoBedOutline />
                                {item.roomName}
                              </span>
                            ))}
                            {selectedHotelStayItems
                              .filter((item) => item.boardName)
                              .map((item, index) => (
                                <span key={`board-${item.boardName}-${index}`} className={styles.hotelStayChip}>
                                  <FaUtensils />
                                  {item.boardName}
                                </span>
                              ))}
                            {hotelCancellationChips.map((chip) => (
                              <span
                                key={chip.label}
                                className={`${styles.hotelStayChip} ${chip.type === "free" ? styles.hotelStayChipFree : styles.hotelStayChipFee}`}
                              >
                                <FaShieldAlt />
                                {chip.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </section>
                  )}

                  {/* Flight Section */}
                  {selectedData.flight && (
                    <section className={styles.flightStayCard}>
                      {groupSegments(selectedData.flight).map((group, idx) => {
                        const firstSegment = group.segments[0];
                        const lastSegment = group.segments[group.segments.length - 1];
                        const totalTime = group.segments.reduce((acc, seg, segIdx) => {
                          let time = acc + seg.duration;
                          const nextSeg = group.segments[segIdx + 1];
                          if (nextSeg) {
                            time += moment(nextSeg.departure.datetime).diff(moment(seg.arrival.datetime), 'minutes');
                          }
                          return time;
                        }, 0);
                        const airlineData = airline.find((a) => a.iata === firstSegment.airline.code);
                        const airlineName = firstSegment.airline.name || airlineData?.name || firstSegment.airline.code;
                        const cabinName = firstSegment.cabin_class?.name || "";
                        const stopLabel =
                          group.segments.length === 1 && group.segments[0].stops === 0
                            ? "Direct"
                            : `${group.segments.length - 1} ${group.segments.length - 1 === 1 ? "stop" : "stops"}`;
                        const dayDiff = moment(lastSegment?.arrival?.datetime).startOf('day').diff(
                          moment(firstSegment?.departure?.datetime).startOf('day'),
                          'days'
                        );

                        return (
                          <div key={idx} className={styles.flightStayLeg}>
                            <div className={styles.flightStayTop}>
                              <div className={styles.flightStayInfo}>
                                <div className={styles.flightStayKicker}>
                                  <FaPlane />
                                  <span>Flight</span>
                                </div>
                                <div className={styles.flightStayNameRow}>
                                  {firstSegment.airline?.logo_url ? (
                                    <Image
                                      src={firstSegment.airline.logo_url}
                                      height={36}
                                      width={36}
                                      quality={50}
                                      className={styles.flightStayLogo}
                                      alt={firstSegment.airline.code + '-' + idx}
                                    />
                                  ) : airlineData?.logo ? (
                                    <Image
                                      src={airlineData.logo}
                                      height={36}
                                      width={36}
                                      quality={50}
                                      className={styles.flightStayLogo}
                                      alt={airlineData.icao + '-' + idx}
                                    />
                                  ) : null}
                                  <div className={styles.flightStayTitleWrap}>
                                    <h2 className={styles.flightStayName}>{airlineName}</h2>
                                    <p className={styles.flightStayMeta}>
                                      {group.label}
                                      {" · "}
                                      {moment(firstSegment.departure.datetime).format("DD MMM YYYY")}
                                      {cabinName ? ` · ${cabinName}` : ""}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {idx === 0 && (
                                <div className={styles.flightStayAside}>
                                  <FlightDetail
                                    flightdata={selectedData.flight}
                                    triggerClassName={styles.flightStayDetailsBtn}
                                    triggerLabel="Flight details"
                                    plainTrigger
                                  />
                                  <button
                                    type="button"
                                    className={styles.hotelStayChangeBtn}
                                    onClick={() => handleChangeService("flight")}
                                  >
                                    <FaExchangeAlt />
                                    Change flight
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className={styles.flightStayTimeline}>
                              <div>
                                <div className={styles.flightStayTime}>
                                  {moment(firstSegment.departure.datetime).format("HH:mm")}
                                </div>
                                <div className={styles.flightStayCode}>{firstSegment.departure.airport_code}</div>
                              </div>
                              <div className={styles.flightStayMid}>
                                <div className={styles.flightStayDuration}>
                                  {Math.floor(totalTime / 60)}h {totalTime % 60}m
                                </div>
                                <div className={styles.flightStayTrack}>
                                  <span className={styles.flightStayPlane}><IoAirplaneSharp /></span>
                                </div>
                                <div className={styles.flightStayStops}>{stopLabel}</div>
                              </div>
                              <div className={styles.flightStayEnd}>
                                <div className={styles.flightStayTime}>
                                  {moment(lastSegment.arrival.datetime).format("HH:mm")}
                                  {dayDiff > 0 && <sup className={styles.dayOffset}>+{dayDiff}</sup>}
                                </div>
                                <div className={styles.flightStayCode}>{lastSegment.arrival.airport_code}</div>
                              </div>
                            </div>

                            {(cabinName || stopLabel) && (
                              <div className={styles.hotelStayChips}>
                                {cabinName && (
                                  <span className={styles.hotelStayChip}>{cabinName}</span>
                                )}
                                <span className={styles.hotelStayChip}>{stopLabel}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </section>
                  )}

                  {/* Transfer Section */}
                  {selectedData.transfer && (
                    <>
                      <section className={`${styles.transferStayCard} ${selectedData.transfer.vehicle_image ? "" : styles.transferStayCardNoImage}`}>
                        {selectedData.transfer.vehicle_image && (
                          <div className={styles.transferStayMedia}>
                            <Image
                              src={selectedData.transfer.vehicle_image}
                              width={220}
                              height={140}
                              quality={80}
                              className={styles.transferStayImage}
                              alt={selectedData.transfer.vehicle_details.name}
                            />
                          </div>
                        )}

                        <div className={styles.transferStayContent}>
                          <div className={styles.transferStayKicker}>
                            <FaCar />
                            <span>
                              Transfer
                              {transferTripLabel ? ` · ${transferTripLabel}` : ""}
                            </span>
                          </div>
                          <h2 className={styles.transferStayName}>
                            {selectedData.transfer.vehicle_details.name}
                          </h2>
                          {(transferPickupText || transferDropoffText) && (
                            <p className={styles.transferStayRoute}>
                              <FaExchangeAlt />
                              <span>
                                {[transferPickupText, transferDropoffText].filter(Boolean).join(" ⇄ ")}
                              </span>
                            </p>
                          )}
                          <div className={styles.transferStayChips}>
                            {transferPassengerCapacity ? (
                              <span className={styles.hotelStayChip}>
                                <GoPerson />
                                1 - {transferPassengerCapacity}
                              </span>
                            ) : null}
                            {transferLuggageCapacity !== undefined && transferLuggageCapacity !== null && transferLuggageCapacity !== "" ? (
                              <span className={styles.hotelStayChip}>
                                <PiSuitcaseRolling />
                                {transferLuggageCapacity} {Number(transferLuggageCapacity) === 1 ? "bag" : "bags"}
                              </span>
                            ) : null}
                            {transferTransmission && transferTransmission !== "-" ? (
                              <span className={styles.hotelStayChip}>
                                <GiGearStickPattern />
                                {transferTransmission}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className={styles.transferStayAside}>
                          {/* <div className={styles.transferStayPrice}>
                            {formatHotelStayPrice(packagePricing.transferPrice, packagePricing.transferCurrency)}
                          </div> */}
                          <button
                            type="button"
                            className={styles.transferStayDetailsBtn}
                            onClick={() => setShowTransferDetails(true)}
                          >
                            <FaInfoCircle />
                            Details
                          </button>
                          <button
                            type="button"
                            className={styles.hotelStayChangeBtn}
                            onClick={() => handleChangeService("transfer")}
                          >
                            <FaExchangeAlt />
                            Change transfer
                          </button>
                        </div>
                      </section>

                      <VehicleDetail
                        showModal={showTransferDetails}
                        handleCloseModal={() => setShowTransferDetails(false)}
                        selectedTransferDetail={selectedData.transfer}
                        type="checkout"
                      />
                    </>
                  )}
                </>
              ) : sessionExpired ? (
                <div className={styles.expiredActions}>
                  <Button
                    size="lg"
                    onClick={handleTimerGoToSearch}
                    className={styles.proceedBtn}
                  >
                    Search packages again
                  </Button>
                </div>
              ) : (
                <GuestInformation
                  packageConfig={packageConfig}
                  Selectedcurrency={currency}
                  calculatedTotal={calculatedTotal}
                  selectedData={selectedData}
                  packagePricing={packagePricing}
                  onBack={() => setShowGuestInfo(1)}
                />
              )}
            </div>

            {/* Price Summary Sidebar */}
            <aside className={styles.sidebar}>
              <div className={styles.priceSummary}>
                <div className={`${styles.summaryHero} ${summaryHeroImage ? "" : styles.summaryHeroFallback}`}>
                  {summaryHeroImage && (
                    <Image
                      src={summaryHeroImage}
                      fill
                      sizes="(max-width: 991px) 100vw, 340px"
                      className={styles.summaryHeroImage}
                      alt={selectedData?.hotel?.hotelData?.hotel_name || "Holiday package"}
                    />
                  )}
                  <div className={styles.summaryHeroOverlay} />
                  <div className={styles.summaryHeroContent}>
                    <span className={styles.summaryHeroBadge}>Holiday package</span>
                    {(summaryFromCity || summaryToCity) && (
                      <h3 className={styles.summaryHeroRoute}>
                        {[summaryFromCity, summaryToCity].filter(Boolean).join(" → ")}
                      </h3>
                    )}
                    {summaryMetaBits.length > 0 && (
                      <p className={styles.summaryHeroMeta}>{summaryMetaBits.join(" · ")}</p>
                    )}
                  </div>
                </div>

                <div className={styles.priceSummaryBody}>
                  {selectedData.hotel && (
                    <div className={styles.summaryServiceCard}>
                      {selectedData?.hotel?.hotelData?.main_images?.[0]?.url ? (
                        <div className={styles.summaryServiceThumb}>
                          <Image
                            src={selectedData.hotel.hotelData.main_images[0].url}
                            fill
                            sizes="56px"
                            className={styles.summaryServiceThumbImage}
                            alt={selectedData.hotel.hotelData.hotel_name || "Hotel"}
                          />
                        </div>
                      ) : (
                        <div className={styles.summaryServiceThumbFallback}><FaHotel /></div>
                      )}
                      <div className={styles.summaryServiceCopy}>
                        <span className={styles.summaryServiceKicker}>Stay</span>
                        <p className={styles.summaryServiceTitle}>{selectedData.hotel.hotelData.hotel_name}</p>
                        {summaryStayMeta && (
                          <p className={styles.summaryServiceMeta}>{summaryStayMeta}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedData.flight && (
                    <div className={styles.summaryServiceCard}>
                      {summaryFlightLogo ? (
                        <div className={styles.summaryServiceThumb}>
                          <Image
                            src={summaryFlightLogo}
                            width={40}
                            height={40}
                            className={styles.summaryServiceLogo}
                            alt={summaryFlightAirlineName || "Flight"}
                          />
                        </div>
                      ) : (
                        <div className={styles.summaryServiceThumbFallback}><FaPlane /></div>
                      )}
                      <div className={styles.summaryServiceCopy}>
                        <span className={styles.summaryServiceKicker}>Flight</span>
                        <p className={styles.summaryServiceTitle}>
                          {[summaryFlightAirlineName, summaryFlightTrip].filter(Boolean).join(" · ")}
                        </p>
                        {summaryFlightMeta && (
                          <p className={styles.summaryServiceMeta}>{summaryFlightMeta}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedData.transfer && (
                    <div className={styles.summaryServiceCard}>
                      {selectedData.transfer.vehicle_image ? (
                        <div className={styles.summaryServiceThumb}>
                          <Image
                            src={selectedData.transfer.vehicle_image}
                            fill
                            sizes="56px"
                            className={styles.summaryServiceThumbContain}
                            alt={selectedData.transfer.vehicle_details?.name || "Transfer"}
                          />
                        </div>
                      ) : (
                        <div className={styles.summaryServiceThumbFallback}><FaCar /></div>
                      )}
                      <div className={styles.summaryServiceCopy}>
                        <span className={styles.summaryServiceKicker}>Transfer</span>
                        <p className={styles.summaryServiceTitle}>
                          {[selectedData.transfer.vehicle_details?.name, summaryTransferCategory].filter(Boolean).join(" · ")}
                        </p>
                        {summaryTransferMeta && (
                          <p className={styles.summaryServiceMeta}>{summaryTransferMeta}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedData.hotel && (
                    <div className={styles.priceRow}>
                      <span className={styles.priceRowLabel}>Hotel</span>
                      <span className={styles.priceRowValue}>
                        {handlePriceConversion(packagePricing.hotelPrice, packagePricing.hotelCurrency)}
                      </span>
                    </div>
                  )}

                  {selectedData.flight && (
                    <div className={styles.priceRow}>
                      <span className={styles.priceRowLabel}>{flightPriceLabel}</span>
                      <span className={styles.priceRowValue}>
                        {handlePriceConversion(packagePricing.flightPrice, packagePricing.flightCurrency)}
                      </span>
                    </div>
                  )}

                  {selectedData.transfer && (
                    <div className={styles.priceRow}>
                      <span className={styles.priceRowLabel}>Transfer</span>
                      <span className={styles.priceRowValue}>
                        {handlePriceConversion(packagePricing.transferPrice, packagePricing.transferCurrency)}
                      </span>
                    </div>
                  )}

                  {totalPax > 0 && averagePerPerson > 0 && (
                    <>
                      <hr className={styles.priceDivider} />
                      <div className={styles.priceRow}>
                        <span className={styles.priceRowLabelStrong}>Price per person</span>
                        <span className={styles.priceRowValue}>
                          {handlePriceConversion(averagePerPerson, currency)}
                        </span>
                      </div>
                      <p className={styles.perPersonNote}>
                        Average price for {totalPax} {totalPax === 1 ? "traveler" : "travelers"}
                      </p>
                    </>
                  )}

                  <div className={styles.totalBox}>
                    <div>
                      <span className={styles.totalLabel}>Total</span>
                      <span className={styles.totalNote}>Taxes and fees included</span>
                    </div>
                    <span className={styles.totalValue}>
                      {handlePriceConversion(calculatedTotalNumber, currency)}
                    </span>
                  </div>

                  <p className={styles.summaryHelp}>
                    <LuHeadphones aria-hidden="true" />
                    <span>
                      Questions? Call{" "}
                      <a href="tel:01217772522">0121 777 2522</a>
                    </span>
                  </p>

                  {showGuestInfo === 1 && (
                    <div className={styles.actions}>
                      {sessionExpired ? (
                        <Button
                          fullWidth
                          size="lg"
                          onClick={handleTimerGoToSearch}
                          className={styles.proceedBtn}
                        >
                          Search packages again
                        </Button>
                      ) : (
                        <>
                          <Button
                            fullWidth
                            size="lg"
                            onClick={handleProceedToPayment}
                            loading={isProcessing}
                            className={styles.proceedBtn}
                          >
                            Confirm and Continue
                          </Button>
                          <p className={styles.notChargedNote}>Not charged yet</p>
                        </>
                      )}

                      <Button
                        fullWidth
                        variant="outline"
                        color="red"
                        onClick={clearDataAndRedirect}
                        className={styles.cancelBtn}
                      >
                        Cancel Booking
                      </Button>

                      {!sessionExpired && (
                        <p className={styles.secureNote}>
                          You can still change services before entering guest details
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.trustCard}>
                <div className={styles.trustHeader}>
                  <LuBadgeCheck className={styles.trustHeaderIcon} aria-hidden="true" />
                  <h2 className={styles.trustTitle}>Why book with us</h2>
                </div>

                <ul className={styles.trustList}>
                  {[
                    {
                      icon: <LuTag />,
                      title: "Best price guarantee",
                      desc: "Found it cheaper? We match it.",
                    },
                    {
                      icon: <LuCircleCheck />,
                      title: "Verified partners",
                      desc: "Licensed and insured suppliers only.",
                    },
                    {
                      icon: <LuHeadphones />,
                      title: "24/7 support",
                      desc: "Real people before, during and after.",
                    },
                    {
                      icon: <LuShieldCheck />,
                      title: "No hidden fees",
                      desc: "The price you see is the price you pay.",
                    },
                  ].map((item) => (
                    <li key={item.title} className={styles.trustItem}>
                      <span className={styles.trustIcon} aria-hidden="true">{item.icon}</span>
                      <div>
                        <p className={styles.trustItemTitle}>{item.title}</p>
                        <p className={styles.trustItemText}>{item.desc}</p>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className={styles.trustHelp}>
                  <LuHeadphones className={styles.trustHelpIcon} aria-hidden="true" />
                  <div>
                    <p className={styles.trustHelpTitle}>Need help?</p>
                    <p className={styles.trustHelpText}>
                      Call <a href="tel:01217772522">0121 777 2522</a>
                      {" or "}
                      WhatsApp{" "}
                      <a href="https://wa.me/447309803307" target="_blank" rel="noopener noreferrer">
                        07309 803307
                      </a>
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
}
