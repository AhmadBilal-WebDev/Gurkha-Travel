'use client'
import React, { useEffect, useMemo, useState, useRef } from "react";
import { DateInput } from '@mantine/dates';
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import moment from "moment";
import { FaCalendarAlt, FaRegListAlt } from "react-icons/fa";
import MobileDateSheet from './MobileDateSheet';

export default function PackageSearch({ categoryList }) {
    const [formData, setFormData] = useState({ category: '', date: null });
    const [isMobile, setIsMobile] = useState(false);
    const [mobileDateOpen, setMobileDateOpen] = useState(false);
    const router = useRouter();
    const dateInputRef = useRef(null);
    const mobileMinDate = useMemo(() => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    }, []);

    useEffect(() => {
        setIsMobile(window.innerWidth <= 768);
        const onResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const handleinputchange = (e) => {
        setFormData((prev) => ({
            ...prev,
            category: e.target.value,
        }))
        if (e.target.value !== '' && !isMobile) {
            dateInputRef.current?.focus();
        }
    }
    const handledatechange = (value) => {
        setFormData((prev) => ({
            ...prev,
            date: value,
        }))
    }
    const handlesubmit = () => {
        if (formData.category === '') {
            notifications.show({
                title: 'Error',
                message: 'Category is required',
                autoClose: 2000,
                color: 'red'
            })
            return;
        } else if (formData.date === null) {
            notifications.show({
                title: 'Error',
                message: 'Date is required',
                autoClose: 2000,
                color: 'red'
            })
            return;
        }
        const dateParam = moment(formData.date).format('YYYY-MM-DD');
        router.push(`/${formData.category}?date=${dateParam}`);
    }
    return (
        <div>
            <div className="row ">
                <div className="col-md-4 my-1">
                    <div className="d-flex align-items-center position-relative">
                        <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                            <FaRegListAlt  size={20} />
                        </div>
                        <div className="form-floating  w-100">
                            <select style={{ paddingLeft: '40px' , fontSize :'15px' , paddingTop :'1.8em' }} id="floatingInput" value={formData.category} onChange={handleinputchange} className="form-select form-control" aria-label="Default select example"  >
                                <option className="small" value=''>Select Package Category</option>
                                {categoryList.map((item, index) => (
                                    <option key={index} value={item.slug}>{item.name}</option>
                                ))}
                            </select>
                            <label style={{ paddingLeft: '40px' }} htmlFor="floatingInput">Category</label>
                        </div>
                    </div>
                </div>
                
                <div className="col-md-4 my-1">
                    <div className="d-flex align-items-center position-relative">
                        <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                            <FaCalendarAlt size={20} />
                        </div>
                        <div className="form-floating w-100">
                            {isMobile ? (
                                <input
                                    type="text"
                                    id="package-mobile-date"
                                    className="hotel-date-range form-control"
                                    style={{ paddingLeft: '40px', cursor: 'pointer', fontSize: '16px' }}
                                    placeholder=" "
                                    readOnly
                                    value={formData.date ? moment(formData.date).format('DD MMM YYYY') : ''}
                                    onClick={() => setMobileDateOpen(true)}
                                />
                            ) : (
                                <DateInput onFocus={(e) => e.target.select()} style={{ paddingLeft: '40px' }} ref={dateInputRef} variant="unstyled" id="floatingInput"  onChange={handledatechange} minDate={mobileMinDate} value={formData.date} className="hotel-date-range form-control" placeholder="Date input" />
                            )}
                            <label style={{ paddingLeft: '40px' }} htmlFor={isMobile ? 'package-mobile-date' : 'floatingInput'}>Date</label>
                        </div>
                    </div>
                    <MobileDateSheet
                        isOpen={mobileDateOpen}
                        onClose={() => setMobileDateOpen(false)}
                        mode="single"
                        value={formData.date}
                        minDate={mobileMinDate}
                        startLabel="Date"
                        subtitle="Select your package date"
                        onApply={({ value }) => handledatechange(value)}
                    />
                </div>
                <div className="col-md-4 my-1  pt-md-0">
                    <button onClick={handlesubmit} className="btn btn-success search-btn-styling-home bg-color w-100 h-100">
                        Search
                    </button>
                </div>
            </div>
        </div>
    );
}
