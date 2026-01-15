'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import './styles.css'

interface Survey {
  id: number
  slug: string
  title: string
  description?: string | null
  status: 'draft' | 'published' | 'closed'
  createdAt: string
}

export default function HomePage() {
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchSurveys() {
      try {
        const response = await fetch('/api/surveys?status=published')
        if (response.ok) {
          const data = await response.json()
          setSurveys(data.docs || [])
        }
      } catch (error) {
        console.error('Failed to fetch surveys:', error)
      } finally {
        setIsLoading(false)
      }
    }
    fetchSurveys()
  }, [])

  const filteredSurveys = surveys.filter((survey) => {
    const query = searchQuery.toLowerCase()
    return (
      survey.title.toLowerCase().includes(query) ||
      survey.slug.toLowerCase().includes(query) ||
      (survey.description && survey.description.toLowerCase().includes(query))
    )
  })

  return (
    <div className="homepage gradient-bg">
      {/* Hero Section */}
      <header className="homepage-hero">
        <div className="hero-content">
          <div className="hero-icon">
            <span className="hero-emoji">🔥</span>
          </div>
          <h1 className="hero-title">AI Interview Surveys</h1>
          <p className="hero-subtitle">
            Engage with our AI-powered conversational surveys and share your insights
          </p>
        </div>

        {/* Search Bar */}
        <div className="search-container">
          <div className="search-input-wrapper">
            <svg
              className="search-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              className="search-input"
              placeholder="Search by survey name or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search surveys"
            />
            {searchQuery && (
              <button
                className="search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="homepage-main">
        {isLoading ? (
          <div className="loading-state">
            <div className="loading-spinner">
              <div className="spinner-dot" />
              <div className="spinner-dot" />
              <div className="spinner-dot" />
            </div>
            <p>Loading surveys...</p>
          </div>
        ) : filteredSurveys.length > 0 ? (
          <>
            <div className="survey-count">
              <span className="count-number">{filteredSurveys.length}</span>
              <span className="count-label">
                {filteredSurveys.length === 1 ? 'survey' : 'surveys'} available
              </span>
            </div>
            <div className="survey-grid">
              {filteredSurveys.map((survey, index) => (
                <Link
                  key={survey.id}
                  href={`/survey/${survey.slug}`}
                  className="survey-card"
                  style={{ '--animation-delay': `${index * 0.05}s` } as React.CSSProperties}
                >
                  <div className="card-header-section">
                    <div className="card-icon">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </div>
                    <span className="status-badge published">
                      <span className="status-dot" />
                      Live
                    </span>
                  </div>
                  <h3 className="card-title">{survey.title}</h3>
                  {survey.description && (
                    <p className="card-description">
                      {survey.description.length > 100
                        ? `${survey.description.slice(0, 100)}...`
                        : survey.description}
                    </p>
                  )}
                  <div className="card-footer">
                    <span className="card-id">ID: {survey.slug}</span>
                    <span className="card-cta">
                      Start Survey
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
                <path d="M8 11h6" />
              </svg>
            </div>
            <h3 className="empty-title">
              {searchQuery ? 'No surveys found' : 'No surveys available'}
            </h3>
            <p className="empty-description">
              {searchQuery
                ? `No surveys match "${searchQuery}". Try a different search term.`
                : 'There are no published surveys at the moment. Check back later!'}
            </p>
            {searchQuery && (
              <button className="btn-secondary" onClick={() => setSearchQuery('')}>
                Clear Search
              </button>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="homepage-footer">
        <p>Powered by AI Interview Platform</p>
      </footer>
    </div>
  )
}
