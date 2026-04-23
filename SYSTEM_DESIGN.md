# Distributed URL Shortener System Design

## Architecture Overview
The system is designed to generate short, unique URLs using Base62 encoding and redirect users quickly with minimal latency. It relies on a multi-tier architecture to handle high throughput and scalability.

### Key Components
1. **API Gateway / Load Balancer:**
   - Distributes incoming requests across multiple application instances.
   - Handles SSL termination and initial rate limiting.

2. **Application Servers (Spring Boot):**
   - Stateless servers running the core business logic (URL shortening, redirection, analytics).
   - Easily horizontally scalable.

3. **Cache Layer (Redis):**
   - **Read Optimization:** Stores short-to-long URL mappings for fast lookups.
   - **Rate Limiting:** Tracks request counts to prevent abuse and DDoS attacks.
   - **Analytics Buffering:** (Optional) Temporarily stores click events to batch-insert into the database asynchronously.

4. **Database Tier (PostgreSQL):**
   - Persistent storage for URLs, metadata (expiry), and analytics.
   - **Sharding / Partitioning:** 
     - **Database Sharding:** As the dataset grows, URLs can be sharded based on a hash of the short code or user ID. This distributes the read/write load across multiple database nodes.
     - **Table Partitioning:** The analytics table (clicks) should be partitioned by time (e.g., monthly) to optimize query performance and data retention management.

### Base62 Encoding
- We use a distributed unique ID generator (e.g., Snowflake, or PostgreSQL sequences if scale permits, or Redis INCR) to assign a unique numeric ID to each URL.
- This numeric ID is encoded using Base62 (A-Z, a-z, 0-9) to produce a short string (e.g., 7 characters can represent ~3.5 trillion URLs).

### High Scalability & Performance
- **Read-Heavy Workload:** URL redirections usually outnumber creations by a large margin (e.g., 100:1). Redis caching is critical here. When a URL is not in the cache, it's fetched from the DB and cached.
- **Write-Heavy Analytics:** Every click generates analytics. To avoid overwhelming the DB, we can queue click events (e.g., using Kafka or RabbitMQ) and process them asynchronously in batches, or use a distributed counter in Redis and sync to PostgreSQL periodically.
- **Stateless Architecture:** Application nodes maintain no state, allowing auto-scaling groups to add/remove nodes based on CPU/Memory or Request metrics.

### Features
- **URL Expiry:** A timestamp is stored with each URL. The system checks this upon redirection. Expired URLs return 410 Gone or 404 Not Found.
- **Rate Limiting:** Implemented via Redis to track IP addresses or API keys and restrict the number of requests per minute.
- **Analytics:** Tracks total clicks and last clicked timestamps.
