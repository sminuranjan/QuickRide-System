package com.example.backend.service;

import java.time.Instant;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.example.backend.entity.Ride;
import com.example.backend.entity.User;
import com.example.backend.repository.RideRepository;

@Service
public class RideService {

    @Autowired
    private RideRepository rideRepository;

    @Value("${app.ride.otp-secret}")
    private String rideOtpSecret;

    @Value("${app.coupon.code:}") private String couponCode;
    @Value("${app.coupon.percent:0}") private double couponPercent;
    @Value("${app.coupon.flat:0}") private double couponFlat;
    @Value("${app.coupon.max-discount:0}") private double couponMaxDiscount;

    public double couponDiscount(String submittedCode, double fare) {
        if (couponCode.isBlank() || submittedCode == null || !couponCode.equalsIgnoreCase(submittedCode.trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This coupon code is not valid");
        }
        double discount = couponFlat > 0 ? couponFlat : fare * couponPercent / 100.0;
        if (couponMaxDiscount > 0) discount = Math.min(discount, couponMaxDiscount);
        return Math.round(Math.min(discount, fare) * 100.0) / 100.0;
    }

    public Ride bookRide(Ride ride) {
        double fare = calculateFare(ride.getRideCategory(), ride.getDistanceKm());
        if (ride.getCouponCode() != null && !ride.getCouponCode().isBlank()) {
            fare -= couponDiscount(ride.getCouponCode(), fare);
        }
        ride.setFare(Math.round(fare * 100.0) / 100.0);
        if (ride.getPickupLatitude() != null || ride.getPickupLongitude() != null) {
            validateCoordinates(ride.getPickupLatitude(), ride.getPickupLongitude());
        }
        return rideRepository.save(ride);
    }

    public Ride getOwnedRide(Long rideId, User rider) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();
        if (!"RIDER".equalsIgnoreCase(rider.getRole()) || !rider.getId().equals(ride.getRiderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the rider who booked this ride can pay for it");
        }
        return ride;
    }

    public Ride saveRide(Ride ride) { return rideRepository.save(ride); }

    public Map<String, Double> getFareQuotes(Double distanceKm) {
        validateDistance(distanceKm);
        return Map.of(
                "Bike", calculateFare("Bike", distanceKm),
                "Car", calculateFare("Car", distanceKm),
                "Premium", calculateFare("Premium", distanceKm),
                "Car XL", calculateFare("Car XL", distanceKm),
                "Parcel Bike", calculateFare("Parcel Bike", distanceKm));
    }

    private double calculateFare(String rideCategory, Double distanceKm) {
        validateDistance(distanceKm);
        double rate = switch (rideCategory == null ? "" : rideCategory) {
            case "Bike" -> 10;
            case "Parcel Bike" -> 10.5;
            case "Car" -> 13;
            case "Premium" -> 14;
            case "Car XL" -> 15;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid ride category");
        };
        return Math.round(rate * distanceKm * 100.0) / 100.0;
    }

    private void validateDistance(Double distanceKm) {
        if (distanceKm == null || !Double.isFinite(distanceKm) || distanceKm <= 0 || distanceKm > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid route distance is required");
        }
    }

    public Ride updateStatus(Long rideId, Ride.Status status, User driver, String otp) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();

        if (!"DRIVER".equalsIgnoreCase(driver.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only drivers can update a ride");
        }

        if (status == Ride.Status.ACCEPTED
                && ride.getStatus() == Ride.Status.REQUESTED
                && ride.getDriverId() == null) {
            if (driver.getVehicleCategory() == null || ride.getRideCategory() == null
                    || !driver.getVehicleCategory().equalsIgnoreCase(ride.getRideCategory())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "This request is for a different vehicle category");
            }
            ride.setDriverId(driver.getId());
            ride.setStartOtpNonce(UUID.randomUUID().toString());
            ride.setStartOtpAttempts(0);
        } else {
            requireAssignedDriver(ride, driver);
            if (ride.getStatus() == Ride.Status.ARRIVED && status == Ride.Status.PICKED) {
                int attempts = ride.getStartOtpAttempts() == null ? 0 : ride.getStartOtpAttempts();
                if (attempts >= 5) {
                    throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                            "Too many incorrect start codes. Ask the rider to contact support.");
                }
                if (!isValidStartOtp(ride, otp)) {
                    ride.setStartOtpAttempts(attempts + 1);
                    rideRepository.save(ride);
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Incorrect start code");
                }
                ride.setStartOtpNonce(null);
                ride.setStartOtpAttempts(0);
            }
            boolean validTransition = (ride.getStatus() == Ride.Status.ARRIVED && status == Ride.Status.PICKED
                    && otp != null)
                    || (ride.getStatus() == Ride.Status.PICKED && status == Ride.Status.COMPLETED);
            if (!validTransition) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        status == Ride.Status.PICKED ? "Driver arrival and a valid rider OTP are required to start the ride"
                                : "Invalid ride status transition");
            }
        }

        ride.setStatus(status);
        if (status == Ride.Status.COMPLETED) {
            ride.setDriverLatitude(null);
            ride.setDriverLongitude(null);
            ride.setDriverLocationUpdatedAt(null);
            ride.setRiderLatitude(null);
            ride.setRiderLongitude(null);
            ride.setRiderLocationUpdatedAt(null);
            ride.setStartOtpNonce(null);
            ride.setStartOtpAttempts(0);
            ride.setDriverArrivalReported(false);
        }
        return rideRepository.save(ride);
    }

    public Ride reportDriverArrival(Long rideId, User driver, Double latitude, Double longitude) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();
        requireAssignedDriver(ride, driver);
        if (ride.getStatus() != Ride.Status.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Arrival can only be reported before the ride starts");
        }
        validateCoordinates(latitude, longitude);
        ride.setDriverLatitude(latitude);
        ride.setDriverLongitude(longitude);
        ride.setDriverLocationUpdatedAt(Instant.now());
        ride.setDriverArrivalReported(true);

        boolean riderLocationIsFresh = ride.getRiderLatitude() != null && ride.getRiderLongitude() != null
                && ride.getRiderLocationUpdatedAt() != null
                && ride.getRiderLocationUpdatedAt().isAfter(Instant.now().minusSeconds(120));
        Double arrivalTargetLatitude = riderLocationIsFresh ? ride.getRiderLatitude() : ride.getPickupLatitude();
        Double arrivalTargetLongitude = riderLocationIsFresh ? ride.getRiderLongitude() : ride.getPickupLongitude();

        if (arrivalTargetLatitude != null && arrivalTargetLongitude != null) {
            double distanceMeters = distanceMeters(latitude, longitude, arrivalTargetLatitude, arrivalTargetLongitude);
            if (distanceMeters > 150) {
                ride.setDriverArrivalReported(false);
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        riderLocationIsFresh
                                ? "Move within 150 meters of the rider's recent live location, then report arrival again"
                                : "Move within 150 meters of the booked pickup location, then report arrival again");
            }
            ride.setStatus(Ride.Status.ARRIVED);
        }
        return rideRepository.save(ride);
    }

    public Ride confirmDriverArrival(Long rideId, User rider) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();
        if (!"RIDER".equalsIgnoreCase(rider.getRole()) || !rider.getId().equals(ride.getRiderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the rider on this ride can confirm pickup arrival");
        }
        if (ride.getStatus() != Ride.Status.ACCEPTED || !Boolean.TRUE.equals(ride.getDriverArrivalReported())
                || ride.getPickupLatitude() != null || ride.getPickupLongitude() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "There is no manual pickup arrival awaiting confirmation");
        }
        ride.setStatus(Ride.Status.ARRIVED);
        return rideRepository.save(ride);
    }

    public String getStartOtp(Long rideId, User rider) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();
        if (!"RIDER".equalsIgnoreCase(rider.getRole()) || !rider.getId().equals(ride.getRiderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the rider on this ride can view the start OTP");
        }
        if (ride.getStatus() != Ride.Status.ARRIVED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The start OTP is shown after the driver reaches pickup");
        }
        return generateStartOtp(ride);
    }

    private boolean isValidStartOtp(Ride ride, String submittedOtp) {
        if (submittedOtp == null || !submittedOtp.matches("\\d{6}") || ride.getStartOtpNonce() == null) {
            return false;
        }
        return MessageDigest.isEqual(
                generateStartOtp(ride).getBytes(StandardCharsets.UTF_8),
                submittedOtp.getBytes(StandardCharsets.UTF_8));
    }

    private String generateStartOtp(Ride ride) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(rideOtpSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = mac.doFinal((ride.getId() + ":" + ride.getStartOtpNonce()).getBytes(StandardCharsets.UTF_8));
            long value = Integer.toUnsignedLong(ByteBuffer.wrap(digest).getInt()) % 1_000_000;
            return String.format("%06d", value);
        } catch (Exception exception) {
            throw new IllegalStateException("Could not generate the ride start code", exception);
        }
    }

    private double distanceMeters(double lat1, double lon1, double lat2, double lon2) {
        double earthRadiusMeters = 6_371_000;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return earthRadiusMeters * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    public Ride updateDriverLocation(Long rideId, User driver, Double latitude, Double longitude) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();
        requireAssignedDriver(ride, driver);

        if (ride.getStatus() != Ride.Status.ACCEPTED && ride.getStatus() != Ride.Status.ARRIVED
                && ride.getStatus() != Ride.Status.PICKED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Location sharing is only available during an active ride");
        }
        validateCoordinates(latitude, longitude);

        ride.setDriverLatitude(latitude);
        ride.setDriverLongitude(longitude);
        ride.setDriverLocationUpdatedAt(Instant.now());
        return rideRepository.save(ride);
    }

    public Ride updateRiderLocation(Long rideId, User rider, Double latitude, Double longitude) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();
        if (!"RIDER".equalsIgnoreCase(rider.getRole()) || !rider.getId().equals(ride.getRiderId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the rider on this ride can share location");
        }
        requireActiveRide(ride);
        validateCoordinates(latitude, longitude);
        ride.setRiderLatitude(latitude);
        ride.setRiderLongitude(longitude);
        ride.setRiderLocationUpdatedAt(Instant.now());
        return rideRepository.save(ride);
    }

    public Ride stopLocationSharing(Long rideId, User user) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();
        requireActiveRide(ride);
        if (user.getId().equals(ride.getRiderId()) && "RIDER".equalsIgnoreCase(user.getRole())) {
            ride.setRiderLatitude(null);
            ride.setRiderLongitude(null);
            ride.setRiderLocationUpdatedAt(null);
        } else if (user.getId().equals(ride.getDriverId()) && "DRIVER".equalsIgnoreCase(user.getRole())) {
            ride.setDriverLatitude(null);
            ride.setDriverLongitude(null);
            ride.setDriverLocationUpdatedAt(null);
        } else {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only ride participants can stop sharing location");
        }
        return rideRepository.save(ride);
    }

    private void requireActiveRide(Ride ride) {
        if (ride.getStatus() != Ride.Status.ACCEPTED && ride.getStatus() != Ride.Status.ARRIVED
                && ride.getStatus() != Ride.Status.PICKED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Location sharing is only available during an accepted ride");
        }
    }

    private void validateCoordinates(Double latitude, Double longitude) {
        if (latitude == null || longitude == null
                || latitude < -90 || latitude > 90
                || longitude < -180 || longitude > 180) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valid latitude and longitude are required");
        }
    }

    public boolean isRideParticipant(Ride ride, User user) {
        return user.getId().equals(ride.getRiderId()) || user.getId().equals(ride.getDriverId());
    }

    private void requireAssignedDriver(Ride ride, User driver) {
        if (!"DRIVER".equalsIgnoreCase(driver.getRole())
                || ride.getDriverId() == null
                || !ride.getDriverId().equals(driver.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the assigned driver can update this ride");
        }
    }

    public List<Ride> getRidesForUser(User user) {
        return rideRepository.findAll().stream()
                .filter(r -> (r.getRiderId() != null && r.getRiderId().equals(user.getId()))
                || (r.getDriverId() != null && r.getDriverId().equals(user.getId())))
                .toList();
    }

    public List<Ride> getRequestedRides(User driver) {
        return rideRepository.findAll().stream()
                .filter(r -> r.getStatus()  == Ride.Status.REQUESTED)
                .filter(r -> driver.getVehicleCategory() != null
                        && driver.getVehicleCategory().equalsIgnoreCase(r.getRideCategory()))
                .toList();
    }

    public boolean hasActiveRideForDriver(Long driverId) {
        return rideRepository.findAll().stream()
                .anyMatch(ride -> driverId.equals(ride.getDriverId())
                        && (ride.getStatus() == Ride.Status.ACCEPTED
                            || ride.getStatus() == Ride.Status.ARRIVED
                            || ride.getStatus() == Ride.Status.PICKED));
    }




    public Ride getRideById(Long rideId) {
        return rideRepository.findById(rideId).orElse(null);
    }
}
