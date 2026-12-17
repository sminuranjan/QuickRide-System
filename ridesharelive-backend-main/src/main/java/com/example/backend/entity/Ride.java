package com.example.backend.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Ride {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String pickupLocation;
    private String dropLocation;
    private Double pickupLatitude;
    private Double pickupLongitude;
    private Double fare;
    private Double distanceKm;
    private String rideCategory;

    private Long driverId;
    private Long riderId;

    private Double driverLatitude;
    private Double driverLongitude;
    private Instant driverLocationUpdatedAt;

    private Double riderLatitude;
    private Double riderLongitude;
    private Instant riderLocationUpdatedAt;

    private Boolean driverArrivalReported;

    @JsonIgnore
    private String startOtpNonce;

    private Integer startOtpAttempts;

    private String paymentMode;
    private String paymentStatus;
    private String razorpayOrderId;
    private String couponCode;

    @Enumerated(EnumType.STRING)
    private Status status;

    public enum Status {
        PAYMENT_PENDING, REQUESTED, ACCEPTED, ARRIVED, PICKED, COMPLETED, CANCELLED
    }

} 

