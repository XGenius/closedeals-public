import { useState } from "react";

export function MarketingHeader() {
  const [isOpen, setIsOpen] = useState(false);
  const closeMenu = () => setIsOpen(false);
  const sectionHref = (section: string) =>
    window.location.pathname === "/" ? `#${section}` : `/#${section}`;

  return (
    <nav className="site-nav">
      <div className="container nav-inner">
        <a href="/" className="nav-logo">
          <img src="/logo.svg" alt="CloseDeals" className="nav-logo-img" />
        </a>
        <ul className="nav-links">
          <li>
            <a href={sectionHref("why")}>Why CloseDeals</a>
          </li>
          <li>
            <a href={sectionHref("how-it-works")}>How It Works</a>
          </li>
          <li>
            <a href={sectionHref("features")}>Features</a>
          </li>
          <li>
            <a href="/integrations">Integrations</a>
          </li>
          <li>
            <a href={sectionHref("pricing")}>Pricing</a>
          </li>
        </ul>
        <div className="nav-cta">
          <a href="/signin" className="nav-login">
            Log in
          </a>
          <a href="/signup" className="btn btn-primary">
            Get Started Free
          </a>
        </div>
        <button
          className="mobile-menu-btn"
          aria-label="Toggle menu"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? (
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="6" y1="18" x2="18" y2="6" />
            </svg>
          ) : (
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          )}
        </button>
      </div>
      {isOpen && (
        <div className="mobile-menu">
          <a href={sectionHref("why")} onClick={closeMenu}>
            Why CloseDeals
          </a>
          <a href={sectionHref("how-it-works")} onClick={closeMenu}>
            How It Works
          </a>
          <a href={sectionHref("features")} onClick={closeMenu}>
            Features
          </a>
          <a href="/integrations" onClick={closeMenu}>
            Integrations
          </a>
          <a href={sectionHref("pricing")} onClick={closeMenu}>
            Pricing
          </a>
          <hr className="mobile-menu-divider" />
          <a href="/signin" onClick={closeMenu}>
            Log in
          </a>
          <a
            href="/signup"
            className="btn btn-primary mobile-menu-cta"
            onClick={closeMenu}
          >
            Get Started Free
          </a>
        </div>
      )}
    </nav>
  );
}
