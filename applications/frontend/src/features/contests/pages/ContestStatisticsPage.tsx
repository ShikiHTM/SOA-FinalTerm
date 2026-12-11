import {
    ArcElement,
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    DoughnutController,
    Legend,
    LinearScale,
    Tooltip
} from "chart.js";
import { BarChart3, ClipboardCheck, RefreshCw } from "lucide-react";
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type Dispatch,
    type ReactNode,
    type SetStateAction
} from "react";
import { Link, useParams } from "react-router-dom";
import { contestsApi } from "../../../api/client";
import type { ContestStatistics, ContestSummary, ScoreDistributionBucket } from "../../../api/types";
import { extractErrorMessage } from "../../../data/http/httpClient";

Chart.register(
    ArcElement,
    BarController,
    BarElement,
    CategoryScale,
    DoughnutController,
    Legend,
    LinearScale,
    Tooltip
);

function readThemePalette(): {
    text: string;
    muted: string;
    border: string;
    accent: string;
    surface: string;
} {
    if (typeof window === "undefined") {
        return {
            text: "#171717",
            muted: "#666666",
            border: "#e1e1e1",
            accent: "#202020",
            surface: "#ffffff"
        };
    }
    const styles: CSSStyleDeclaration = getComputedStyle(document.documentElement);
    return {
        text: styles.getPropertyValue("--theme-text").trim() || "#171717",
        muted: styles.getPropertyValue("--theme-muted").trim() || "#666666",
        border: styles.getPropertyValue("--theme-border").trim() || "#e1e1e1",
        accent: styles.getPropertyValue("--theme-accent").trim() || "#202020",
        surface: styles.getPropertyValue("--theme-surface").trim() || "#ffffff"
    };
}

export function ContestStatisticsPage(): ReactNode {
    const { contestId }: { contestId?: string } = useParams();

    const [contest, setContest]: [
        ContestSummary | null,
        Dispatch<SetStateAction<ContestSummary | null>>
    ] = useState<ContestSummary | null>(null);
    const [stats, setStats]: [
        ContestStatistics | null,
        Dispatch<SetStateAction<ContestStatistics | null>>
    ] = useState<ContestStatistics | null>(null);
    const [loading, setLoading]: [boolean, Dispatch<SetStateAction<boolean>>] =
        useState<boolean>(true);
    const [error, setError]: [string, Dispatch<SetStateAction<string>>] = useState<string>("");
    const [themeTick, setThemeTick]: [number, Dispatch<SetStateAction<number>>] =
        useState<number>(0);

    const barCanvasRef: { current: HTMLCanvasElement | null } = useRef<HTMLCanvasElement | null>(
        null
    );
    const doughnutCanvasRef: { current: HTMLCanvasElement | null } =
        useRef<HTMLCanvasElement | null>(null);

    const loadData: () => Promise<void> = useCallback(async (): Promise<void> => {
        if (!contestId) {
            return;
        }
        setLoading(true);
        setError("");
        try {
            const [loadedContest, loadedStats] = await Promise.all([
                contestsApi.getById(contestId),
                contestsApi.getStatistics(contestId)
            ]);
            setContest(loadedContest);
            setStats(loadedStats);
        } catch (reason: unknown) {
            setStats(null);
            setError(extractErrorMessage(reason, "Unable to load contest statistics."));
        } finally {
            setLoading(false);
        }
    }, [contestId]);

    useEffect((): void => {
        void loadData();
    }, [loadData]);

    useEffect((): (() => void) | undefined => {
        if (typeof MutationObserver === "undefined") {
            return undefined;
        }
        const observer: MutationObserver = new MutationObserver((): void => {
            setThemeTick((tick: number): number => tick + 1);
        });
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"]
        });
        return (): void => observer.disconnect();
    }, []);

    useEffect((): (() => void) | undefined => {
        const canvas: HTMLCanvasElement | null = barCanvasRef.current;
        if (!canvas || !stats || stats.graded_count === 0) {
            return undefined;
        }
        const palette = readThemePalette();
        const labels: string[] = stats.score_distribution.map(
            (bucket: ScoreDistributionBucket): string => bucket.label
        );
        const counts: number[] = stats.score_distribution.map(
            (bucket: ScoreDistributionBucket): number => bucket.count
        );

        const chart: Chart<"bar", number[], string> = new Chart(canvas, {
            type: "bar",
            data: {
                labels,
                datasets: [
                    {
                        label: "Participants",
                        data: counts,
                        backgroundColor: palette.accent,
                        borderRadius: 8,
                        maxBarThickness: 56
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (context): string => {
                                const count: number = Number(context.parsed.y ?? 0);
                                const share: number = Math.round(
                                    (count / stats.graded_count) * 100
                                );
                                return `${count} participant(s) (${share}%)`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: palette.muted }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0,
                            color: palette.muted
                        },
                        grid: { color: palette.border }
                    }
                }
            }
        });

        return (): void => chart.destroy();
    }, [stats, themeTick]);

    useEffect((): (() => void) | undefined => {
        const canvas: HTMLCanvasElement | null = doughnutCanvasRef.current;
        if (!canvas || !stats || stats.participant_count === 0) {
            return undefined;
        }
        const palette = readThemePalette();

        const chart: Chart<"doughnut", number[], string> = new Chart(canvas, {
            type: "doughnut",
            data: {
                labels: ["Graded", "Pending", "Failed"],
                datasets: [
                    {
                        data: [stats.graded_count, stats.pending_count, stats.failed_count],
                        backgroundColor: ["#16a34a", "#d97706", "#dc2626"],
                        borderColor: palette.surface,
                        borderWidth: 2
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "62%",
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: {
                            color: palette.text,
                            padding: 16
                        }
                    }
                }
            }
        });

        return (): void => chart.destroy();
    }, [stats, themeTick]);

    if (loading && !stats && !error) {
        return <p className="muted">Loading contest statistics...</p>;
    }

    return (
        <div className="contest-stats-page page-enter">
            <div className="assessment-breadcrumb">
                <Link to={contest ? `/groups/${contest.group_id}` : "/contests"}>
                    {contest?.group?.name ?? "Group"}
                </Link>
                <span>/</span>
                <Link to={contestId ? `/contests/${contestId}` : "/contests"}>
                    {contest?.title ?? "Contest"}
                </Link>
                <span>/</span>
                <span>Statistics</span>
            </div>

            <header className="assessment-hero">
                <span className="assessment-hero-icon">
                    <BarChart3 size={25} strokeWidth={1.7} />
                </span>
                <div className="assessment-hero-content">
                    <div className="assessment-hero-label">
                        <span>CONTEST STATISTICS</span>
                        {stats && (
                            <span className="assessment-visibility">
                                {stats.submission_policy} POLICY
                            </span>
                        )}
                    </div>
                    <h1>{contest?.title ?? "Contest statistics"}</h1>
                    <p>
                        Participation summary, grading progress, and final score distribution across
                        effective attempts.
                    </p>
                </div>
                <div className="assessment-hero-actions">
                    {contest && (
                        <Link
                            className="button button-small"
                            to={`/groups/${contest.group_id}/grading`}
                        >
                            <ClipboardCheck size={14} /> Grade submissions
                        </Link>
                    )}
                    <button
                        type="button"
                        className="button button-small"
                        disabled={loading}
                        onClick={(): void => {
                            void loadData();
                        }}
                    >
                        <RefreshCw size={14} /> {loading ? "Refreshing..." : "Refresh"}
                    </button>
                </div>
            </header>

            {error ? (
                <section className="assessment-section">
                    <p className="error" role="alert">
                        {error}
                    </p>
                    {contestId && (
                        <Link className="button button-small" to={`/contests/${contestId}`}>
                            Back to contest
                        </Link>
                    )}
                </section>
            ) : stats ? (
                <>
                    <div className="contest-stats-kpis">
                        <div className="contest-stat-card">
                            <small>PARTICIPANTS</small>
                            <strong>{stats.participant_count}</strong>
                            <span>{stats.total_submissions} total attempts</span>
                        </div>
                        <div className="contest-stat-card">
                            <small>GRADED / PENDING / FAILED</small>
                            <strong>
                                {stats.graded_count} / {stats.pending_count} / {stats.failed_count}
                            </strong>
                            <span>Effective final attempts</span>
                        </div>
                        <div className="contest-stat-card">
                            <small>AVERAGE SCORE</small>
                            <strong>
                                {stats.average_score !== null
                                    ? `${stats.average_score} / ${stats.max_possible_score}`
                                    : "—"}
                            </strong>
                            <span>{stats.graded_count} graded results</span>
                        </div>
                        <div className="contest-stat-card">
                            <small>MEDIAN · MIN · MAX</small>
                            <strong>
                                {stats.median_score !== null
                                    ? `${stats.median_score} · ${stats.lowest_score} · ${stats.highest_score}`
                                    : "—"}
                            </strong>
                            <span>Out of {stats.max_possible_score} pts</span>
                        </div>
                    </div>

                    <div className="contest-charts-grid">
                        <section className="assessment-section">
                            <div className="assessment-section-heading">
                                <div>
                                    <p className="assessment-section-kicker">SCORE DISTRIBUTION</p>
                                    <h2>Final score brackets</h2>
                                    <p>
                                        Grouped by percentage of maximum score across graded final
                                        attempts.
                                    </p>
                                </div>
                                <span className="assessment-count">
                                    {stats.graded_count} graded
                                </span>
                            </div>
                            {stats.graded_count > 0 ? (
                                <div className="contest-chart-canvas-wrap">
                                    <canvas
                                        ref={barCanvasRef}
                                        aria-label="Contest final score distribution chart"
                                    />
                                </div>
                            ) : (
                                <div className="assessment-placeholder">
                                    <BarChart3 size={21} />
                                    <div>
                                        <strong>No graded scores yet</strong>
                                        <p>
                                            The distribution chart populates once final grades are
                                            available.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </section>

                        <section className="assessment-section">
                            <div className="assessment-section-heading">
                                <div>
                                    <p className="assessment-section-kicker">GRADING PIPELINE</p>
                                    <h2>Submission status</h2>
                                    <p>Breakdown of final attempt grading states.</p>
                                </div>
                                <span className="assessment-count">
                                    {stats.participant_count} total
                                </span>
                            </div>
                            {stats.participant_count > 0 ? (
                                <div className="contest-chart-doughnut-wrap">
                                    <canvas
                                        ref={doughnutCanvasRef}
                                        aria-label="Grading status breakdown chart"
                                    />
                                </div>
                            ) : (
                                <div className="assessment-placeholder">
                                    <ClipboardCheck size={21} />
                                    <div>
                                        <strong>No submissions yet</strong>
                                        <p>Status breakdown will appear after participants submit.</p>
                                    </div>
                                </div>
                            )}
                        </section>
                    </div>
                </>
            ) : null}
        </div>
    );
}
