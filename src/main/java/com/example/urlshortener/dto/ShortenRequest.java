package com.example.urlshortener.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import org.hibernate.validator.constraints.URL;
import java.time.LocalDateTime;

@Data
public class ShortenRequest {
    @NotBlank(message = "Original URL cannot be empty")
    @URL(message = "Must be a valid URL")
    private String originalUrl;

    private String customAlias;

    private LocalDateTime expiresAt;
}
