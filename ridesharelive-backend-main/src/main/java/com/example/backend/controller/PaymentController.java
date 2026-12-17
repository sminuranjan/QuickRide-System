package com.example.backend.controller;

import com.example.backend.entity.Ride;
import com.example.backend.entity.User;
import com.example.backend.service.RideService;
import com.example.backend.service.UserService;
import com.example.backend.repository.RideRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/payments")
public class PaymentController {
    private final RideService rides;
    private final UserService users;
    private final RideRepository rideRepository;
    private final ObjectMapper objectMapper;
    private final RestClient razorpay = RestClient.create("https://api.razorpay.com/v1");

    @Value("${app.razorpay.key-id:}") private String keyId;
    @Value("${app.razorpay.key-secret:}") private String keySecret;
    @Value("${app.razorpay.webhook-secret:}") private String webhookSecret;

    public PaymentController(RideService rides, UserService users, RideRepository rideRepository, ObjectMapper objectMapper) {
        this.rides = rides; this.users = users; this.rideRepository = rideRepository; this.objectMapper = objectMapper;
    }

    @PostMapping("/ride/{rideId}/order")
    public Map<String, Object> createOrder(@PathVariable Long rideId, @AuthenticationPrincipal UserDetails principal) {
        Ride ride = rides.getOwnedRide(rideId, users.findByEmail(principal.getUsername()).orElseThrow());
        requireConfigured();
        if (!"PAYMENT_PENDING".equals(ride.getStatus().name()) || !"PENDING".equals(ride.getPaymentStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This ride is not awaiting online payment");
        }
        if (ride.getRazorpayOrderId() != null) return orderResponse(ride);
        Map<?, ?> order = razorpay.post().uri("/orders").headers(h -> h.setBasicAuth(keyId, keySecret))
                .body(Map.of("amount", (long)Math.round(ride.getFare() * 100), "currency", "INR", "receipt", "quickride-" + ride.getId()))
                .retrieve().body(Map.class);
        if (order == null || order.get("id") == null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not create payment order");
        ride.setRazorpayOrderId(order.get("id").toString());
        rides.saveRide(ride);
        return orderResponse(ride);
    }

    private Map<String, Object> orderResponse(Ride ride) {
        return Map.of("keyId", keyId, "orderId", ride.getRazorpayOrderId(), "amount", Math.round(ride.getFare() * 100), "currency", "INR", "name", "QuickRide", "description", "Ride booking " + ride.getId());
    }

    @PostMapping("/ride/{rideId}/verify")
    public Ride verifyPayment(@PathVariable Long rideId, @RequestBody VerifyRequest request, @AuthenticationPrincipal UserDetails principal) {
        Ride ride = rides.getOwnedRide(rideId, users.findByEmail(principal.getUsername()).orElseThrow());
        requireConfigured();
        if (ride.getRazorpayOrderId() == null || !ride.getRazorpayOrderId().equals(request.razorpay_order_id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment order does not match this ride");
        String expected = hmac(keySecret, request.razorpay_order_id + "|" + request.razorpay_payment_id);
        if (!MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), (request.razorpay_signature == null ? "" : request.razorpay_signature).getBytes(StandardCharsets.UTF_8))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment signature is invalid");
        Map<?, ?> payment = getPayment(request.razorpay_payment_id);
        if (payment == null || !ride.getRazorpayOrderId().equals(payment.get("order_id")) || !Long.valueOf(Math.round(ride.getFare() * 100)).equals(((Number)payment.get("amount")).longValue())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment does not match the correct ride and amount");
        if ("authorized".equals(payment.get("status"))) {
            razorpay.post().uri("/payments/{id}/capture", request.razorpay_payment_id).headers(h -> h.setBasicAuth(keyId, keySecret))
                    .body(Map.of("amount", Math.round(ride.getFare() * 100), "currency", "INR")).retrieve().toBodilessEntity();
            payment = getPayment(request.razorpay_payment_id);
        }
        if (payment == null || !"captured".equals(payment.get("status"))) throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment has not been captured yet");
        ride.setPaymentStatus("PAID");
        ride.setStatus(Ride.Status.REQUESTED);
        return rides.saveRide(ride);
    }

    private void requireConfigured() {
        if (keyId.isBlank() || keySecret.isBlank()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Online payments are not configured yet");
    }
    private Map<?, ?> getPayment(String paymentId) {
        return razorpay.get().uri("/payments/{id}", paymentId).headers(h -> h.setBasicAuth(keyId, keySecret)).retrieve().body(Map.class);
    }
    @PostMapping("/webhook")
    public Map<String, String> webhook(@RequestBody String rawBody, @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        if (webhookSecret.isBlank() || signature == null || !MessageDigest.isEqual(hmac(webhookSecret, rawBody).getBytes(StandardCharsets.UTF_8), signature.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid payment webhook signature");
        }
        try {
            JsonNode event = objectMapper.readTree(rawBody);
            if ("payment.captured".equals(event.path("event").asText())) {
                JsonNode payment = event.path("payload").path("payment").path("entity");
                String orderId = payment.path("order_id").asText();
                var ride = rideRepository.findByRazorpayOrderId(orderId);
                if (ride.isPresent() && "captured".equals(payment.path("status").asText())
                        && payment.path("amount").asLong() == Math.round(ride.get().getFare() * 100)
                        && ride.get().getStatus() == Ride.Status.PAYMENT_PENDING) {
                    ride.get().setPaymentStatus("PAID");
                    ride.get().setStatus(Ride.Status.REQUESTED);
                    rideRepository.save(ride.get());
                }
            }
            return Map.of("status", "ok");
        } catch (ResponseStatusException exception) { throw exception; }
        catch (Exception exception) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment webhook payload"); }
    }
    private String hmac(String secret, String message) {
        try { Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256")); return HexFormat.of().formatHex(mac.doFinal(message.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception ex) { throw new IllegalStateException("Could not verify payment", ex); }
    }
    public static class VerifyRequest { public String razorpay_order_id; public String razorpay_payment_id; public String razorpay_signature; }
}
