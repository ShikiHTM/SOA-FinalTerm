import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import type { PublicQuestion, QuestionOption, SubmittedAnswerInput } from "../../../api/types";

export const PDF_CHOICE_KEYS: string[] = ["A", "B", "C", "D"];
const FALLBACK_ROW_COUNT: number = 20;

export type PdfAnswerMap = Record<string, string | string[]>;

const DEFAULT_OPTIONS: QuestionOption[] = PDF_CHOICE_KEYS.map(
    (key: string): QuestionOption => ({ key, text: key })
);

export function resolvePdfQuestions(
    serverQuestions: PublicQuestion[] | null | undefined,
    fallbackCount: number | null | undefined
): PublicQuestion[] {
    if (serverQuestions && serverQuestions.length > 0) {
        return serverQuestions.map(
            (q: PublicQuestion, index: number): PublicQuestion => ({
                ...q,
                order: index + 1,
                options:
                    q.question_type === "SINGLE_CHOICE" || q.question_type === "MULTIPLE_CHOICE"
                        ? q.options && q.options.length > 0
                            ? q.options
                            : DEFAULT_OPTIONS
                        : q.options
            })
        );
    }
    const count: number = fallbackCount && fallbackCount > 0 ? fallbackCount : FALLBACK_ROW_COUNT;
    return Array.from(
        { length: count },
        (_: unknown, index: number): PublicQuestion => ({
            id: String(index + 1),
            order: index + 1,
            question_type: "SINGLE_CHOICE",
            prompt: `Question ${index + 1}`,
            points: 1,
            options: DEFAULT_OPTIONS
        })
    );
}

export function buildPdfAnswers(
    questions: PublicQuestion[],
    answers: PdfAnswerMap
): SubmittedAnswerInput[] {
    return questions.map((q: PublicQuestion): SubmittedAnswerInput => {
        const raw: string | string[] | undefined = answers[q.id];
        return {
            question_id: q.id,
            question_type: q.question_type,
            student_response:
                q.question_type === "MULTIPLE_CHOICE"
                    ? Array.isArray(raw)
                        ? raw
                        : []
                    : typeof raw === "string"
                      ? raw
                      : ""
        };
    });
}

export function countPdfAnswered(questions: PublicQuestion[], answers: PdfAnswerMap): number {
    return questions.filter((q: PublicQuestion): boolean => {
        const val: string | string[] | undefined = answers[q.id];
        if (Array.isArray(val)) {
            return val.length > 0;
        }
        return typeof val === "string" && val.trim().length > 0;
    }).length;
}

interface PdfAnswerSheetProps {
    pdfUrl: string | null;
    title: string;
    questions: PublicQuestion[];
    answers: PdfAnswerMap;
    onChange: (answers: PdfAnswerMap) => void;
    footer: ReactNode;
}

export function PdfAnswerSheet({
    pdfUrl,
    title,
    questions,
    answers,
    onChange,
    footer
}: PdfAnswerSheetProps): ReactNode {
    const answered: number = countPdfAnswered(questions, answers);

    return (
        <div className="pdf-attempt-split">
            <section className="panel pdf-viewer-pane">
                <div className="pdf-pane-header">
                    <h2>Exam paper</h2>
                    {pdfUrl && (
                        <a className="link-button" href={pdfUrl} target="_blank" rel="noreferrer">
                            Open in new tab <ExternalLink size={13} />
                        </a>
                    )}
                </div>
                {pdfUrl ? (
                    <iframe className="pdf-viewer-frame" src={pdfUrl} title={title} />
                ) : (
                    <p className="empty">The exam document is not available.</p>
                )}
            </section>

            <section className="panel pdf-answersheet-pane">
                <div className="pdf-pane-header">
                    <h2>Answer sheet</h2>
                    <span className="badge">
                        {answered}/{questions.length}
                    </span>
                </div>
                <ol className="answer-sheet-rows">
                    {questions.map((question: PublicQuestion, index: number): ReactNode => {
                        const rowNum: number = index + 1;
                        const currentVal: string | string[] | undefined = answers[question.id];
                        const isChoice: boolean =
                            question.question_type === "SINGLE_CHOICE" ||
                            question.question_type === "MULTIPLE_CHOICE";
                        const keys: string[] =
                            question.options && question.options.length > 0
                                ? question.options.map((opt): string => opt.key)
                                : PDF_CHOICE_KEYS;

                        return (
                            <li
                                className={
                                    isChoice
                                        ? "answer-sheet-row"
                                        : "answer-sheet-row answer-sheet-row-wide"
                                }
                                key={question.id}
                            >
                                <span className="answer-sheet-num">{rowNum}</span>
                                {question.question_type === "SINGLE_CHOICE" ? (
                                    <div
                                        className="answer-bubble-group"
                                        role="radiogroup"
                                        aria-label={`Question ${rowNum}`}
                                    >
                                        {keys.map((key: string): ReactNode => {
                                            const active: boolean = currentVal === key;
                                            return (
                                                <button
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={active}
                                                    aria-label={`Question ${rowNum} option ${key}`}
                                                    className={
                                                        active
                                                            ? "answer-bubble active"
                                                            : "answer-bubble"
                                                    }
                                                    key={key}
                                                    onClick={(): void =>
                                                        onChange({
                                                            ...answers,
                                                            [question.id]: active ? "" : key
                                                        })
                                                    }
                                                >
                                                    {key}
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : question.question_type === "MULTIPLE_CHOICE" ? (
                                    <div
                                        className="answer-bubble-group"
                                        role="group"
                                        aria-label={`Question ${rowNum}`}
                                    >
                                        {keys.map((key: string): ReactNode => {
                                            const selected: string[] = Array.isArray(currentVal)
                                                ? currentVal
                                                : [];
                                            const active: boolean = selected.includes(key);
                                            return (
                                                <button
                                                    type="button"
                                                    aria-pressed={active}
                                                    aria-label={`Question ${rowNum} option ${key}`}
                                                    className={
                                                        active
                                                            ? "answer-bubble active"
                                                            : "answer-bubble"
                                                    }
                                                    key={key}
                                                    onClick={(): void =>
                                                        onChange({
                                                            ...answers,
                                                            [question.id]: active
                                                                ? selected.filter(
                                                                      (k: string): boolean =>
                                                                          k !== key
                                                                  )
                                                                : [...selected, key]
                                                        })
                                                    }
                                                >
                                                    {key}
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : question.question_type === "FILL_IN_THE_BLANK" ? (
                                    <input
                                        type="text"
                                        className="answer-sheet-input"
                                        aria-label={`Question ${rowNum} answer`}
                                        placeholder="Enter answer"
                                        value={typeof currentVal === "string" ? currentVal : ""}
                                        onChange={(event): void =>
                                            onChange({
                                                ...answers,
                                                [question.id]: event.target.value
                                            })
                                        }
                                    />
                                ) : (
                                    <textarea
                                        rows={2}
                                        className="answer-sheet-textarea"
                                        aria-label={`Question ${rowNum} essay answer`}
                                        placeholder="Write essay response..."
                                        value={typeof currentVal === "string" ? currentVal : ""}
                                        onChange={(event): void =>
                                            onChange({
                                                ...answers,
                                                [question.id]: event.target.value
                                            })
                                        }
                                    />
                                )}
                            </li>
                        );
                    })}
                </ol>
                <div className="pdf-answersheet-footer">{footer}</div>
            </section>
        </div>
    );
}
