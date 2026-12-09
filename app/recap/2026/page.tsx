import type { Metadata } from "next";

import styles from "./recap.module.css";

const intro = "우리가 함께 뛴 경기와 기억하고 싶은 순간들.";

export const metadata: Metadata = {
  title: "BOBO 2026",
  description: "2026년 BOBO가 함께 뛴 경기와 기억하고 싶은 순간들.",
};

export default function RecapPage() {
  return (
    <main className={styles.recap} aria-labelledby="recap-title">
      <div className={styles.cover}>
        <h1 id="recap-title" className={styles.title}>
          <span>BOBO</span>
          {" "}
          <span className={styles.year}>2026</span>
        </h1>
        <p className={styles.intro}>
          <span className="sr-only">{intro}</span>
          <span aria-hidden="true">
            {Array.from(intro, (character, index) => (
              <span
                key={index}
                className={styles.typeCharacter}
                style={{ animationDelay: `${720 + index * 50}ms` }}
              >
                {character}
              </span>
            ))}
          </span>
        </p>
      </div>
    </main>
  );
}
