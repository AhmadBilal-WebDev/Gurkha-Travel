'use client'
import React from 'react'
import PriceDisplay from '@/components/Currency/PriceDisplay'
import styles from './AdditionalServices.module.css'

export default function AdditionalServices({ Services, currency, selectedServices, setSelectedServices, setServicesTotal }) {

    const handleServiceToggle = (service) => {
        const isSelected = selectedServices.find((s) => s.name === service.name);
        if (isSelected) {
            // Remove if already selected
            const updatedServices = selectedServices.filter((s) => s.name !== service.name);
            const Total = updatedServices.reduce((acc, curr) => acc + Number(curr.total), 0)
            setServicesTotal(Total);
            setSelectedServices(updatedServices);
        } else {
            // Add if not selected
            const newService = {
                "name": service.name,
                "type": service.type,
                "price": service.price,
                "quantity": 1,
                "total": Number(service.price)
            };
            const updatedServices = [...selectedServices, newService];
            const Total = updatedServices.reduce((acc, curr) => acc + Number(curr.total), 0)
            setServicesTotal(Total);
            setSelectedServices(updatedServices);
        }

    };
    const handleQuantityChange = (serviceName, changeType) => {
        const updatedServices = selectedServices.map((service) => {
            if (service.name === serviceName) {
                if (changeType === 'plus') {
                    const newQty = service.quantity + 1;
                    return { ...service, quantity: newQty, total: newQty * Number(service.price) };
                } else if (changeType === 'minus' && service.quantity > 1) {
                    const newQty = service.quantity - 1;
                    return { ...service, quantity: newQty, total: newQty * Number(service.price) };
                }
            }
            return service;
        });
        const Total = updatedServices.reduce((acc, curr) => acc + Number(curr.total), 0)
        setServicesTotal(Total);
        setSelectedServices(updatedServices);
    }
    // console.log(selectedServices)
    return (
        <div className={styles.wrap}>
            <h5 className={styles.title}>Additional Services</h5>
            <p className={styles.note}>Enhance your journey with optional services</p>
            <div className={styles.list}>
                {Services.map((service, index) => {
                    const selected = selectedServices.find((s) => s.name === service.name);
                    const isSelected = Boolean(selected);
                    return (
                        <div key={index} className={`${styles.card}${isSelected ? ` ${styles.cardSelected}` : ''}`}>
                            <div className={styles.row}>
                                <div className={styles.switch}>
                                    <input
                                        onChange={() => handleServiceToggle(service)}
                                        checked={isSelected}
                                        className={styles.switchInput}
                                        type="checkbox"
                                        role="switch"
                                        id={`switchCheckDefault-${index+1}`}
                                    />
                                    <label className={styles.switchLabel} htmlFor={`switchCheckDefault-${index+1}`}>
                                        {service?.name}
                                    </label>
                                </div>
                                <div className={styles.price}>
                                    <div className={styles.priceValue}>
                                        <PriceDisplay price={service.price} currency={currency} />
                                    </div>
                                    <div className={styles.priceType}>
                                        {service.type === 'per_person' ? 'per person' : 'per booking'}
                                    </div>
                                </div>
                            </div>
                            {isSelected && service.type === 'per_person' && (
                                <div className={styles.qtyRow}>
                                    <span className={styles.qtyLabel}>Quantity</span>
                                    <div className={styles.qtyBox}>
                                        <button
                                            type="button"
                                            onClick={() => handleQuantityChange(service.name, 'minus')}
                                            className={styles.qtyBtn}
                                            disabled={selected.quantity <= 1}
                                            aria-label={`Decrease ${service.name}`}
                                        >
                                            −
                                        </button>
                                        <span className={styles.qtyValue}>{selected.quantity}</span>
                                        <button
                                            type="button"
                                            onClick={() => handleQuantityChange(service.name, 'plus')}
                                            className={styles.qtyBtn}
                                            aria-label={`Increase ${service.name}`}
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
