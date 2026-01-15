# Contributing to AI-Assisted Interview Survey

Thank you for your interest in contributing to this project! 🎉

This document provides guidelines and instructions for contributing to the AI-Assisted Interview Survey application.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Commit Guidelines](#commit-guidelines)
- [Pull Request Process](#pull-request-process)
- [Issue Guidelines](#issue-guidelines)
- [Project Structure](#project-structure)

## 📜 Code of Conduct

By participating in this project, you agree to maintain a welcoming and respectful environment. Please:

- Be respectful and inclusive in your language
- Accept constructive criticism gracefully
- Focus on what is best for the project and community
- Show empathy towards other contributors

## 🚀 Getting Started

### Prerequisites

Before contributing, ensure you have:

- Node.js 18.20+ or 20.9+
- pnpm 9 or 10
- Git
- A PostgreSQL database (local or Supabase)
- A Google AI API key (for AI features)

### Setting Up Your Development Environment

1. **Fork the repository** on GitHub

2. **Clone your fork**
   ```bash
   git clone https://github.com/YOUR_USERNAME/ai-survey.git
   cd ai-survey
   ```

3. **Add the upstream remote**
   ```bash
   git remote add upstream https://github.com/ORIGINAL_OWNER/ai-survey.git
   ```

4. **Install dependencies**
   ```bash
   pnpm install
   ```

5. **Copy environment variables**
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` with your local configuration.

6. **Start the development server**
   ```bash
   pnpm dev
   ```

## 🔄 Development Workflow

### Branching Strategy

We use a feature branch workflow:

- `main` — Production-ready code
- `feature/*` — New features (e.g., `feature/add-likert-scale`)
- `fix/*` — Bug fixes (e.g., `fix/chat-scroll-issue`)
- `docs/*` — Documentation updates
- `refactor/*` — Code refactoring

### Creating a Feature Branch

```bash
# Sync with upstream
git fetch upstream
git checkout main
git merge upstream/main

# Create your feature branch
git checkout -b feature/your-feature-name
```

### Running Tests

Before submitting a PR, ensure all tests pass:

```bash
# Run all tests
pnpm test

# Run integration tests
pnpm test:int

# Run end-to-end tests
pnpm test:e2e

# Run linting
pnpm lint
```

## 📝 Coding Standards

### TypeScript

- Use TypeScript for all new code
- Enable strict mode
- Define explicit types for function parameters and return values
- Avoid `any` type — use `unknown` if the type is truly unknown

### React & Next.js

- Use functional components with hooks
- Use the App Router conventions (not Pages Router)
- Server Components by default, Client Components (`'use client'`) only when necessary
- Prefer composition over prop drilling

### CSS

- Use CSS custom properties (variables) for theming
- Follow the design token system in `index.css`
- Keep styles modular — use CSS Modules or component-scoped styles
- Mobile-first responsive design

### File Naming

- React components: `PascalCase.tsx` (e.g., `ChatInterface.tsx`)
- Utilities/helpers: `camelCase.ts` (e.g., `formatDate.ts`)
- API routes: lowercase with hyphens (e.g., `route.ts` in `/api/chat/`)
- Test files: `*.test.ts` or `*.spec.ts`

### Code Organization

```typescript
// 1. Imports (external, then internal)
import { useState } from 'react'
import { formatDate } from '@/lib/utils'

// 2. Types/Interfaces
interface Props {
  title: string
}

// 3. Component/Function
export function MyComponent({ title }: Props) {
  // ...
}
```

## 💬 Commit Guidelines

We follow [Conventional Commits](https://www.conventionalcommits.org/):

### Format

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

### Types

| Type | Description |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation changes |
| `style` | Code style (formatting, semicolons, etc.) |
| `refactor` | Code refactoring |
| `test` | Adding or updating tests |
| `chore` | Maintenance tasks |

### Examples

```bash
feat(chat): add typing indicator animation
fix(survey): resolve question ordering bug
docs: update installation instructions
refactor(api): simplify chat route handler
test(chat): add integration tests for AI responses
```

## 🔍 Pull Request Process

1. **Update your branch** with the latest changes from `main`
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. **Push your changes**
   ```bash
   git push origin feature/your-feature-name
   ```

3. **Create a Pull Request** on GitHub with:
   - A clear, descriptive title
   - Description of what changes were made and why
   - Link to any related issues
   - Screenshots/recordings for UI changes

4. **Address review feedback** — push additional commits as needed

5. **Merge** — Once approved, your PR will be merged

### PR Checklist

Before submitting, ensure:

- [ ] Code follows the project's coding standards
- [ ] All tests pass (`pnpm test`)
- [ ] Linting passes (`pnpm lint`)
- [ ] New features have tests
- [ ] Documentation is updated if needed
- [ ] Commit messages follow conventions

## 🐛 Issue Guidelines

### Reporting Bugs

When reporting a bug, include:

- **Description**: Clear summary of the issue
- **Steps to Reproduce**: Numbered list of steps
- **Expected Behavior**: What should happen
- **Actual Behavior**: What actually happens
- **Environment**: OS, browser, Node.js version
- **Screenshots**: If applicable

### Requesting Features

When requesting a feature:

- **Problem Statement**: What problem does this solve?
- **Proposed Solution**: How should it work?
- **Alternatives Considered**: Other approaches you've thought of
- **Additional Context**: Mockups, examples, etc.

## 📁 Project Structure

Understanding the project layout helps you navigate the codebase:

```
ai-survey/
├── AI/                      # Documentation
│   ├── epics/               # Epic specifications
│   ├── features/            # Feature specifications
│   ├── PDR.md               # Product Design Requirements
│   └── architecture.md      # Technical architecture
│
├── src/
│   ├── app/                 # Next.js App Router
│   │   ├── (frontend)/      # Public-facing pages
│   │   │   ├── survey/      # Survey pages
│   │   │   └── page.tsx     # Homepage
│   │   ├── (payload)/       # PayloadCMS admin pages
│   │   └── api/             # API routes
│   │       └── chat/        # AI chat endpoint
│   │
│   ├── collections/         # PayloadCMS collections
│   │   ├── Surveys.ts       # Survey collection
│   │   ├── Questions.ts     # Question collection
│   │   └── Responses.ts     # Response collection
│   │
│   ├── components/          # React components
│   │   ├── chat/            # Chat interface components
│   │   └── ui/              # Shared UI components
│   │
│   └── lib/                 # Shared utilities
│       ├── ai/              # AI-related logic
│       └── utils/           # General utilities
│
├── tests/                   # Test files
│   ├── e2e/                 # End-to-end tests
│   └── unit/                # Unit tests
│
└── public/                  # Static assets
```

## ❓ Questions?

If you have questions about contributing:

1. Check existing [Issues](../../issues) and [Discussions](../../discussions)
2. Open a new Discussion for general questions
3. Open an Issue for bugs or feature requests

---

Thank you for contributing! Your efforts help make this research tool better for everyone. 🙌
