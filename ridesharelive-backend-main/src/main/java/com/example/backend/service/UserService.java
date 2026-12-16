package com.example.backend.service;

import java.util.Optional;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.time.Instant;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.example.backend.entity.User;
import com.example.backend.repository.UserRepository;

@Service
public class UserService {

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Value("${app.driver-license.encryption-secret}")
    private String licenseEncryptionSecret;

    public User registerUser(User user) {
        if (!"RIDER".equalsIgnoreCase(user.getRole()) && !"DRIVER".equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose Rider or Driver");
        }
        user.setRole(user.getRole().toUpperCase());
        if ("DRIVER".equals(user.getRole())) {
            if (user.getVehicleCategory() == null || !java.util.Set.of("Bike", "Car", "Premium", "Car XL", "Parcel Bike")
                    .contains(user.getVehicleCategory())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a vehicle category");
            }
            String licenseNumber = user.getDrivingLicenseNumber() == null
                    ? "" : user.getDrivingLicenseNumber().replaceAll("\\s+", "").toUpperCase();
            if (!licenseNumber.matches("[A-Z0-9/-]{8,30}")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid-looking driving license number");
            }
            user.setDrivingLicenseNumber(encryptLicenseNumber(licenseNumber));
            user.setLicenseVerificationStatus("PENDING");
        } else {
            user.setVehicleCategory(null);
            user.setDrivingLicenseNumber(null);
            user.setLicenseVerificationStatus("NOT_REQUIRED");
        }
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        return userRepository.save(user);
    }

    public java.util.List<User> getPendingDrivers() {
        return userRepository.findByRoleIgnoreCaseAndLicenseVerificationStatusOrderByIdAsc("DRIVER", "PENDING");
    }

    public User updateDriverApplication(String email, String rawPassword, String licenseNumber,
            String vehicleCategory, boolean licenseConsent) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No account exists for this email"));
        if (!"DRIVER".equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This account is not registered as a driver");
        }
        if (!passwordEncoder.matches(rawPassword, user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect");
        }
        if (!licenseConsent) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Consent is required to store the license number for review");
        }
        if (vehicleCategory == null || !java.util.Set.of("Bike", "Car", "Premium", "Car XL", "Parcel Bike")
                .contains(vehicleCategory)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a vehicle category");
        }
        String normalizedLicense = licenseNumber == null ? ""
                : licenseNumber.replaceAll("\\s+", "").toUpperCase();
        if (!normalizedLicense.matches("[A-Z0-9/-]{8,30}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid-looking driving license number");
        }
        user.setVehicleCategory(vehicleCategory);
        user.setDrivingLicenseNumber(encryptLicenseNumber(normalizedLicense));
        user.setLicenseVerificationStatus("PENDING");
        user.setLicenseReviewedAt(null);
        user.setLicenseReviewedBy(null);
        return userRepository.save(user);
    }

    public User updateDriverLicenseStatus(Long userId, String status, String reviewerEmail) {
        if (!"VERIFIED".equals(status) && !"REJECTED".equals(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status must be VERIFIED or REJECTED");
        }
        User user = userRepository.findById(userId).orElseThrow();
        if (!"DRIVER".equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This account is not a driver");
        }
        user.setLicenseVerificationStatus(status);
        user.setLicenseReviewedAt(Instant.now());
        user.setLicenseReviewedBy(reviewerEmail);
        user.setDrivingLicenseNumber(null);
        return userRepository.save(user);
    }

    public String decryptLicenseNumber(User user) {
        return decryptLicenseNumber(user.getDrivingLicenseNumber());
    }

    private String encryptLicenseNumber(String value) {
        try {
            byte[] nonce = new byte[12];
            new SecureRandom().nextBytes(nonce);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, licenseKey(), new GCMParameterSpec(128, nonce));
            byte[] ciphertext = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
            return "v1:" + Base64.getEncoder().encodeToString(ByteBuffer.allocate(nonce.length + ciphertext.length)
                    .put(nonce).put(ciphertext).array());
        } catch (Exception exception) {
            throw new IllegalStateException("Could not safely store the driving license number", exception);
        }
    }

    private String decryptLicenseNumber(String value) {
        if (value == null || !value.startsWith("v1:")) return "";
        try {
            byte[] encrypted = Base64.getDecoder().decode(value.substring(3));
            byte[] nonce = java.util.Arrays.copyOfRange(encrypted, 0, 12);
            byte[] ciphertext = java.util.Arrays.copyOfRange(encrypted, 12, encrypted.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, licenseKey(), new GCMParameterSpec(128, nonce));
            return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
        } catch (Exception exception) {
            throw new IllegalStateException("Could not decrypt the stored driving license number", exception);
        }
    }

    private SecretKeySpec licenseKey() throws Exception {
        byte[] keyBytes = MessageDigest.getInstance("SHA-256")
                .digest(licenseEncryptionSecret.getBytes(StandardCharsets.UTF_8));
        return new SecretKeySpec(keyBytes, "AES");
    }

    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(email);
    }

    public boolean validateCredentials(String email, String rawPassword) {
        Optional<User> userOpt = userRepository.findByEmail(email);
        return userOpt.isPresent() && passwordEncoder.matches(rawPassword, userOpt.get().getPassword());
    }

}
