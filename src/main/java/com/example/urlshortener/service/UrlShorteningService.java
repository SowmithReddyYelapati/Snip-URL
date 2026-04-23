package com.example.urlshortener.service;

import com.example.urlshortener.dto.ShortenRequest;
import com.example.urlshortener.dto.ShortenResponse;
import com.example.urlshortener.exception.ResourceNotFoundException;
import com.example.urlshortener.model.UrlAnalytics;
import com.example.urlshortener.model.UrlMapping;
import com.example.urlshortener.repository.UrlAnalyticsRepository;
import com.example.urlshortener.repository.UrlMappingRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Service
public class UrlShorteningService {

    private static final Logger log = LoggerFactory.getLogger(UrlShorteningService.class);

    private final UrlMappingRepository urlMappingRepository;
    private final UrlAnalyticsRepository urlAnalyticsRepository;
    private final Base62Encoder base62Encoder;
    private final RedisTemplate<String, Object> redisTemplate;

    @Value("${app.base-url:http://localhost:8080}")
    private String configuredBaseUrl;

    private static final String CACHE_PREFIX = "url:";
    private static final long ID_OFFSET = 1000000L; // Start from 1,000,000 to look like Bitly

    public UrlShorteningService(UrlMappingRepository urlMappingRepository,
                                UrlAnalyticsRepository urlAnalyticsRepository,
                                Base62Encoder base62Encoder,
                                RedisTemplate<String, Object> redisTemplate) {
        this.urlMappingRepository = urlMappingRepository;
        this.urlAnalyticsRepository = urlAnalyticsRepository;
        this.base62Encoder = base62Encoder;
        this.redisTemplate = redisTemplate;
    }

    @Transactional
    public ShortenResponse shortenUrl(ShortenRequest request, String baseUrl) {
        // Use configured base URL if available, otherwise use the one from request
        String finalBaseUrl = (configuredBaseUrl != null && !configuredBaseUrl.contains("localhost")) 
                              ? configuredBaseUrl : baseUrl;

        // Handle Custom Alias
        if (request.getCustomAlias() != null && !request.getCustomAlias().isBlank()) {
            String alias = request.getCustomAlias().trim();
            if (urlMappingRepository.findByShortUrl(alias).isPresent()) {
                throw new IllegalArgumentException("Custom alias '" + alias + "' is already taken");
            }
            UrlMapping mapping = new UrlMapping();
            mapping.setOriginalUrl(request.getOriginalUrl());
            mapping.setCreatedAt(LocalDateTime.now());
            mapping.setExpiresAt(request.getExpiresAt());
            mapping.setShortUrl(alias);
            mapping = urlMappingRepository.save(mapping);
            cacheUrl(alias, mapping.getOriginalUrl());
            return new ShortenResponse(finalBaseUrl + "/" + alias, mapping.getOriginalUrl(),
                    mapping.getExpiresAt() != null ? mapping.getExpiresAt().toString() : null);
        }

        // Default Auto-generated Short URL
        UrlMapping mapping = new UrlMapping();
        mapping.setOriginalUrl(request.getOriginalUrl());
        mapping.setCreatedAt(LocalDateTime.now());
        mapping.setExpiresAt(request.getExpiresAt());

        // Placeholder
        mapping.setShortUrl(java.util.UUID.randomUUID().toString().substring(0, 15));
        mapping = urlMappingRepository.save(mapping);

        // Add offset to make the code look like Bitly (e.g. ID 1 -> 1,000,001 -> '4C92')
        String shortUrlCode = base62Encoder.encode(mapping.getId() + ID_OFFSET);
        mapping.setShortUrl(shortUrlCode);
        urlMappingRepository.save(mapping);

        // Cache
        cacheUrl(shortUrlCode, mapping.getOriginalUrl());

        return new ShortenResponse(finalBaseUrl + "/" + shortUrlCode, mapping.getOriginalUrl(),
                mapping.getExpiresAt() != null ? mapping.getExpiresAt().toString() : null);
    }

    public String getOriginalUrl(String shortUrlCode, String ipAddress, String userAgent) {
        // Try cache first
        String cachedUrl = getCachedUrl(shortUrlCode);

        UrlMapping mapping = urlMappingRepository.findByShortUrl(shortUrlCode)
                .orElseThrow(() -> new ResourceNotFoundException("URL not found"));

        if (cachedUrl == null) {
            cacheUrl(shortUrlCode, mapping.getOriginalUrl());
        }

        if (mapping.getExpiresAt() != null && mapping.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResourceNotFoundException("URL has expired");
        }

        recordAnalytics(mapping, ipAddress, userAgent);

        return mapping.getOriginalUrl();
    }

    @Transactional
    public void deleteUrl(String shortUrlCode) {
        log.info("Request to delete URL: {}", shortUrlCode);
        UrlMapping mapping = urlMappingRepository.findByShortUrl(shortUrlCode)
                .orElseThrow(() -> new ResourceNotFoundException("URL not found with code: " + shortUrlCode));
        
        // Database will now automatically delete analytics due to @OnDelete Cascade
        urlMappingRepository.delete(mapping);
        
        try {
            redisTemplate.delete(CACHE_PREFIX + shortUrlCode);
        } catch (Exception e) {
            log.warn("Cache cleanup failed for {}: {}", shortUrlCode, e.getMessage());
        }
        log.info("Successfully deleted URL: {}", shortUrlCode);
    }

    public Map<String, Object> getAnalytics(String shortUrlCode) {
        UrlMapping mapping = urlMappingRepository.findByShortUrl(shortUrlCode)
                .orElseThrow(() -> new ResourceNotFoundException("URL not found"));

        long clicks = urlAnalyticsRepository.countByUrlMappingId(mapping.getId());

        Map<String, Object> response = new HashMap<>();
        response.put("shortUrl", shortUrlCode);
        response.put("originalUrl", mapping.getOriginalUrl());
        response.put("createdAt", mapping.getCreatedAt());
        response.put("totalClicks", clicks);

        return response;
    }

    private void cacheUrl(String shortUrlCode, String originalUrl) {
        try {
            redisTemplate.opsForValue().set(CACHE_PREFIX + shortUrlCode, originalUrl, Duration.ofDays(7));
        } catch (Exception e) {
            log.warn("Redis cache write failed for '{}': {}", shortUrlCode, e.getMessage());
        }
    }

    private String getCachedUrl(String shortUrlCode) {
        try {
            return (String) redisTemplate.opsForValue().get(CACHE_PREFIX + shortUrlCode);
        } catch (Exception e) {
            log.warn("Redis cache read failed for '{}': {}", shortUrlCode, e.getMessage());
            return null;
        }
    }

    private void recordAnalytics(UrlMapping mapping, String ipAddress, String userAgent) {
        UrlAnalytics analytics = new UrlAnalytics();
        analytics.setUrlMapping(mapping);
        analytics.setClickTimestamp(LocalDateTime.now());
        analytics.setIpAddress(ipAddress);
        analytics.setUserAgent(userAgent);
        urlAnalyticsRepository.save(analytics);
    }
}
