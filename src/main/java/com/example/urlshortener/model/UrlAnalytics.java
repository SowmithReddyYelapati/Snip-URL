package com.example.urlshortener.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "url_analytics")
@Data
@NoArgsConstructor
public class UrlAnalytics {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "url_mapping_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private UrlMapping urlMapping;

    @Column(nullable = false)
    private LocalDateTime clickTimestamp = LocalDateTime.now();
    
    @Column(length = 45)
    private String ipAddress;
    
    @Column(length = 255)
    private String userAgent;
}
