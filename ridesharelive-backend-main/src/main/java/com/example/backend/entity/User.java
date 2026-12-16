package com.example.backend.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.Instant;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "users")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    @Column(unique = true, nullable = false)
    private String email;

    private String password;

    @Column(length = 20)
    private String role;

    @Column(name = "vehicle_category", length = 30)
    private String vehicleCategory;

    @JsonIgnore
    @Column(name = "driving_license_number", length = 512)
    private String drivingLicenseNumber;

    @Column(name = "license_verification_status", length = 20)
    private String licenseVerificationStatus;

    private Instant licenseReviewedAt;

    @Column(length = 254)
    private String licenseReviewedBy;

    // User.builder().name().email()
}
