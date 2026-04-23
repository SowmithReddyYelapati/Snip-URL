# SnipURL - Premium URL Shortener 🚀

A high-performance, production-ready URL shortening service built with Spring Boot, PostgreSQL, and Redis.

## ✨ Features
- **Custom Aliases**: Create branded links (e.g., `snip.it/my-blog`).
- **QR Code Generation**: Automatically generate QR codes for every link.
- **Real-time Analytics**: Track clicks, IP addresses, and user agents.
- **Expiration Support**: Set links to expire after a certain period.
- **Premium UI**: Sleek, glassmorphic dark mode dashboard.

---

## ☁️ Deployment Guide (Render)

### 1. Push to GitHub
1. Create a new repository on GitHub.
2. Run these commands in your local terminal:
   ```bash
   git init
   git add .
   git commit -m "Ready for deployment"
   git branch -M main
   git remote add origin YOUR_GITHUB_REPO_URL
   git push -u origin main
   ```

### 2. Create a Database on Render
1. Go to [Render Dashboard](https://dashboard.render.com).
2. Click **New** -> **PostgreSQL**.
3. Name it `snipurl-db`.
4. Click **Create Database**.
5. **Important**: Copy the **Internal Database URL** once it's created.

### 3. Create a Web Service on Render
1. Click **New** -> **Web Service**.
2. Connect your GitHub repository.
3. Select **Docker** as the Runtime.
4. In the **Environment Variables** section, add:
   - `SPRING_DATASOURCE_URL`: (Your Internal URL, but start it with `jdbc:postgresql://` instead of `postgres://`)
   - `SPRING_DATASOURCE_USERNAME`: (From Render Postgres)
   - `SPRING_DATASOURCE_PASSWORD`: (From Render Postgres)
   - `SPRING_DATASOURCE_DRIVER`: `org.postgresql.Driver`
   - `SPRING_JPA_DIALECT`: `org.hibernate.dialect.PostgreSQLDialect`
   - `APP_BASE_URL`: `https://your-app-name.onrender.com`
5. Click **Create Web Service**.

---

## 🛠️ Local Development
1. Clone the repo.
2. Run `./mvnw spring-boot:run`.
3. Open `http://localhost:8080`.
