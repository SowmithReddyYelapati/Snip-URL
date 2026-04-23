package com.example.urlshortener.controller;

import com.example.urlshortener.dto.ShortenRequest;
import com.example.urlshortener.dto.ShortenResponse;
import com.example.urlshortener.service.UrlShorteningService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.Map;

@RestController
@RequestMapping("/")
public class UrlShortenerController {

    private final UrlShorteningService urlShorteningService;

    public UrlShortenerController(UrlShorteningService urlShorteningService) {
        this.urlShorteningService = urlShorteningService;
    }

    @PostMapping("/api/v1/shorten")
    public ResponseEntity<ShortenResponse> shortenUrl(@Valid @RequestBody ShortenRequest request, HttpServletRequest httpRequest) {
        String baseUrl = ServletUriComponentsBuilder.fromRequestUri(httpRequest)
                .replacePath(null)
                .build()
                .toUriString();
        ShortenResponse response = urlShorteningService.shortenUrl(request, baseUrl);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    @GetMapping("/{shortUrlCode:[a-zA-Z0-9\\-_]{1,50}}")
    public ResponseEntity<Void> redirectUrl(@PathVariable String shortUrlCode, HttpServletRequest request) {
        String ipAddress = request.getRemoteAddr();
        String userAgent = request.getHeader(HttpHeaders.USER_AGENT);

        String originalUrl = urlShorteningService.getOriginalUrl(shortUrlCode, ipAddress, userAgent);

        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(originalUrl))
                .build();
    }

    @GetMapping("/api/v1/analytics/{shortUrlCode}")
    public ResponseEntity<Map<String, Object>> getAnalytics(@PathVariable String shortUrlCode) {
        Map<String, Object> analytics = urlShorteningService.getAnalytics(shortUrlCode);
        return ResponseEntity.ok(analytics);
    }

    @DeleteMapping("/api/v1/link/{shortUrlCode}")
    public ResponseEntity<Void> deleteLink(@PathVariable String shortUrlCode) {
        urlShorteningService.deleteUrl(shortUrlCode);
        return ResponseEntity.noContent().build();
    }
}
