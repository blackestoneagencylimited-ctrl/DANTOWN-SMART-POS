import { useState } from "react";
import "./openingScreen.css";

export default function OpeningScreen({ onEnter }) {
  const [isOpen, setIsOpen] = useState(true);
  const [isEntering, setIsEntering] = useState(false);

  const enterSystem = () => {
    setIsEntering(true);

    window.setTimeout(() => {
      setIsOpen(false);
      onEnter?.();
    }, 900);
  };

  return (
    <>
      {/* Opening screen launcher */}
      <button
        className="dantown-launcher"
        onClick={() => setIsOpen(true)}
        aria-label="Open DANTOWN introduction"
        title="Welcome to DANTOWN"
      >
        <span className="launcher-pulse" />
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M13.5 2 5 13h6l-.5 9L19 10h-6l.5-8Z"
            fill="currentColor"
          />
        </svg>
      </button>

      {isOpen && (
        <div
          className={`dantown-opening ${
            isEntering ? "dantown-exiting" : ""
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to DANTOWN Electrical Kitale"
        >
          <div className="opening-grid" />
          <div className="opening-glow opening-glow-one" />
          <div className="opening-glow opening-glow-two" />

          {/* Animated electrical circuits */}
          <div className="circuit circuit-one" />
          <div className="circuit circuit-two" />
          <div className="circuit circuit-three" />
          <div className="energy-spark spark-one" />
          <div className="energy-spark spark-two" />
          <div className="energy-spark spark-three" />

          <button
            className="opening-close"
            onClick={() => setIsOpen(false)}
            aria-label="Close introduction"
          >
            ×
          </button>

          <main className="opening-content">
            <div className="opening-symbol">
              <div className="symbol-ring" />
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <path
                  d="M57 8 24 53h25l-6 39 34-52H52l5-32Z"
                  fill="currentColor"
                />
              </svg>
            </div>

            <div className="opening-overline">
              DANTOWN ELECTRICAL KITALE
            </div>

            <h1 className="opening-brand">
              DANTOWN
              <span>ELECTRICAL KITALE</span>
            </h1>

            <div className="opening-divider">
              <span />
              <i>✦</i>
              <span />
            </div>

            <h2 className="opening-slogan">
              BRINGING
              <span>YOUR WORLD TO LIFE</span>
            </h2>

            <p className="opening-description">
              Power. Innovation. Reliability.
              <br />
              Smart business management for your electrical and technology store.
            </p>

            <div className="opening-light">
              <div className="bulb">
                <div className="bulb-glass" />
                <div className="bulb-base" />
              </div>
              <div className="light-rays" />
            </div>

            <button
              className="opening-enter"
              onClick={enterSystem}
              disabled={isEntering}
            >
              <span>
                {isEntering ? "LOADING YOUR POS..." : "ENTER DANTOWN POS"}
              </span>
              <span className="enter-arrow">→</span>
            </button>

            <div className="opening-footer">
              <span className="footer-dot" />
              BRINGING YOUR WORLD TO LIFE
              <span className="footer-dot" />
            </div>
          </main>
        </div>
      )}
    </>
  );
}