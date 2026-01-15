# Deployment Guide - AI Survey Application

> **Document Type:** Production Deployment Instructions  
> **Version:** 1.0  
> **Audience:** Developers, Hobby Projects  
> **Cost Optimization:** Maximum free tier utilization

## Overview

This guide provides step-by-step instructions for deploying the AI-Assisted Interview Survey Web Application to production. Given this is a hobby project, all recommendations prioritize **free tiers and minimal cost**.

---

## Architecture Summary

| Component | Technology | Production Service |
|-----------|-----------|-------------------|
| Frontend + API | Next.js 15 (App Router) | Vercel (Free) or Railway (Free) |
| CMS + Backend | PayloadCMS 3.0 | Bundled with Next.js |
| Database | PostgreSQL | Supabase (Free tier) |
| AI Provider | Google Gemini 2.5 Flash | Google AI Studio (Free tier) |
| Media Storage | PayloadCMS Media | Vercel Blob or Supabase Storage |

---

## Cost Breakdown (Monthly Estimates)

| Service | Free Tier Limits | Estimated Cost |
|---------|-----------------|----------------|
| **Vercel** | 100GB bandwidth, 1000 build minutes | **$0** |
| **Supabase** | 500MB database, 1GB storage | **$0** |
| **Google AI** | Gemini Flash free tier (generous) | **$0** |
| **Domain** (optional) | N/A | ~$12/year |
| **Total** | | **≈ $0 - $1/month** |

---

## Prerequisites

Before deploying, ensure you have:

- [ ] [Vercel account](https://vercel.com) (free)
- [ ] [Supabase account](https://supabase.com) (free)
- [ ] [Google AI Studio account](https://aistudio.google.com) (free)
- [ ] [GitHub account](https://github.com) (free)
- [ ] Git installed locally
- [ ] Node.js 20.x or 22.x

---

## Step 1: Database Setup (Supabase)

### 1.1 Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign in
2. Click **"New Project"**
3. Fill in:
   - **Name:** `ai-survey-prod`
   - **Database Password:** Generate a strong password (save this!)
   - **Region:** Choose closest to your users
4. Wait for project provisioning (~2 minutes)

### 1.2 Get Connection String

1. Go to **Project Settings** → **Database**
2. Copy the **Connection string (URI)** under "Connection Pooling"
3. Replace `[YOUR-PASSWORD]` with your saved password
4. Your connection string looks like:
   ```
   postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
   ```

> [!IMPORTANT]
> Use the **pooled connection** (port 6543) for serverless deployments like Vercel. The direct connection (port 5432) can exhaust connection limits.

### 1.3 Configure SSL Mode

For Supabase, append `?sslmode=require` to your connection string:
```
postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?sslmode=require
```

---

## Step 2: Google AI API Key

### 2.1 Get Gemini API Key

1. Go to [Google AI Studio](https://aistudio.google.com)
2. Click **"Get API Key"**
3. Create a new API key or use existing
4. Copy the API key (starts with `AIza...`)

> [!NOTE]
> Gemini 2.5 Flash has a generous free tier. For hobby projects with ~100-500 survey responses/month, you'll stay well within free limits.

---

## Step 3: Prepare for Deployment

### 3.1 Update Next.js Config for Standalone Output

Edit `next.config.mjs` to enable standalone output for Docker deployments (optional, only if using Docker):

```javascript
const nextConfig = {
  output: 'standalone', // Add this line only for Docker deployments
  // ... rest of config
}
```

> [!TIP]
> For **Vercel deployments**, you do NOT need standalone mode. Vercel handles this automatically.

### 3.2 Create Production Environment Variables

Your production `.env` needs these values:

```bash
# Database (from Supabase Step 1.2)
DATABASE_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?sslmode=require

# PayloadCMS Secret (generate a secure random string)
PAYLOAD_SECRET=your-super-secure-random-string-at-least-32-chars

# Google AI (from Step 2.1)
GOOGLE_AI_API_KEY=AIza...your-api-key...

# App URL (update after deployment)
NEXT_PUBLIC_SERVER_URL=https://your-app-name.vercel.app
```

**Generate a secure `PAYLOAD_SECRET`:**
```bash
openssl rand -base64 32
```

---

## Step 4: Deploy to Vercel (Recommended)

Vercel is the easiest and most cost-effective option for Next.js + PayloadCMS.

### 4.1 Push Code to GitHub

```bash
# Ensure your code is committed
git add .
git commit -m "Prepare for production deployment"
git push origin main
```

### 4.2 Import Project on Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Click **"Import Git Repository"**
3. Select your `ai-survey` repository
4. Configure project:
   - **Framework Preset:** Next.js (auto-detected)
   - **Root Directory:** `./` (leave default)
   - **Build Command:** `pnpm run build`
   - **Install Command:** `pnpm install`

### 4.3 Configure Environment Variables

In Vercel project settings → **Environment Variables**, add:

| Variable | Value | Environment |
|----------|-------|-------------|
| `DATABASE_URL` | (from Supabase) | All |
| `PAYLOAD_SECRET` | (generated secret) | All |
| `GOOGLE_AI_API_KEY` | (from Google AI) | All |
| `NEXT_PUBLIC_SERVER_URL` | `https://your-project.vercel.app` | All |

### 4.4 Deploy

1. Click **"Deploy"**
2. Wait for build to complete (~3-5 minutes)
3. Your app is live at `https://your-project.vercel.app`

---

## Step 5: Post-Deployment Setup

### 5.1 Create Admin User

1. Navigate to `https://your-app.vercel.app/admin`
2. You'll see the PayloadCMS first-user creation form
3. Create your admin account

### 5.2 Run Database Migrations

PayloadCMS automatically handles schema creation on first boot. If you need to push schema changes:

```bash
# Locally with DATABASE_URL pointing to production
pnpm payload migrate:create
pnpm payload migrate
```

> [!WARNING]
> Never run migrations directly against production without backup. For hobby projects, this is usually fine, but back up your Supabase database first if you have real data.

### 5.3 Update NEXT_PUBLIC_SERVER_URL

After deployment, update the `NEXT_PUBLIC_SERVER_URL` environment variable in Vercel with your actual deployed URL.

---

## Alternative: Deploy with Railway (Free Tier)

Railway offers $5/month free credits, suitable for hobby projects.

### Railway Setup

1. Go to [railway.app](https://railway.app)
2. Click **"New Project"** → **"Deploy from GitHub"**
3. Select your repository
4. Add environment variables (same as Vercel)
5. Railway will auto-detect Next.js and deploy

**Pros:**
- Slightly more generous compute
- Built-in PostgreSQL option (can replace Supabase)

**Cons:**
- $5/month credit may run out with heavy usage
- Slightly more complex setup

---

## Alternative: Deploy with Docker (Self-Hosted)

For maximum control or to use your own server (e.g., a $5/month VPS like Hetzner or DigitalOcean).

### Docker Deployment Steps

1. **Build the image:**
   ```bash
   docker build -t ai-survey .
   ```

2. **Run with environment variables:**
   ```bash
   docker run -d \
     -p 3000:3000 \
     -e DATABASE_URL="your-postgres-url" \
     -e PAYLOAD_SECRET="your-secret" \
     -e GOOGLE_AI_API_KEY="your-key" \
     -e NEXT_PUBLIC_SERVER_URL="https://yourdomain.com" \
     ai-survey
   ```

3. **Use a reverse proxy** (Caddy recommended):
   ```caddyfile
   yourdomain.com {
     reverse_proxy localhost:3000
   }
   ```

> [!TIP]
> For a $5/month VPS, consider using [Coolify](https://coolify.io) for a self-hosted PaaS experience with automatic SSL.

---

## Environment Variables Reference

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | ✅ Yes |
| `PAYLOAD_SECRET` | Secret for PayloadCMS auth/encryption | ✅ Yes |
| `GOOGLE_AI_API_KEY` | Google Gemini API key | ✅ Yes |
| `NEXT_PUBLIC_SERVER_URL` | Full URL of deployed app | ✅ Yes |
| `NODE_ENV` | Set to `production` | Auto-set |

---

## Monitoring & Maintenance

### Free Monitoring Options

| Tool | Purpose | Link |
|------|---------|------|
| **Vercel Analytics** | Traffic & performance | Built-in |
| **Supabase Dashboard** | Database health | Built-in |
| **Better Stack (Logtail)** | Logs | [betterstack.com](https://betterstack.com) |
| **UptimeRobot** | Uptime monitoring | [uptimerobot.com](https://uptimerobot.com) |

### Database Backups

Supabase free tier includes:
- Daily automatic backups (retained for 7 days)
- Point-in-time recovery on paid plans

For manual backup:
```bash
pg_dump $DATABASE_URL > backup-$(date +%Y%m%d).sql
```

---

## Scaling Considerations

If your hobby project grows:

| Bottleneck | Solution | Cost |
|------------|----------|------|
| **Database connections** | Use connection pooling (already configured) | $0 |
| **Database size (>500MB)** | Upgrade Supabase to Pro ($25/mo) | $25/mo |
| **Bandwidth (>100GB)** | Upgrade Vercel to Pro ($20/mo) | $20/mo |
| **AI API calls** | Pay-as-you-go Gemini (very cheap) | ~$0.01-0.10/survey |

---

## Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| "Database connection failed" | Wrong connection string | Use pooled connection (port 6543) |
| "Self-signed certificate" | Missing SSL mode | Add `?sslmode=require` to DATABASE_URL |
| "NEXT_PUBLIC_SERVER_URL not set" | Missing env var | Add the deployed URL to environment |
| "AI service not configured" | Missing API key | Add `GOOGLE_AI_API_KEY` to environment |
| Build times out | Large dependencies | Increase build memory in Vercel settings |

### Logs

**Vercel:** Project dashboard → Functions → View logs

**Supabase:** Project dashboard → Database → Logs

---

## Security Checklist

- [ ] Use strong, unique `PAYLOAD_SECRET` (32+ characters)
- [ ] Never commit `.env` files to Git
- [ ] Use environment variables for all secrets
- [ ] Enable Vercel deployment protection (optional)
- [ ] Set up admin user with strong password
- [ ] Review Supabase Row Level Security (RLS) if needed

---

## Quick Reference

```bash
# Development
pnpm dev

# Build for production
pnpm build

# Run production build locally
pnpm start

# Generate types after schema changes
pnpm generate:types

# Run migrations
pnpm payload migrate
```

---

## Support Resources

- [PayloadCMS Docs](https://payloadcms.com/docs)
- [Next.js Deployment](https://nextjs.org/docs/deployment)
- [Vercel Docs](https://vercel.com/docs)
- [Supabase Docs](https://supabase.com/docs)
- [Google AI Docs](https://ai.google.dev/docs)

---

## Summary

For a **$0/month** hobby deployment:

1. **Database:** Supabase Free (500MB PostgreSQL)
2. **Hosting:** Vercel Free (100GB bandwidth)
3. **AI:** Google Gemini Free tier
4. **Domain:** Optional (Vercel provides `.vercel.app` subdomain)

This stack can comfortably handle **1,000+ survey responses per month** within free tier limits.
