package com.example.urlshortener.repository;

import com.example.urlshortener.model.UrlAnalytics;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public interface UrlAnalyticsRepository extends JpaRepository<UrlAnalytics, Long> {
    long countByUrlMappingId(Long urlMappingId);

    @Modifying
    @Transactional
    @Query("DELETE FROM UrlAnalytics a WHERE a.urlMapping.id = :urlMappingId")
    void deleteByUrlMappingId(@Param("urlMappingId") Long urlMappingId);
}
