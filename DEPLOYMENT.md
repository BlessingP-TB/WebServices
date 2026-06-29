# LabSync Deployment Guide

## Local Development

### Prerequisites
- Node.js 20+
- Docker and Docker Compose
- Git

### Start Services

```bash
# Backend and Database
cd backend
docker compose up -d

# Frontend (in another terminal)
cd frontend
node ../node_modules/vite/bin/vite.js
```

Backend: http://localhost:3001
Frontend: http://localhost:5173

### API Endpoints
- Health: GET http://localhost:3001/health
- API: http://localhost:3001/api/

## Docker Deployment

### Build and Run All Services

```bash
# Development (with hot reload)
docker compose -f docker-compose.yml up -d

# Production build
docker compose -f docker-compose.prod.yml up -d
```

### Build Individual Services

```bash
# Backend
docker build -t labsync/backend:latest ./backend

# Frontend
docker build -t labsync/frontend:latest ./frontend
```

## CI/CD Pipeline

The GitHub Actions workflow (`.github/workflows/deploy.yml`) automatically:

1. Builds backend Docker image on push to main
2. Builds frontend on every commit
3. Runs tests
4. Pushes images to Docker Hub (requires DOCKER_USERNAME and DOCKER_PASSWORD secrets)

### Set Up Secrets

Go to Repository Settings → Secrets and add:
- `DOCKER_USERNAME` - Docker Hub username
- `DOCKER_PASSWORD` - Docker Hub personal access token

## Environment Variables

### Backend (.env)
```
DATABASE_URL=mysql://root:root@db:3306/labconnect
MYSQL_HOST=db
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=root
MYSQL_DATABASE=labconnect
PORT=3001
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```

### Frontend (.env)
```
VITE_API_BASE_URL=http://localhost:3001
```

## Database

MySQL runs on port 3307 (3306 internal).

### Connect
```bash
mysql -h 127.0.0.1 -P 3307 -u root -p
# Password: root
```

### Reset Database
```bash
docker exec labsync-mysql mysql -u root -proot -e "DROP DATABASE labconnect; CREATE DATABASE labconnect;"
```

## Health Checks

```bash
# Backend health
curl http://localhost:3001/health

# Frontend health
curl http://localhost:5173

# MySQL health
docker exec labsync-mysql mysqladmin ping -u root -proot
```

## Logs

```bash
# All services
docker compose logs -f

# Backend only
docker compose logs -f backend

# Database only
docker compose logs -f db

# Frontend only
docker compose logs -f frontend
```

## Troubleshooting

### Backend won't start
1. Check MySQL is healthy: `docker compose ps`
2. View logs: `docker compose logs backend`
3. Verify DATABASE_URL in .env

### Frontend can't reach backend
1. Check backend is running: `docker compose ps`
2. Verify proxy in vite.config.js points to http://localhost:3001
3. Check VITE_API_BASE_URL in .env

### Port conflicts
- Backend: 3001
- Frontend: 5173 (dev) / 80 (production)
- MySQL: 3307

Change ports in docker-compose.yml if needed.

## Production Deployment

Use docker-compose.prod.yml for production with:
- Optimized builds
- Health checks
- Resource limits
- Restart policies

```bash
docker compose -f docker-compose.prod.yml up -d
```
