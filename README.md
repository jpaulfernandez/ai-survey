# 🎤 AI-Assisted Interview Survey

> A modern, AI-powered research tool for conducting structured interviews at scale via chat

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/)
[![PayloadCMS](https://img.shields.io/badge/PayloadCMS-3.0-blue)](https://payloadcms.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-2.0_Flash-4285F4?logo=google)](https://ai.google.dev/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

## 📖 Overview

This web application is an **AI-assisted interview tool** designed to collect higher-quality qualitative and quantitative responses than traditional surveys. The tool feels like a structured interview conducted via chat, not a form.

The AI acts as a **neutral interviewer** whose sole role is to clarify, probe, and ensure understanding — never to lead, interpret, or persuade respondents.

### Key Features

- 🗂️ **Form Builder** — Google Forms–like survey creation with multiple question types
- 💬 **Chat-Based Interviews** — Conversational respondent experience, one question at a time
- 🤖 **AI Interviewer** — Smart follow-up questions with strict guardrails
- 📊 **Answer Explorer** — Review responses, export to CSV, quality tagging
- 🔒 **Research Integrity** — Bias prevention and neutral AI behavior

## 🏗️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 15 (App Router), React 19 |
| **Backend/CMS** | PayloadCMS 3.0 |
| **Database** | PostgreSQL (Supabase) |
| **AI Provider** | Google Gemini 2.0 Flash |
| **Styling** | Custom CSS with modern design tokens |

## 🚀 Quick Start

### Prerequisites

- Node.js 18.20+ or 20.9+
- pnpm 9 or 10
- PostgreSQL database (local or Supabase)
- Google AI API key

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/ai-survey.git
   cd ai-survey
   ```

2. **Copy environment variables**
   ```bash
   cp .env.example .env
   ```

3. **Configure your `.env` file**
   ```env
   # Database (PostgreSQL)
   DATABASE_URL=postgresql://user:password@localhost:5432/ai_survey

   # PayloadCMS Secret (generate with: openssl rand -base64 32)
   PAYLOAD_SECRET=your_secret_here_at_least_32_characters

   # Google AI API Key (get from: https://aistudio.google.com)
   GOOGLE_AI_API_KEY=your_api_key_here

   # App URL
   NEXT_PUBLIC_SERVER_URL=http://localhost:3000
   ```

4. **Install dependencies**
   ```bash
   pnpm install
   ```

5. **Start the development server**
   ```bash
   pnpm dev
   ```

6. **Open the app**
   - Frontend: [http://localhost:3000](http://localhost:3000)
   - Admin Panel: [http://localhost:3000/admin](http://localhost:3000/admin)

### Docker Setup (Optional)

For a containerized development environment:

```bash
# Start the database and app
docker-compose up

# Or run in detached mode
docker-compose up -d
```

## 📚 Documentation

Detailed documentation is available in the [`AI/`](./AI/) directory:

| Document | Description |
|----------|-------------|
| [PDR.md](./AI/PDR.md) | Product Design Requirements |
| [architecture.md](./AI/architecture.md) | Technical architecture |
| [deployment.md](./AI/deployment.md) | Deployment guide |
| [design_guidelines.md](./AI/design_guidelines.md) | UI/UX guidelines |
| [implementation_plan.md](./AI/implementation_plan.md) | Implementation roadmap |

### Epics

- [E01 - Form Builder](./AI/epics/E01-Form-Builder.md)
- [E02 - Respondent Interface](./AI/epics/E02-Respondent-Interface.md)
- [E03 - AI Interviewer](./AI/epics/E03-AI-Interviewer.md)
- [E04 - Answer Explorer](./AI/epics/E04-Answer-Explorer.md)

## 🧪 Testing

```bash
# Run all tests
pnpm test

# Run integration tests only
pnpm test:int

# Run end-to-end tests only
pnpm test:e2e
```

## 📁 Project Structure

```
ai-survey/
├── AI/                    # Project documentation
│   ├── epics/             # Epic specifications
│   └── features/          # Feature specifications
├── src/
│   ├── app/               # Next.js App Router
│   │   ├── (frontend)/    # Public pages
│   │   ├── (payload)/     # PayloadCMS admin
│   │   └── api/           # API routes
│   ├── collections/       # PayloadCMS collections
│   ├── components/        # React components
│   └── lib/               # Shared utilities
├── tests/                 # Test files
└── public/                # Static assets
```

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](./CONTRIBUTING.md) for details on how to get started.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](./LICENSE) file for details.

## 🙏 Acknowledgments

- [PayloadCMS](https://payloadcms.com/) for the headless CMS framework
- [Google AI](https://ai.google.dev/) for the Gemini API
- [Supabase](https://supabase.com/) for PostgreSQL hosting

---

<p align="center">
  Made with ❤️ for research teams conducting user interviews at scale
</p>
