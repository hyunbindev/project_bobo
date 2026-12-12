"use client";

import { RotateCcw } from "lucide-react";
import { animate, easeInOut } from "motion";
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionStyle, type MotionValue } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";

import { formatMapName } from "@/lib/pubg/maps";

import styles from "./recap.module.css";
import type { RecapData } from "./recap-data";

const subscribeToHydration = () => () => {};
const numberFormat = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const recapMapImages: Record<string, string> = {
  Savage_Main: "/recap/maps/sanhok-preview.webp",
  Tiger_Main: "/recap/maps/taego-preview.webp",
  Baltic_Main: "/recap/maps/erangel-preview.webp",
  Erangel_Main: "/recap/maps/erangel-preview.webp",
};

export default function RecapStory({ battlesData, roster, weeklyGrowth }: RecapData) {
  const intro = "우리가 함께 뛴 경기와 기억하고 싶은 순간들.";
  const year = "2026";
  const growthTitle = "함께한 사람들";
  const growthIndex = 1;
  const growthLeadIn = 0.6;
  const growthPlaySeconds = 6.5;
  const growthSeconds = growthPlaySeconds + growthLeadIn;
  const creditsSeconds = 43;
  const rosterLetters = roster.map((nickname) => Array.from(nickname));
  const distanceKm = battlesData.distanceKm;
  const equatorKm = 40_075;
  const journeyLaps = distanceKm / equatorKm;
  const orbit = { centerX: 50, centerY: 53, radiusX: 47, radiusY: 12 };
  const orbitStart = orbit.centerX - orbit.radiusX;
  const orbitEnd = orbit.centerX + orbit.radiusX;
  const orbitPath = `M ${orbitStart} ${orbit.centerY} A ${orbit.radiusX} ${orbit.radiusY} 0 1 1 ${orbitEnd} ${orbit.centerY} A ${orbit.radiusX} ${orbit.radiusY} 0 1 1 ${orbitStart} ${orbit.centerY}`;
  const journeyLapText = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 }).format(journeyLaps);
  const memberCounts = weeklyGrowth.map(({ members }) => members);
  const lastWeekIndex = weeklyGrowth.length - 1;
  const startTime = Date.parse(weeklyGrowth[0]?.date ?? "");
  const dateSpan = Math.max(1, Date.parse(weeklyGrowth[lastWeekIndex]?.date ?? "") - startTime);
  const minMembers = Math.min(...memberCounts);
  const maxMembers = Math.max(...memberCounts);
  const peakWeekIndex = Math.max(0, memberCounts.indexOf(maxMembers));
  const chartPoints = weeklyGrowth.map(({ date, members }) => {
    const [, month, day] = date.split("-");
    return {
      date,
      members,
      dateLabel: `${Number(month)}.${Number(day)}`,
      x: 7 + ((Date.parse(date) - startTime) / dateSpan) * 86,
      y: 84 - ((members - minMembers) / Math.max(1, maxMembers - minMembers)) * 68,
    };
  });
  const weekIndices = chartPoints.length > 1 ? chartPoints.map((_, index) => index) : [0, 1];
  const weekPositionsX = chartPoints.length > 1 ? chartPoints.map(({ x }) => x) : [7, 7];
  const weekPositionsY = chartPoints.length > 1 ? chartPoints.map(({ y }) => y) : [84, 84];
  const animatedMemberCounts = memberCounts.length > 1 ? memberCounts : [memberCounts[0] ?? 0, memberCounts[0] ?? 0];
  const growthLine = chartPoints.map(({ x, y }, index) => `${index === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
  const growthArea = `${growthLine} L ${weekPositionsX[lastWeekIndex]} 100 L ${weekPositionsX[0]} 100 Z`;

  function orbitPosition(laps: number) {
    const angle = Math.PI + laps * 2 * Math.PI;
    return {
      x: orbit.centerX + orbit.radiusX * Math.cos(angle),
      y: orbit.centerY + orbit.radiusY * Math.sin(angle),
    };
  }

  const weeks = battlesData.weeklyMatches;
  const statScenes = [
    {
      id: "battles",
      label: "함께한 전투",
      seconds: 8,
      total: battlesData.matchCount,
      unit: "경기",
      chartLabel: "주별 누적 경기 수",
      weeks: weeks.map(({ date, matches, cumulativeMatches }) => ({ date, amount: matches, cumulative: cumulativeMatches })),
    },
    {
      id: "combat",
      label: "BOBO클랜의 만행",
      seconds: 7.8,
      metrics: [
        { label: "죽여버린 횟수", total: battlesData.kills },
        { label: "기절시킨 횟수", total: battlesData.knocks },
        { label: "때린량", total: battlesData.damage },
      ],
    },
    {
      id: "chicken",
      label: "우리가 먹은 치킨",
      seconds: 6,
      total: battlesData.chickenCount,
      unit: "마리",
      chartLabel: "주별 누적 치킨 수",
      weeks: weeks.map(({ date, chickens, cumulativeChickens }) => ({ date, amount: chickens, cumulative: cumulativeChickens })),
    },
    {
      id: "journey",
      label: "우리가 이동한 거리",
      seconds: 7,
      total: distanceKm,
      unit: "km",
    },
    {
      id: "time",
      label: "함께 보낸 시간",
      seconds: 7,
      total: battlesData.playedSeconds / 3600,
      unit: "시간",
      chartLabel: "주별 누적 플레이 시간",
      weeks: weeks.map(({ date, playedSeconds, cumulativePlayedSeconds }) => ({
        date,
        amount: playedSeconds / 3600,
        cumulative: cumulativePlayedSeconds / 3600,
      })),
    },
    {
      id: "favorite-maps",
      label: "우리의 단골 맵",
      seconds: 7,
      maps: battlesData.favoriteMaps,
    },
    {
      id: "favorite-pair",
      label: "영혼의 파트너",
      seconds: 8,
      pairs: battlesData.favoritePairs,
    },
  ];

  const scenes = [
    { label: "표지", seconds: 3 },
    { label: growthTitle, seconds: growthSeconds },
    ...statScenes,
    { label: "마무리", seconds: creditsSeconds },
  ];
  const [battles, combat, , journey, , favoriteMaps, favoritePair] = statScenes;
  const battlesIndex = scenes.indexOf(battles);
  const combatIndex = scenes.indexOf(combat);
  const combatTitleLetters = Array.from(combat.label);
  const journeyIndex = scenes.indexOf(journey);
  const favoriteMapsIndex = scenes.indexOf(favoriteMaps);
  const favoritePairIndex = scenes.indexOf(favoritePair);
  const endingIndex = scenes.length - 1;

  const ready = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const reduceMotion = useReducedMotion();
  const [scene, setScene] = useState({ index: 0, finished: false });
  const sceneDuration = scenes[scene.index].seconds;
  const sceneCount = scenes.length;
  const [replayRequested, setReplayRequested] = useState(false);
  const rosterViewport = useRef<HTMLDivElement>(null);
  const isPlaying = !scene.finished && (replayRequested || !reduceMotion);
  const playback = useMotionValue(0);
  const transition = useMotionValue(0);
  const animationsEnabled = ready && !reduceMotion;
  const growthElapsed = useTransform(playback, [growthIndex, growthIndex + 1], [-growthLeadIn, growthPlaySeconds]);
  const growthWeek = useTransform(
    growthElapsed,
    [0, 0.8, 2.95, 3.35, 5.35],
    [0, 0, peakWeekIndex, peakWeekIndex, Math.max(0, lastWeekIndex)],
  );
  const chartX = useTransform(growthWeek, weekIndices, weekPositionsX);
  const chartY = useTransform(growthWeek, weekIndices, weekPositionsY);
  const currentMembers = useTransform(growthWeek, weekIndices, animatedMemberCounts);
  const currentMemberText = useTransform(currentMembers, (members) => numberFormat.format(Math.round(members)));
  const curveClip = useTransform(chartX, (x) => `inset(-1rem ${100 - x}% -1rem -1rem)`);
  const markerX = useTransform(chartX, (x) => `${x}%`);
  const markerY = useTransform(chartY, (y) => `${y}%`);
  const markerScale = useTransform(growthElapsed, [2.95, 3.1, 3.35, 3.6], [1, 1.6, 1.35, 1]);
  const battlesElapsed = useTransform(playback, [battlesIndex, battlesIndex + 1], [0, battles.seconds]);
  const battlesQuoteOpacity = useTransform(battlesElapsed, [5.5, 5.95], [0, 1]);
  const combatElapsed = useTransform(playback, [combatIndex, combatIndex + 1], [0, combat.seconds]);
  const typedCombatTitle = useTransform(combatElapsed, [0.48, 1.5], [0, combatTitleLetters.length]);
  const combatTitleCount = useTransform(typedCombatTitle, Math.floor);
  const combatTitleLift = useTransform(combatElapsed, [1.57, 2.02], [0, 1], { ease: easeInOut });
  const mapsElapsed = useTransform(playback, [favoriteMapsIndex, favoriteMapsIndex + 1], [0, favoriteMaps.seconds]);
  const pairElapsed = useTransform(playback, [favoritePairIndex, favoritePairIndex + 1], [0, favoritePair.seconds]);
  const journeyElapsed = useTransform(playback, [journeyIndex, journeyIndex + 1], [0, journey.seconds]);
  const animatedDistance = useTransform(journeyElapsed, [0.5, 1.95], [0, distanceKm]);
  const journeyDistanceText = useTransform(animatedDistance, (distance) => numberFormat.format(Math.round(distance)));
  const journeyMapOpacity = useTransform(journeyElapsed, [1.65, 2.15], [0, 1]);
  const animatedLaps = useTransform(journeyElapsed, [2, 4.85], [0, journeyLaps]);
  const orbitX = useTransform(animatedLaps, (laps) => `${orbitPosition(laps).x}px`);
  const orbitY = useTransform(animatedLaps, (laps) => `${orbitPosition(laps).y}px`);
  const journeyTrace = useTransform(animatedLaps, (laps) => {
    if (laps >= 1) return orbitPath;
    const { x, y } = orbitPosition(laps);
    return `M ${orbitStart} ${orbit.centerY} A ${orbit.radiusX} ${orbit.radiusY} 0 ${laps > 0.5 ? 1 : 0} 1 ${x} ${y}`;
  });
  const journeyComparisonOpacity = useTransform(journeyElapsed, [4.8, 5.15], [0, 1]);
  const journeyStampOpacity = useTransform(journeyElapsed, [5.35, 5.47], [0, 1]);
  const journeyStampScale = useTransform(journeyElapsed, [5.35, 5.48, 5.7], [1.32, 0.95, 1]);
  const rosterProgress = useTransform(
    playback,
    [endingIndex + 3 / creditsSeconds, endingIndex + 1 - 3 / creditsSeconds],
    [0, roster.length],
  );

  useMotionValueEvent(rosterProgress, "change", (position) => {
    const viewport = rosterViewport.current;
    if (!viewport || !roster.length || reduceMotion || !isPlaying || scene.index !== endingIndex) return;

    const rowHeight = viewport.scrollHeight / roster.length;
    viewport.scrollTop = Math.max(0, (position + 1) * rowHeight - viewport.clientHeight);
  });

  useEffect(() => {
    if (!ready) return;
    if (reduceMotion) {
      transition.jump(scene.index);
      return;
    }
    const animation = animate(transition, scene.index, { duration: 1.05, ease: "easeInOut" });
    return () => animation.stop();
  }, [ready, reduceMotion, scene.index, transition]);

  useEffect(() => {
    if (!ready || !isPlaying) return;
    const target = scene.index + 1;
    const remaining = Math.max(0, target - playback.get());
    const timer = animate(playback, target, {
      duration: remaining * sceneDuration,
      ease: "linear",
      onComplete() {
        setScene(target < sceneCount
          ? { index: target, finished: false }
          : { index: scene.index, finished: true });
      },
    });
    return () => timer.stop();
  }, [ready, isPlaying, scene, playback, sceneCount, sceneDuration]);

  function selectScene(index: number) {
    playback.jump(index);
    if (Math.abs(index - transition.get()) > 1) transition.jump(index);
    if (index === 0 || index === endingIndex) rosterViewport.current?.scrollTo({ top: 0 });
    setScene({ index, finished: false });
  }

  function restartPlayback() {
    selectScene(0);
    setReplayRequested(true);
  }

  const coverOpacity = useTransform(transition, [0.17, 0.48], [1, 0]);
  const boboX = useTransform(transition, [0.1, 0.5], ["0vw", "-66vw"]);
  const yearX = useTransform(transition, [0.1, 0.5], ["0vw", "66vw"]);
  const growthOpacity = useTransform(transition, [0.52, 0.68, 1.18, 1.45], [0, 1, 1, 0]);
  const typedCharacters = useTransform(transition, [0.52, 0.81], [0, growthTitle.length]);
  const characterCount = useTransform(typedCharacters, Math.floor);

  return (
    <main className={styles.recap} data-story={ready}>
      {ready && (
        <div className={styles.controls}>
          <motion.nav
            className={styles.progress}
            aria-label="리캡 장면"
            style={{ "--playback": playback } as MotionStyle & { "--playback": MotionValue<number> }}
          >
            {scenes.map(({ label }, index) => (
              <button
                key={label}
                type="button"
                className={styles.progressButton}
                aria-label={label}
                aria-current={index === scene.index ? "step" : undefined}
                style={{ "--scene-end": index + 1 } as CSSProperties}
                onClick={() => selectScene(index)}
              >
                <span className={styles.progressTrack} aria-hidden="true">
                  <span className={styles.progressFill} />
                </span>
              </button>
            ))}
          </motion.nav>
          <span className={styles.pageCount} aria-hidden="true">{scene.index + 1} / {scenes.length}</span>
        </div>
      )}
      <motion.div
        className={styles.frame}
        style={ready ? { "--transition": transition } as MotionStyle & { "--transition": MotionValue<number> } : undefined}
      >
        <motion.section
          className={styles.cover}
          aria-labelledby="recap-title"
          aria-hidden={ready && scene.index !== 0 ? true : undefined}
          style={ready ? { opacity: coverOpacity } : undefined}
        >
          <h1 id="recap-title" className={styles.title} aria-label={`BOBO GOOD BYE ${year}`}>
            <motion.span style={ready ? { x: boboX } : undefined}>BOBO</motion.span>
            <span className={styles.farewell}>GOOD BYE</span>
            <motion.span
              className={styles.year}
              aria-hidden="true"
              style={ready ? { x: yearX } : undefined}
            >
              {Array.from(year, (digit, index) => {
                // One full turn lets the zero reel move before landing back on zero.
                const stop = 10 + Number(digit);

                return (
                  <span key={index} className={styles.reel}>
                    <span
                      className={styles.reelStrip}
                      style={{
                        "--reel-stop": `-${stop}em`,
                        animationDelay: `${120 + index * 90}ms`,
                      } as CSSProperties}
                    >
                      {Array.from({ length: stop + 1 }, (_, position) => (
                        <span key={position} className={styles.reelDigit}>
                          {position % 10}
                        </span>
                      ))}
                    </span>
                  </span>
                );
              })}
            </motion.span>
          </h1>
          <p className="sr-only">{intro}</p>
        </motion.section>

        <motion.section
          className={styles.growth}
          aria-labelledby="growth-title"
          inert={ready && scene.index !== growthIndex}
          style={ready ? { opacity: growthOpacity } : undefined}
        >
          <div className={styles.growthLayout}>
            <header>
              <motion.h2
                id="growth-title"
                className={styles.growthTitle}
                aria-label={growthTitle}
                style={ready ? {
                  "--character-count": characterCount,
                } as MotionStyle & { "--character-count": MotionValue<number> } : undefined}
              >
                {Array.from(growthTitle, (character, index) => (
                  <span
                    key={index}
                    className={styles.growthCharacter}
                    aria-hidden="true"
                    style={{ "--character-index": index } as CSSProperties}
                  >
                    {character}
                  </span>
                ))}
              </motion.h2>
              {weeklyGrowth.length > 0 && <p className={styles.growthCount} aria-hidden="true">
                <motion.strong>{animationsEnabled ? currentMemberText : memberCounts[lastWeekIndex]}</motion.strong>
                <span>명</span>
              </p>}
            </header>

            {weeklyGrowth.length > 0 ? <motion.figure
              className={styles.growthChart}
              aria-label="주별 클랜원 수 변화"
              data-animated={animationsEnabled}
              style={animationsEnabled ? {
                "--growth-week": growthWeek,
              } as MotionStyle & { "--growth-week": MotionValue<number> } : undefined}
            >
              <div className={styles.growthPlot}>
                <motion.svg
                  className={styles.growthArea}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  style={animationsEnabled ? { clipPath: curveClip } : undefined}
                >
                  <path d={growthArea} className={styles.growthFill} />
                  <path d={growthLine} className={styles.growthInk} vectorEffect="non-scaling-stroke" />
                  <path d={growthLine} className={styles.growthLine} vectorEffect="non-scaling-stroke" />
                </motion.svg>
                <ol className={styles.milestones}>
                  {chartPoints.map(({ date, members, dateLabel, x, y }, index) => (
                    <li
                      key={date}
                      className={styles.milestone}
                      data-peak={index === peakWeekIndex}
                      style={{
                        "--point-x": `${x}%`,
                        "--point-y": `${y}%`,
                        "--week-index": index,
                        "--date-row": index % 2,
                        "--date-row-narrow": index % 3,
                      } as CSSProperties}
                    >
                      <span className={styles.chartDot} aria-hidden="true" title={`${dateLabel} · ${members}명`} />
                      <time className={styles.milestoneLabel} dateTime={date}>
                        {dateLabel}<span className="sr-only"> 기준 {members}명</span>
                      </time>
                    </li>
                  ))}
                </ol>
                {animationsEnabled && (
                  <motion.span
                    className={styles.activeChartDot}
                    aria-hidden="true"
                    style={{ left: markerX, top: markerY, scale: markerScale }}
                  />
                )}
              </div>
            </motion.figure> : <p>집계된 클랜원 기록이 없어요.</p>}
          </div>
        </motion.section>

        {statScenes.map((stat) => {
          const index = scenes.indexOf(stat);
          const titleId = `${stat.id}-title`;

          return (
            <section
              key={stat.id}
              className={styles.statScene}
              aria-labelledby={titleId}
              aria-hidden={ready && scene.index !== index ? true : undefined}
              style={{ "--scene-index": index } as CSSProperties}
            >
              <div className={stat === combat ? `${styles.statLayout} ${styles.combatLayout}` : styles.statLayout}>
                {stat === combat ? (
                  <motion.h2
                    id={titleId}
                    className={`${styles.statTitle} ${styles.combatTitle}`}
                    aria-label={stat.label}
                    data-typing={animationsEnabled}
                    style={animationsEnabled ? {
                      "--combat-title-count": combatTitleCount,
                      "--combat-title-lift": combatTitleLift,
                    } as MotionStyle & Record<"--combat-title-count" | "--combat-title-lift", MotionValue<number>> : undefined}
                  >
                    {combatTitleLetters.map((character, index) => (
                      <span key={index} aria-hidden="true" style={{ "--character-index": index } as CSSProperties}>
                        {character}
                      </span>
                    ))}
                  </motion.h2>
                ) : (
                  <h2 id={titleId} className={styles.statTitle}>{stat.label}</h2>
                )}
                {stat.maps ? (
                  stat.maps.length > 0 ? (
                    <motion.ol
                      className={styles.mapPostcards}
                      aria-label={`${stat.label} 순위`}
                      data-animated={animationsEnabled}
                      style={animationsEnabled ? {
                        "--maps-elapsed": mapsElapsed,
                      } as MotionStyle & { "--maps-elapsed": MotionValue<number> } : undefined}
                    >
                      {stat.maps.map(({ mapName, matches }, index) => (
                        <li key={mapName} style={{ "--card-start": 0.72 + index * 0.42 } as CSSProperties}>
                          {recapMapImages[mapName] && (
                            <Image className={styles.postcardMap} src={recapMapImages[mapName]} alt="" width={560} height={mapName === "Savage_Main" ? 390 : 315} unoptimized />
                          )}
                          <div className={styles.postcardDetails}>
                            <span>{index + 1}위</span>
                            <strong>{formatMapName(mapName)}</strong>
                            <span>{numberFormat.format(matches)}경기</span>
                          </div>
                        </li>
                      ))}
                    </motion.ol>
                  ) : <p>집계된 맵이 없어요.</p>
                ) : stat.pairs ? (
                  stat.pairs.length > 0 ? (
                    <motion.ol className={styles.partnerList} data-animated={animationsEnabled}
                      style={animationsEnabled ? { "--pair-elapsed": pairElapsed } as MotionStyle & { "--pair-elapsed": MotionValue<number> } : undefined}>
                      {stat.pairs.map(({ names, matches }, index) => (
                        <li key={JSON.stringify(names)} style={{ "--pair-start": 0.65 + index * 0.43 } as CSSProperties}>
                          <span className={styles.partnerRank}>{index + 1}위</span>
                          <span className={styles.partnerNames}><strong>{names[0]}</strong><span>×</span><strong>{names[1]}</strong></span>
                          <strong className={styles.partnerScore}>{numberFormat.format(matches)}<small>경기</small></strong>
                        </li>
                      ))}
                    </motion.ol>
                  ) : <p>집계된 조합이 없어요.</p>
                ) : stat.metrics ? (
                  <motion.dl
                    className={styles.combatLedger}
                    data-animated={animationsEnabled}
                    style={animationsEnabled ? {
                      "--combat-elapsed": combatElapsed,
                    } as MotionStyle & { "--combat-elapsed": MotionValue<number> } : undefined}
                  >
                    {stat.metrics.map(({ label, total }, index) => (
                      <div
                        key={label}
                        className={styles.combatMetric}
                        style={{ "--metric-start": 2.15 + index * 1.82 } as CSSProperties}
                      >
                        <dt>{label}</dt>
                        <dd className={styles.combatMetricTotal}>{numberFormat.format(total)}</dd>
                      </div>
                    ))}
                  </motion.dl>
                ) : stat === journey ? (
                  <div className={styles.journeyLayout}>
                    <p className={`${styles.statTotal} ${styles.journeyDistance}`}>
                      <span className="sr-only">{numberFormat.format(distanceKm)}킬로미터</span>
                      <motion.strong aria-hidden="true">
                        {animationsEnabled ? journeyDistanceText : numberFormat.format(distanceKm)}
                      </motion.strong>
                      <span aria-hidden="true">km</span>
                    </p>
                    <motion.div
                      className={styles.journeyMap}
                      aria-hidden="true"
                      style={animationsEnabled ? { opacity: journeyMapOpacity } : undefined}
                    >
                      <svg className={styles.journeyOrbit} viewBox="0 0 100 100">
                        <defs>
                          <mask id="journey-route-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                            <motion.path
                              d={animationsEnabled ? journeyTrace : orbitPath}
                              fill="none"
                              stroke="white"
                              strokeWidth="4"
                              strokeLinecap="round"
                            />
                          </mask>
                        </defs>
                        <path d={orbitPath} className={styles.journeyRoute} mask="url(#journey-route-mask)" />
                        <motion.circle
                          className={styles.journeyMarker}
                          cx={animationsEnabled ? orbitX : orbitPosition(journeyLaps).x}
                          cy={animationsEnabled ? orbitY : orbitPosition(journeyLaps).y}
                          r="1.9"
                        />
                      </svg>
                    </motion.div>
                    <motion.p
                      className={styles.journeyComparison}
                      style={animationsEnabled ? { opacity: journeyComparisonOpacity } : undefined}
                    >
                      적도 기준 지구 약 <strong>{journeyLapText}바퀴</strong>
                    </motion.p>
                    <motion.p
                      className={styles.journeyStamp}
                      style={animationsEnabled ? { opacity: journeyStampOpacity, scale: journeyStampScale } : undefined}
                    >
                      최종 목적지: 로비
                    </motion.p>
                  </div>
                ) : stat.weeks && stat.chartLabel ? (
                  <WeeklyCumulativeChart
                    entries={stat.weeks}
                    label={stat.chartLabel}
                    total={stat.total}
                    unit={stat.unit}
                    showUnit={stat !== battles}
                    playback={playback}
                    sceneIndex={index}
                    seconds={stat.seconds}
                    animated={animationsEnabled}
                  />
                ) : null}
                {stat === battles && (
                  <motion.figure
                    className={styles.battlesQuote}
                    style={animationsEnabled ? { opacity: battlesQuoteOpacity } : undefined}
                  >
                    <blockquote><p>“진짜 찐막”</p></blockquote>
                    <figcaption>-nopanty_b_cup-</figcaption>
                  </motion.figure>
                )}
              </div>
            </section>
          );
        })}

        <section
          className={styles.endingScene}
          aria-labelledby="ending-title"
          inert={ready && scene.index !== endingIndex}
          style={{ "--scene-index": endingIndex } as CSSProperties}
        >
          <div className={styles.endingLayout}>
            <h2 id="ending-title" className={styles.endingTitle} lang="en">
              THANK YOU,<br /><span>BOBO.</span>
            </h2>
            <p className={styles.endingMessage}>2027년에도 잘 부탁해요.</p>
            <div className={styles.roster}>
              <motion.div
                ref={rosterViewport}
                className={styles.rosterViewport}
                role="region"
                aria-label="활성 클랜원 닉네임"
                tabIndex={0}
                data-typing={ready && !reduceMotion}
                style={ready && !reduceMotion ? {
                  "--roster-progress": rosterProgress,
                } as MotionStyle & { "--roster-progress": MotionValue<number> } : undefined}
              >
                <ul className={styles.rosterList}>
                  {roster.map((nickname, index) => (
                    <li key={nickname} style={{
                      "--member-index": index,
                      "--letter-count": rosterLetters[index].length,
                    } as CSSProperties}>
                      <span className="sr-only">{nickname}</span>
                      <span aria-hidden="true">
                        {rosterLetters[index].map((letter, letterIndex) => (
                          <span
                            key={letterIndex}
                            className={styles.rosterLetter}
                            style={{ "--letter-index": letterIndex } as CSSProperties}
                          >
                            {letter}
                          </span>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </div>
            {ready && (
              <button type="button" className={styles.outlineButton} onClick={restartPlayback}>
                <RotateCcw size={16} aria-hidden="true" /> 처음부터 다시 보기
              </button>
            )}
          </div>
        </section>
      </motion.div>
    </main>
  );
}

type WeeklyCumulativeChartProps = {
  entries: { date: string; amount: number; cumulative: number }[];
  label: string;
  total: number;
  unit: string;
  showUnit: boolean;
  playback: MotionValue<number>;
  sceneIndex: number;
  seconds: number;
  animated: boolean;
};

function WeeklyCumulativeChart({ entries, label, total, unit, showUnit, playback, sceneIndex, seconds, animated }: WeeklyCumulativeChartProps) {
  const elapsed = useTransform(playback, [sceneIndex, sceneIndex + 1], [0, seconds]);
  const xPositions = entries.map((_, index) => (index + 0.5) / entries.length * 100);
  const yPositions = entries.map(({ cumulative }) => 95 - cumulative / (total || 1) * 78);
  const points = ["0,95", ...xPositions.map((x, index) => `${x},${yPositions[index]}`)].join(" ");
  const opacity = useTransform(elapsed, [0.6, 0.95], [0, 1]);
  const progress = useTransform(elapsed, [1, 5.15], [0, xPositions.at(-1) ?? 100]);
  const clip = useTransform(progress, (x) => `inset(-5% ${100 - x}% -5% 0%)`);
  const amount = useTransform(progress, [0, ...xPositions, 100], [0, ...entries.map((week) => week.cumulative), total]);
  const animatedTotal = useTransform(amount, (value) => numberFormat.format(value));
  const underline = useTransform(elapsed, [5.15, 5.45], [0, 1]);
  const formattedTotal = numberFormat.format(total);

  return (
    <>
      <p className={`${styles.statTotal} ${styles.cumulativeTotal}`}>
        <span className="sr-only">{formattedTotal}{unit}</span>
        <motion.strong aria-hidden="true">{animated ? animatedTotal : formattedTotal}</motion.strong>
        {showUnit && <span aria-hidden="true">{unit}</span>}
        <motion.span
          className={styles.cumulativeUnderline}
          aria-hidden="true"
          style={animated ? { scaleX: underline } : undefined}
        />
      </p>
      {entries.length > 0 && (
        <motion.figure className={styles.weeklyCumulative} style={animated ? { opacity } : undefined}>
          <figcaption>{label} <span>총 {formattedTotal}{unit}</span></figcaption>
          <motion.div
            className={styles.weeklyPlot}
            data-animated={animated}
            style={animated ? { "--weekly-x": progress } as MotionStyle & { "--weekly-x": MotionValue<number> } : undefined}
          >
            <motion.svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              style={animated ? { clipPath: clip } : undefined}
            >
              <polyline points={points} vectorEffect="non-scaling-stroke" />
            </motion.svg>
            {entries.map(({ date, amount }, index) => (
              <span
                key={date}
                className={styles.weeklyAmount}
                aria-hidden="true"
                data-offset={index % 2 === 1}
                style={{ "--point-x": xPositions[index], top: `${yPositions[index]}%` } as CSSProperties}
              >
                {numberFormat.format(amount)}
              </span>
            ))}
          </motion.div>
          <ol>
            {entries.map(({ date, amount, cumulative }) => {
              const [, month, day] = date.split("-");
              return (
                <li key={date} title={`${month}월 ${day}일까지 누적 ${numberFormat.format(cumulative)}${unit}`}>
                  <time dateTime={date}>{Number(month)}.{Number(day)}</time>
                  <span className="sr-only"> 주간 {numberFormat.format(amount)}{unit}, 누적 {numberFormat.format(cumulative)}{unit}</span>
                </li>
              );
            })}
          </ol>
        </motion.figure>
      )}
    </>
  );
}
