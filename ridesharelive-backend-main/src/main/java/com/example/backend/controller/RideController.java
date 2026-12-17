package com.example.backend.controller;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.CacheControl;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.backend.entity.Ride;
import com.example.backend.entity.User;
import com.example.backend.service.RideService;
import com.example.backend.service.UserService;
import lombok.Data;

@RestController
@RequestMapping("/rides")
public class RideController {

    @Autowired
    private RideService rideService;
    @Autowired
    private UserService userService;

    @PostMapping("/book")
    public ResponseEntity<?> bookRide(@RequestBody Ride ride, @AuthenticationPrincipal UserDetails userDetails) {
        User rider = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        if (!"RIDER".equalsIgnoreCase(rider.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only riders can book a ride");
        }
        ride.setRiderId(rider.getId());
        String paymentMode = ride.getPaymentMode();
        if (paymentMode == null || !java.util.Set.of("CASH", "UPI", "CARD").contains(paymentMode.toUpperCase())) {
            return ResponseEntity.badRequest().body("Choose Cash, UPI, or Card");
        }
        ride.setPaymentMode(paymentMode.toUpperCase());
        ride.setStatus(Ride.Status.REQUESTED);
        ride.setPaymentStatus("CASH".equalsIgnoreCase(paymentMode) ? "CASH_DUE" : "NOT_PROCESSED");
        Ride savedRide = rideService.bookRide(ride);

        return ResponseEntity.ok(savedRide);
    }

    @PostMapping("/coupon/verify")
    public ResponseEntity<?> verifyCoupon(@RequestBody CouponRequest request, @AuthenticationPrincipal UserDetails userDetails) {
        User rider = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        if (!"RIDER".equalsIgnoreCase(rider.getRole())) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only riders can verify coupons");
        Map<String, Double> quotes = rideService.getFareQuotes(request.getDistanceKm());
        Double fare = quotes.get(request.getRideCategory());
        if (fare == null) return ResponseEntity.badRequest().body("Choose a valid ride category");
        double discount = rideService.couponDiscount(request.getCode(), fare);
        return ResponseEntity.ok(Map.of("discount", discount, "fare", Math.round((fare - discount) * 100.0) / 100.0));
    }

    @PostMapping("/quotes")
    public ResponseEntity<?> getFareQuotes(
            @RequestBody FareQuoteRequest request,
            @AuthenticationPrincipal UserDetails userDetails) {
        User rider = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        if (!"RIDER".equalsIgnoreCase(rider.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only riders can request fare quotes");
        }
        return ResponseEntity.ok(rideService.getFareQuotes(request.getDistanceKm()));
    }

    @PostMapping("/status/{rideId}")
    public ResponseEntity<?> updateStatus(
            @PathVariable Long rideId,
            @RequestBody Map<String, String> req,
            @AuthenticationPrincipal UserDetails userDetails) {
        Ride.Status status = Ride.Status.valueOf(req.get("status"));
        User driver = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        Ride updated = rideService.updateStatus(rideId, status, driver, req.get("otp"));
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{rideId}/arrived")
    public ResponseEntity<?> reportDriverArrival(
            @PathVariable Long rideId,
            @RequestBody DriverLocationRequest request,
            @AuthenticationPrincipal UserDetails userDetails) {
        User driver = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        Ride updated = rideService.reportDriverArrival(
                rideId, driver, request.getLatitude(), request.getLongitude());
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{rideId}/confirm-arrival")
    public ResponseEntity<?> confirmDriverArrival(
            @PathVariable Long rideId,
            @AuthenticationPrincipal UserDetails userDetails) {
        User rider = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        return ResponseEntity.ok(rideService.confirmDriverArrival(rideId, rider));
    }

    @GetMapping("/{rideId}/start-otp")
    public ResponseEntity<?> getRideStartOtp(
            @PathVariable Long rideId,
            @AuthenticationPrincipal UserDetails userDetails) {
        User rider = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        String otp = rideService.getStartOtp(rideId, rider);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("otp", otp));
    }

    @PostMapping("/{rideId}/location")
    public ResponseEntity<?> updateDriverLocation(
            @PathVariable Long rideId,
            @RequestBody DriverLocationRequest request,
            @AuthenticationPrincipal UserDetails userDetails) {
        User driver = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        Ride updated = rideService.updateDriverLocation(
                rideId, driver, request.getLatitude(), request.getLongitude());
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{rideId}/rider-location")
    public ResponseEntity<?> updateRiderLocation(
            @PathVariable Long rideId,
            @RequestBody DriverLocationRequest request,
            @AuthenticationPrincipal UserDetails userDetails) {
        User rider = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        Ride updated = rideService.updateRiderLocation(
                rideId, rider, request.getLatitude(), request.getLongitude());
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{rideId}/location/stop")
    public ResponseEntity<?> stopLocationSharing(
            @PathVariable Long rideId,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        return ResponseEntity.ok(rideService.stopLocationSharing(rideId, user));
    }

    @GetMapping("/history")
    public ResponseEntity<?> rideHistory(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        List<Ride> rides = rideService.getRidesForUser(user);
        return ResponseEntity.ok(rides);
    }

    @GetMapping("/requested")
    public ResponseEntity<?> getRequestedRides(@AuthenticationPrincipal UserDetails userDetails) {
        User driver = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        if (!"DRIVER".equalsIgnoreCase(driver.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only drivers can view ride requests");
        }
        return ResponseEntity.ok(rideService.getRequestedRides(driver));
    }

    @GetMapping("/status/{rideId}")
    public ResponseEntity<?> getRideStatus(
            @PathVariable Long rideId,
            @AuthenticationPrincipal UserDetails userDetails) {
        Ride ride = rideService.getRideById(rideId);
        if (ride == null) {
            return ResponseEntity.notFound().build();
        }
        User user = userService.findByEmail(userDetails.getUsername()).orElseThrow();
        if (!rideService.isRideParticipant(ride, user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(ride);
    }

    @Data
    public static class DriverLocationRequest {
        private Double latitude;
        private Double longitude;
    }

    @Data
    public static class FareQuoteRequest {
        private Double distanceKm;
    }

    @Data
    public static class CouponRequest {
        private String code;
        private Double distanceKm;
        private String rideCategory;
    }
}

//history - Driver/Rider GetMapping
//UpdateStatus -> Post mapping
//Get getRidesatus
    // Active Rides - List rides that are not complete Get
