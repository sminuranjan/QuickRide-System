package com.example.backend.controller;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.example.backend.entity.User;
import com.example.backend.service.UserService;

import lombok.Data;

@RestController
@Deprecated
@RequestMapping("/admin/drivers")
public class LicenseReviewController {

    private final UserService userService;
    private final String reviewerEmails;

    public LicenseReviewController(
            UserService userService,
            @Value("${app.license.reviewers:}") String reviewerEmails) {
        this.userService = userService;
        this.reviewerEmails = reviewerEmails;
    }

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingDrivers(@AuthenticationPrincipal UserDetails reviewer) {
        requireReviewer(reviewer);
        List<PendingDriver> pending = userService.getPendingDrivers().stream()
                .map(user -> new PendingDriver(user.getId(), user.getName(), user.getEmail(),
                        userService.decryptLicenseNumber(user)))
                .toList();
        return ResponseEntity.ok(pending);
    }

    @PostMapping("/{driverId}/license-status")
    public ResponseEntity<?> updateLicenseStatus(
            @PathVariable Long driverId,
            @RequestBody LicenseStatusRequest request,
            @AuthenticationPrincipal UserDetails reviewer) {
        requireReviewer(reviewer);
        User updated = userService.updateDriverLicenseStatus(
                driverId, request.getStatus(), reviewer.getUsername());
        return ResponseEntity.ok(Map.of(
                "id", updated.getId(),
                "status", updated.getLicenseVerificationStatus(),
                "reviewedAt", updated.getLicenseReviewedAt()));
    }

    private void requireReviewer(UserDetails user) {
        if (user == null || reviewerEmails == null || reviewerEmails.isBlank()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "License review is not configured");
        }
        boolean permitted = Arrays.stream(reviewerEmails.split(","))
                .map(String::trim)
                .anyMatch(email -> email.equalsIgnoreCase(user.getUsername()));
        if (!permitted) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only configured license reviewers can access this resource");
        }
    }

    public record PendingDriver(Long id, String name, String email, String drivingLicenseNumber) { }

    @Data
    public static class LicenseStatusRequest {
        private String status;
    }
}
