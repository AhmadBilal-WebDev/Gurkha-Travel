"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { DatePickerInput } from "@mantine/dates";
import { Popover } from "@mantine/core";
import { FaCalendarAlt, FaMinus, FaPlus } from "react-icons/fa";
import { FiSearch } from "react-icons/fi";
import { HiOutlineUser } from "react-icons/hi";
import { LuArrowRight, LuPencil } from "react-icons/lu";
import HotelBookingSteps from "./HotelBookingSteps";
import "./HotelModify.css";
import { notifications } from "@mantine/notifications";
import { useRouter, useSearchParams } from "next/navigation";
import moment from "moment";
import HotelLocationSelector from '../HotelLocationSelector';
export default function HotelModify({ onSearch, isModal = false, mobileCompact = false }) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [modifyOpen, setModifyOpen] = useState(false);
  const searchParams = useSearchParams();
  const [rooms, setRooms] = useState([
    { adults: 2, children: 0, childrenAges: [], errors: {} }
  ]);
  const [breakPoint, setBreakPoint] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const mobileMinDate = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [isPlaceDetailsLoading, setIsPlaceDetailsLoading] = useState(false);
  const [formData, setFormData] = useState({
    location: "",
    city: "",
    code: "",
    country: "",
    lat: null,
    lng: null,
    dateRange: [],
  })
  const formDataRef = useRef(formData);
  const [clientNationality, setClientNationality] = useState('');

  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);
  const addRoom = () => {
    if (rooms.length >= 5) {
      notifications.show({
        autoClose: 2000,
        title: "Limit reached",
        message: "Maximum 5 rooms allowed",
        color: "red",
      });
      return;
    }
    setRooms([...rooms, { adults: 2, children: 0, childrenAges: [], errors: {} }]);
  };

  useEffect(() => {
    setBreakPoint(window.innerWidth <= 500);
    setIsMobile(window.innerWidth <= 768);

    const handleResize = () => {
      setBreakPoint(window.innerWidth <= 500);
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('resize', handleResize);
    if (searchParams && searchParams.toString()) {
      const city = searchParams.get("city");
      const countryCode = searchParams.get("code");
      const clientNationality = searchParams.get("nationality");
      const check_in = searchParams.get("checkIn");
      const check_out = searchParams.get("checkOut");
      const lat = searchParams.get("lat");
      const long = searchParams.get("lng");
      const location = searchParams.get("location");
      const country = searchParams.get("country");
      const place = searchParams.get("place");
      setClientNationality(clientNationality);
      const nextForm = {
        location: location,
        city: city,
        code: countryCode,
        country: country,
        lat: lat,
        lng: long,
        dateRange: [check_in, check_out],
      };
      formDataRef.current = nextForm;
      setFormData(nextForm);
      const loc = document.getElementsByName('hotellocation')[0];
      if (loc) loc.value = place;
    } else {
      const data = localStorage.getItem('HotelSearchData');
      if (data) {
        const newData = JSON.parse(data);
        const nextForm = {
          location: newData?.location,
          city: newData?.city,
          code: newData?.countryCode,
          country: newData?.country,
          lat: newData?.lat,
          lng: newData?.long,
          dateRange: [newData?.check_in, newData?.check_out],
        };
        formDataRef.current = nextForm;
        setFormData(nextForm);
        const loc = document.getElementsByName('hotellocation')[0];
        if (loc) loc.value = newData?.location;
      }
    }
    let RoomMap = []
    const roomData = localStorage.getItem('searchRoomSelection');
    if (roomData) {
      RoomMap = JSON.parse(roomData)
    }
    const formattedRooms = RoomMap.slice(0, 5).map(item => {
      const childrenList = (item.children || []).slice(0, 4);
      return {
        adults: Math.min(6, Math.max(1, Number(item.adults) || 1)),
        children: childrenList.length,
        childrenAges: childrenList.map(c => c.age),
        errors: {}
      };
    });
    setRooms(formattedRooms.length ? formattedRooms : [{ adults: 2, children: 0, childrenAges: [], errors: {} }]);

    return () => window.removeEventListener('resize', handleResize);
  }, [searchParams])
  const router = useRouter();
  const removeRoom = (index) => {
    if (rooms.length === 1) return;
    const updatedRooms = rooms.filter((_, i) => i !== index);
    setRooms(updatedRooms);
  };
  const handleRoomChange = (index, type, delta) => {
    const updatedRooms = [...rooms];

    if (type === "adults") {
      const prevAdults = updatedRooms[index].adults;
      if (delta > 0 && prevAdults >= 6) {
        notifications.show({
          autoClose: 2000,
          title: "Limit reached",
          message: "Maximum 6 adults allowed per room",
          color: "red",
        });
        return;
      }
      updatedRooms[index].adults = Math.min(6, Math.max(1, prevAdults + delta));
    }
    else if (type === "children") {
      const prevCount = updatedRooms[index].children;
      if (delta > 0 && prevCount >= 4) {
        notifications.show({
          autoClose: 2000,
          title: "Limit reached",
          message: "Maximum 4 children allowed per room",
          color: "red",
        });
        return;
      }
      const newCount = Math.min(4, Math.max(0, prevCount + delta));
      if (newCount === prevCount) return;

      updatedRooms[index].children = newCount;

      // copy old ages
      let ages = [...(updatedRooms[index].childrenAges || [])];

      if (newCount > prevCount) {
        // child add hua → sirf new entry null
        ages.push(null);
      } else if (newCount < prevCount) {
        // child remove hua → last age remove
        ages.pop();
      }

      updatedRooms[index].childrenAges = ages;

      // agar children 0 ho jaen to errors remove
      if (newCount === 0) {
        updatedRooms[index].errors = {};
      }
    }

    setRooms(updatedRooms);
  };
  const handleAgeChange = (roomIndex, ageIndex, value) => {
    const updatedRooms = [...rooms];
    updatedRooms[roomIndex].childrenAges[ageIndex] = value;
    const hasEmptyAge = updatedRooms[roomIndex].childrenAges.some((age) => !age);
    if (!hasEmptyAge) {
      updatedRooms[roomIndex].errors = {};
    }
    setRooms(updatedRooms);
  };

  const handleLocationChange = (e) => {
    // Typing / clearing invalidates previous place coords so Search can't use stale city
    const next = {
      ...formDataRef.current,
      location: e.target.value,
      city: "",
      code: "",
      country: "",
      lat: null,
      lng: null,
    };
    formDataRef.current = next;
    setFormData(next);
  }
  const totalAdults = rooms.reduce((sum, room) => sum + room.adults, 0);
  const totalChildren = rooms.reduce((sum, room) => sum + room.children, 0);

  const handlePlaceSelected = (place) => {
    if (!place.geometry) return;

    const lat = place.geometry?.location?.lat;
    const lng = place.geometry?.location?.lng;
    let city = "";
    let country = "";
    let code = "";
    place.address_components.forEach((component) => {
      if (component.types.includes("locality")) {
        city = component.long_name;
      } else if (!city && component.types.includes("postal_town")) {
        city = component.long_name;
      } else if (!city && component.types.includes("administrative_area_level_2")) {
        city = component.long_name;
      } else if (!city && component.types.includes("administrative_area_level_1")) {
        city = component.long_name;
      }
      if (component.types.includes("country")) {
        country = component.long_name;
        code = component.short_name;
      }
    });

    if (!city) {
      city = place.displayName || place.formatted_address || "";
    }

    const next = {
      ...formDataRef.current,
      location: place.displayName || place.formatted_address,
      lat,
      lng,
      city,
      code,
      country,
    };
    formDataRef.current = next;
    setFormData(next);
  };
  const handleDateChange = (value) => {
    let newValue = value;

    if (!value[0] && !value[1]) {
      newValue = [];
    }
    const next = {
      ...formDataRef.current,
      dateRange: newValue,
    };
    formDataRef.current = next;
    setFormData(next);
  };

  const validateForm = () => {
    const data = formDataRef.current;

    // ✅ Check location
    if (!data.location) {
      notifications.show({
        autoClose: 2000,
        title: "Error",
        message: "Location is required",
        color: "red",
      });
      return false;
    }

    // Must pick from suggestions so city/lat/lng are resolved
    if (!data.city || data.lat == null || data.lng == null) {
      notifications.show({
        autoClose: 2000,
        title: "Error",
        message: "Please select a location from the suggestions",
        color: "red",
      });
      return false;
    }

    // ✅ Check date range
    if (!data.dateRange || data.dateRange.length !== 2) {
      notifications.show({
        autoClose: 2000,
        title: "Error",
        message: "Please select check-in and check-out dates",
        color: "red",
      });
      return false;
    }

    // ✅ Check children ages for each room
    const updatedRooms = rooms.map((room) => {
      const roomErrors = {};
      if (room.children > 0) {
        const hasEmptyAge = room.childrenAges.some((age) => !age);
        if (hasEmptyAge) {
          roomErrors.childrenAges = "Please select age for all children";
        }
      }
      return { ...room, errors: roomErrors };
    });

    setRooms(updatedRooms);

    const hasRoomErrors = updatedRooms.some(
      (room) => Object.keys(room.errors).length > 0
    );

    if (hasRoomErrors) {
      notifications.show({
        autoClose: 2000,
        title: "Error",
        message: "Please select age for all children",
        color: "red",
      });
      setPopoverOpened(true);
      return false;
    }

    return true;
  };
  const SubmitForm = () => {
    if (isPlaceDetailsLoading) return;
    if (!validateForm()) return;

    const data = formDataRef.current;
    const roomsArray = rooms.map(room => ({
      adults: room.adults,
      children: room.childrenAges.map(age => ({ age: Number(age) }))
    }));

    const queryParams = new URLSearchParams();
    const locationName = data.location;
    queryParams.set('checkIn', data.dateRange[0])
    queryParams.set('checkOut', data.dateRange[1])
    queryParams.set('currency', 'GBP')
    queryParams.set('place', locationName)
    // Destination - flatten for readability
    queryParams.set('city', data.city)
    queryParams.set('nationality', clientNationality)
    queryParams.set('lat', data.lat)
    queryParams.set('lng', data.lng)
    queryParams.set('code', data.code)
    queryParams.set('location', data.location)
    queryParams.set('country', data.country)
    // Force a fresh search even when criteria are unchanged
    queryParams.set('r', String(Date.now()))
    localStorage.setItem('searchRoomSelection', JSON.stringify(roomsArray));
    if (onSearch) onSearch();
    if (mobileCompact) setModifyOpen(false);
    router.push(`/hotels?${queryParams.toString()}`);
  };
  const ClosePopover = () => {
    // ✅ Check children ages for each room
    const updatedRooms = rooms.map((room) => {
      const roomErrors = {};
      if (room.children > 0) {
        const hasEmptyAge = room.childrenAges.some((age) => !age);
        if (hasEmptyAge) {
          roomErrors.childrenAges = "Please select age for all children";
        }
      }
      return { ...room, errors: roomErrors };
    });

    setRooms(updatedRooms);
    const hasRoomErrors = updatedRooms.some(
      (room) => Object.keys(room.errors).length > 0
    );
    if (hasRoomErrors) {
      return;
    }
    setPopoverOpened(false);
  };

  const datesLabel = formData.dateRange?.[0] && formData.dateRange?.[1]
    ? `${moment(formData.dateRange[0]).format('DD-MM-YYYY')} – ${moment(formData.dateRange[1]).format('DD-MM-YYYY')}`
    : 'Select dates';
  const guestParts = [`${totalAdults} adult${totalAdults !== 1 ? 's' : ''}`];
  if (totalChildren > 0) guestParts.push(`${totalChildren} child${totalChildren !== 1 ? 'ren' : ''}`);
  const guestsLabel = `${guestParts.join(', ')} · ${rooms.length} room${rooms.length !== 1 ? 's' : ''}`;
  const mobileUi = isMobile || isModal || mobileCompact;

  useEffect(() => {
    if (!mobileCompact || !modifyOpen) return undefined;

    const { body, documentElement: html } = document;
    const prev = {
      bodyOverflow: body.style.overflow,
      htmlOverflow: html.style.overflow,
    };
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") setModifyOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      body.style.overflow = prev.bodyOverflow;
      html.style.overflow = prev.htmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileCompact, modifyOpen]);

  const searchForm = (
      <div className="hotel-modify-summary hotel-modify-summary--search">
        <div className="hotel-modify-summary__fields">
          <div className="hotel-modify-summary__field hotel-modify-summary__field--control">
            <HotelLocationSelector
              value={formData.location}
              onChange={handleLocationChange}
              onPlaceSelected={handlePlaceSelected}
              isMobile={mobileUi}
              onLoadingChange={setIsPlaceDetailsLoading}
              fieldLabel="Destination"
            />
          </div>
          <div className="hotel-modify-summary__dates">
            <div className="hotel-modify-summary__field">
              <FaCalendarAlt className="hotel-modify-summary__icon" aria-hidden="true" />
              <div className="hotel-modify-summary__text">
                <span className="hotel-modify-summary__label">Check-in – Check-out</span>
                <span className="hotel-modify-summary__value">{datesLabel}</span>
              </div>
            </div>
            <div className="hotel-modify-summary__dates-picker">
              <DatePickerInput
                variant="unstyled"
                minDate={mobileMinDate}
                valueFormat="DD-MM-YYYY"
                numberOfColumns={breakPoint ? 1 : 2}
                value={formData.dateRange}
                onChange={handleDateChange}
                type="range"
                dropdownType="popover"
                aria-label="Select check-in and check-out dates"
                popoverProps={{
                  withinPortal: true,
                  position: "bottom",
                  middlewares: { flip: true, shift: true },
                  classNames: { dropdown: "hotel-modify-date-dropdown" },
                }}
              />
            </div>
          </div>
          <div className="hotel-modify-summary__field hotel-modify-summary__field--guests">
          <Popover
            width={300}
            opened={popoverOpened}
            onChange={setPopoverOpened}
            position="bottom"
            withArrow
            shadow="md"
            withinPortal
            zIndex={10060}
            styles={{
              dropdown: {
                maxHeight: 380,
                overflowY: "auto",
              },
            }}
            clickOutsideEvents={["mouseup", "touchend"]}
          >
            <Popover.Target>
              <button
                type="button"
                className="hotel-modify-summary__guest-btn"
                onClick={() => setPopoverOpened((o) => !o)}
              >
                <HiOutlineUser className="hotel-modify-summary__icon" aria-hidden="true" />
                <span className="hotel-modify-summary__text">
                  <span className="hotel-modify-summary__label">Guests</span>
                  <span className="hotel-modify-summary__value">{guestsLabel}</span>
                </span>
              </button>
            </Popover.Target>
            <Popover.Dropdown>
              <div className="p-2">
                {rooms.map((room, index) => (
                  <div key={index} className="mt-2">
                    <div className="d-flex justify-content-between  align-items-center">
                      <p className="small m-0">Room {index + 1}</p>
                      {index + 1 !== 1 && (
                        <button onClick={() => removeRoom(index)} className="btn btn-danger x-small btn-sm">
                          Delete
                        </button>
                      )}
                    </div>
                    <hr className="m-1" />
                    <div className="e484bb5b7a mt-2">
                      <div className="c5aae0350e">
                        <label className="small " >
                          Adults
                        </label>
                      </div>
                      <div className="e301a14002">
                        <div className="e301a14002">
                          <button onClick={() => handleRoomChange(index, "adults", -1)} className="adult-modal-btn" >
                            <FaMinus />
                          </button>
                          <span className="mx-2" aria-hidden="true">
                            {room.adults}
                          </span>
                          <button onClick={() => handleRoomChange(index, "adults", 1)} className="adult-modal-btn" >
                            <FaPlus />
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="e484bb5b7a mt-2">
                      <div className="c5aae0350e">
                        <label className="small " >
                          Children
                        </label>
                      </div>
                      <div className="e301a14002">
                        <div className="e301a14002">
                          <button onClick={() => handleRoomChange(index, "children", -1)} className="adult-modal-btn" >
                            <FaMinus />
                          </button>
                          <span className="mx-2" aria-hidden="true">
                            {room.children}
                          </span>
                          <button
                            onClick={() => handleRoomChange(index, "children", 1)}
                            className="adult-modal-btn"
                          >
                            <FaPlus />
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="d-flex mt-2 flex-wrap justify-content-between">
                      {room.childrenAges.map((age, ageIndex) => (
                        <div key={ageIndex} className="kids-age-select">
                          <select onChange={(e) => handleAgeChange(index, ageIndex, e.target.value)}
                            value={age} className="form-control border  form-control-sm">
                            <option value="">Age Needed</option>
                            {[...Array(17).keys()].map((n) => (
                              <option key={n + 1} value={n + 1}>
                                {n + 1}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                    {room.errors.childrenAges && (
                      <p className="text-danger small mt-1">
                        {room.errors.childrenAges}
                      </p>
                    )}
                  </div>
                ))}
                <hr />
                <p onClick={addRoom} className="small cursor-pointer text-end mb-1 text-primary">+ Add Room</p>
                <button onClick={ClosePopover} type="button" className="btn  w-100 btn-outline-success">Done</button>
              </div>
            </Popover.Dropdown>
          </Popover>
          </div>
        </div>
        <button
          type="button"
          onClick={SubmitForm}
          disabled={isPlaceDetailsLoading}
          className="hotel-modify-summary__btn"
        >
          {isPlaceDetailsLoading ? (
            <>
              <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
              Search
            </>
          ) : (
            <>
              <FiSearch size={15} aria-hidden="true" />
              Search
            </>
          )}
        </button>
      </div>
  );

  if (mobileCompact) {
    const destinationLabel = formData.city || formData.location || "Select destination";
    const mobileDatesLabel = formData.dateRange?.[0] && formData.dateRange?.[1]
      ? `${moment(formData.dateRange[0]).format("DD MMM YYYY")} – ${moment(formData.dateRange[1]).format("DD MMM YYYY")}`
      : "Select dates";
    const paxCount = totalAdults + totalChildren;
    const mobileGuestsLabel = `${paxCount} Pax · ${rooms.length} Room${rooms.length !== 1 ? "s" : ""}`;
    return (
      <div className="hotel-modify">
        <div className="hotel-mobile-compact">
          <div className="hotel-mobile-compact__top">
            <p className="hotel-mobile-compact__kicker">
              <LuArrowRight aria-hidden="true" />
              Hotel search
            </p>
            <button
              type="button"
              className="hotel-mobile-compact__modify"
              onClick={() => setModifyOpen(true)}
              aria-label="Modify search"
            >
              <LuPencil aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className="hotel-mobile-compact__timeline"
            onClick={() => setModifyOpen(true)}
          >
            <span className="hotel-mobile-compact__stop">
              <span className="hotel-mobile-compact__dot hotel-mobile-compact__dot--filled" aria-hidden="true" />
              <span>
                <span className="hotel-mobile-compact__label">Destination</span>
                <span className="hotel-mobile-compact__value">{destinationLabel}</span>
              </span>
            </span>
            <span className="hotel-mobile-compact__stop">
              <span className="hotel-mobile-compact__dot" aria-hidden="true" />
              <span>
                <span className="hotel-mobile-compact__label">Dates</span>
                <span className="hotel-mobile-compact__value">{mobileDatesLabel}</span>
              </span>
            </span>
          </button>

          <button
            type="button"
            className="hotel-mobile-compact__pax"
            onClick={() => setModifyOpen(true)}
          >
            <HiOutlineUser aria-hidden="true" />
            {mobileGuestsLabel}
          </button>
        </div>

        {modifyOpen && (
          <div className="hotel-search-modal" role="dialog" aria-modal="true" aria-labelledby="hotel-modify-title">
            <button
              type="button"
              className="hotel-search-modal__mask"
              aria-label="Close modify search"
              onClick={() => setModifyOpen(false)}
            />
            <div className="hotel-search-modal__sheet">
              <div className="hotel-search-modal__header">
                <h3 id="hotel-modify-title">Modify search</h3>
                <button
                  type="button"
                  className="hotel-search-modal__close"
                  onClick={() => setModifyOpen(false)}
                  aria-label="Close modify search"
                >
                  ×
                </button>
              </div>
              {searchForm}
            </div>
          </div>
        )}

        <HotelBookingSteps current={1} />
      </div>
    );
  }

  return (
    <div className="hotel-modify">
      {searchForm}
      {!isModal && <HotelBookingSteps current={1} />}
    </div>
  );
}
