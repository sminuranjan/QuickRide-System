package com.example.backend.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.backend.entity.User;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    java.util.List<User> findByRoleIgnoreCaseAndLicenseVerificationStatusOrderByIdAsc(String role, String status);

}


//COntroller -> Service->repository
