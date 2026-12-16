package com.example.backend.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.backend.entity.User;
import com.example.backend.security.JwtUtil;
import com.example.backend.service.UserService;
import com.example.backend.service.RideService;

import lombok.Data;

@RestController
@RequestMapping("/auth")
public class AuthController {

    @Autowired
    UserService userService;

    @Autowired
    JwtUtil jwtUtil;

    @Autowired
    RideService rideService;

    @Value("${app.license.reviewers:}")
    private String licenseReviewers;

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        boolean valid = userService.validateCredentials(request.getEmail(), request.getPassword());
        if (!valid) {
            return ResponseEntity.status(401).body("Invalid Creds");
        }
        User user = userService.findByEmail(request.getEmail()).get();
        if ("DRIVER".equalsIgnoreCase(user.getRole()) && rideService.hasActiveRideForDriver(user.getId())) {
            return ResponseEntity.status(HttpStatus.LOCKED)
                    .body("This driver account is already signed in and completing a ride. Try again after the ride ends.");
        }
        boolean reviewer = isLicenseReviewer(user.getEmail());
        if (!reviewer && "DRIVER".equalsIgnoreCase(user.getRole())
                && !"VERIFIED".equals(user.getLicenseVerificationStatus())) {
            String message = "REJECTED".equals(user.getLicenseVerificationStatus())
                    ? "Driver license verification was rejected. Contact support."
                    : "Driver account pending license verification.";
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(message);
        }
        String effectiveRole = reviewer ? "ADMIN" : user.getRole();
        Map<String, Object> claims = new HashMap<>();
        claims.put("role", effectiveRole);
        String token = jwtUtil.generateToken(request.getEmail(), claims);
        Map<String, Object> response = new HashMap<>();
        response.put("token", token);
        response.put("name", user.getName());
        response.put("role", effectiveRole);
        response.put("id", user.getId());
        response.put("licenseVerificationStatus", user.getLicenseVerificationStatus());
        response.put("vehicleCategory", user.getVehicleCategory());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/signup")
    public ResponseEntity<?> register(@RequestBody SignupRequest request) {
        if ("DRIVER".equalsIgnoreCase(request.getRole()) && !request.isLicenseConsent()) {
            return ResponseEntity.badRequest().body("Consent is required to store the license number for review.");
        }
        User user = User.builder()
                .name(request.getName())
                .email(request.getEmail())
                .password(request.getPassword())
                .role(request.getRole())
                .vehicleCategory(request.getVehicleCategory())
                .drivingLicenseNumber(request.getDrivingLicenseNumber())
                .build();
        User saved = userService.registerUser(user);
        Map<String, Object> response = new HashMap<>();
        response.put("message", "DRIVER".equals(saved.getRole())
                ? "Driver signup received. Sign-in will be enabled after license review."
                : "User registered successfully.");
        response.put("licenseVerificationStatus", saved.getLicenseVerificationStatus());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/driver-application")
    public ResponseEntity<?> updateDriverApplication(@RequestBody SignupRequest request) {
        User updated = userService.updateDriverApplication(request.getEmail(), request.getPassword(),
                request.getDrivingLicenseNumber(), request.getVehicleCategory(), request.isLicenseConsent());
        return ResponseEntity.ok(Map.of(
                "message", "Driver details received. Sign-in will be enabled after license review.",
                "licenseVerificationStatus", updated.getLicenseVerificationStatus()));
    }

    private boolean isLicenseReviewer(String email) {
        if (licenseReviewers == null || licenseReviewers.isBlank()) return false;
        return java.util.Arrays.stream(licenseReviewers.split(","))
                .map(String::trim)
                .anyMatch(allowed -> allowed.equalsIgnoreCase(email));
    }

    @Data
    public static class SignupRequest {

        private String name;
        private String email;
        private String password;
        private String role;
        private String drivingLicenseNumber;
        private String vehicleCategory;
        private boolean licenseConsent;
    }

    @Data
    public static class LoginRequest {

        private String email;
        private String password;
    }
}
