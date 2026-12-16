package com.example.backend.service;

import java.time.Instant;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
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

    public Ride bookRide(Ride ride) {
        return rideRepository.save(ride);
    }

    public Ride updateStatus(Long rideId, Ride.Status status, User driver) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();

        if (!"DRIVER".equalsIgnoreCase(driver.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only drivers can update a ride");
        }

        if (status == Ride.Status.ACCEPTED
                && ride.getStatus() == Ride.Status.REQUESTED
                && ride.getDriverId() == null) {
            ride.setDriverId(driver.getId());
        } else {
            requireAssignedDriver(ride, driver);
            boolean validTransition = (ride.getStatus() == Ride.Status.ACCEPTED && status == Ride.Status.PICKED)
                    || (ride.getStatus() == Ride.Status.PICKED && status == Ride.Status.COMPLETED);
            if (!validTransition) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Invalid ride status transition");
            }
        }

        ride.setStatus(status);
        return rideRepository.save(ride);
    }

    public Ride updateDriverLocation(Long rideId, User driver, Double latitude, Double longitude) {
        Ride ride = rideRepository.findById(rideId).orElseThrow();
        requireAssignedDriver(ride, driver);

        if (ride.getStatus() != Ride.Status.ACCEPTED && ride.getStatus() != Ride.Status.PICKED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Location sharing is only available during an active ride");
        }
        if (latitude == null || longitude == null
                || latitude < -90 || latitude > 90
                || longitude < -180 || longitude > 180) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valid latitude and longitude are required");
        }

        ride.setDriverLatitude(latitude);
        ride.setDriverLongitude(longitude);
        ride.setDriverLocationUpdatedAt(Instant.now());
        return rideRepository.save(ride);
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

    public List<Ride> getRequestedRides() {
        return rideRepository.findAll().stream()
                .filter(r -> r.getStatus()  == Ride.Status.REQUESTED)
                .toList();
    }




    public Ride getRideById(Long rideId) {
        return rideRepository.findById(rideId).orElse(null);
    }
}
