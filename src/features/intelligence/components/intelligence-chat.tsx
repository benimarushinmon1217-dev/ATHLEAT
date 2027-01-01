"use client";

import {
  ArrowUp,
  Bot,
  LoaderCircle,
  MessageCircle,
  Plus,
  Sparkles,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import type {
  IntelligenceReply,
  IntelligenceRequest,
} from "@/domain/intelligence/contracts";
import { intelligenceApiResponseSchema } from "@/domain/intelligence/contracts";

type Message = {
  id: string;
  role: "user" | "assistant";
  createdAt: string;
  content: string | IntelligenceReply;
};

type RetryRequest = {
  mode: IntelligenceRequest["mode"];
  message?: string;
  displayText?: string;
};

const starterQuestions = [
  "How has my fitness progress been lately?",
  "Am I meeting my protein target?",
  "Analyze my recent workout consistency.",
  "What should I focus on this week?",
  "How has my weight changed over the last month?",
  "How can I distribute protein across my meals?",
];

function assistantText(reply: IntelligenceReply) {
  if (reply.mode === "weekly_report") {
    return `${reply.data.title}\n${reply.data.overview}\n${reply.data.trainingReview}\n${reply.data.nutritionReview}\n${reply.data.bodyProgress}`;
  }
  if (reply.mode === "workout_recommendation") {
    return `${reply.data.title}\n${reply.data.objective}\n${reply.data.explanation}`;
  }
  return `${reply.data.title}\n${reply.data.summary}\n${reply.data.observation}\n${reply.data.interpretation}\n${reply.data.recommendation}`;
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

function BulletList({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground">
      {items.map((item, index) => (
        <li key={`${index}:${item}`}>{item}</li>
      ))}
    </ul>
  );
}

function AssistantReply({ reply }: { reply: IntelligenceReply }) {
  if (reply.mode === "weekly_report") {
    const report = reply.data;
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            {report.title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Reporting period: {report.period}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            [
              "Completed workouts",
              reply.verifiedSummary.workoutsCompleted,
            ],
            [
              "Logged nutrition days",
              `${reply.verifiedSummary.loggedNutritionDays}/${reply.verifiedSummary.periodDays}`,
            ],
            [
              "Average calories",
              reply.verifiedSummary.averageCalories === null
                ? "Unavailable"
                : `${Math.round(reply.verifiedSummary.averageCalories)} kcal`,
            ],
            [
              "Average protein",
              reply.verifiedSummary.averageProteinG === null
                ? "Unavailable"
                : `${Math.round(reply.verifiedSummary.averageProteinG)} g`,
            ],
            ["Check-ins", reply.verifiedSummary.checkIns],
            ["Latest recorded weight", reply.verifiedSummary.latestWeight ?? "Unavailable"],
          ].map(([label, value]) => (
            <div
              key={label as string}
              className="rounded-xl border border-border bg-background p-3"
            >
              <p className="text-[11px] text-muted-foreground">{label}</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {value}
              </p>
            </div>
          ))}
        </div>
        <Section title="Weekly overview">
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {report.overview}
          </p>
        </Section>
        <div className="grid gap-4 sm:grid-cols-2">
          <Section title="Training review">
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {report.trainingReview}
            </p>
          </Section>
          <Section title="Nutrition review">
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {report.nutritionReview}
            </p>
          </Section>
        </div>
        <Section title="Body progress">
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {report.bodyProgress}
          </p>
        </Section>
        {[
          ["What is going well", report.whatsGoingWell],
          ["What could improve", report.couldImprove],
          ["Focus next week", report.focusNextWeek],
          ["Weekly action plan", report.actionPlan],
        ].map(([title, items]) => (
          <Section key={title as string} title={title as string}>
            <BulletList items={items as string[]} />
          </Section>
        ))}
        <Limitations items={report.limitations} />
      </div>
    );
  }

  if (reply.mode === "workout_recommendation") {
    const recommendation = reply.data;
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            {recommendation.title}
          </h2>
          <p className="mt-1 text-sm font-medium text-primary">
            Objective: {recommendation.objective}
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {recommendation.explanation}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {recommendation.exercises.map((exercise, index) => (
            <article
              key={`${exercise.name}-${index}`}
              className="rounded-xl border border-border bg-background p-4"
            >
              <h3 className="font-semibold text-foreground">
                {index + 1}. {exercise.name}
              </h3>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Sets</dt>
                <dd className="text-right text-foreground">{exercise.sets}</dd>
                <dt className="text-muted-foreground">Reps / duration</dt>
                <dd className="text-right text-foreground">
                  {exercise.repGuidance}
                </dd>
                <dt className="text-muted-foreground">Effort</dt>
                <dd className="text-right text-foreground">
                  {exercise.intensity}
                </dd>
                <dt className="text-muted-foreground">Rest</dt>
                <dd className="text-right text-foreground">
                  {exercise.restSeconds}s
                </dd>
              </dl>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                {exercise.reason}
              </p>
              {exercise.optionalLoadEstimateLb !== null && (
                <p className="mt-2 text-xs font-medium text-primary">
                  Optional estimate only: {exercise.optionalLoadEstimateLb} lb
                </p>
              )}
            </article>
          ))}
        </div>
        <Limitations items={recommendation.limitations} />
        <p className="text-xs text-muted-foreground">
          This is a suggestion, not a saved workout. Review it and add exercises
          to Training yourself if appropriate. Suggested load values are
          intentionally omitted; recorded loads are not a guarantee of current
          capability.
        </p>
      </div>
    );
  }

  const answer = reply.data;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{answer.title}</h2>
        <p className="mt-1 whitespace-pre-line text-sm leading-6 text-muted-foreground">
          {answer.summary}
        </p>
      </div>
      <Section title="Observation">
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {answer.observation}
        </p>
      </Section>
      <Section title="Interpretation">
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {answer.interpretation}
        </p>
      </Section>
      <Section title="Recommendation">
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {answer.recommendation}
        </p>
      </Section>
      <Limitations items={answer.limitations} />
    </div>
  );
}

function Limitations({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="rounded-xl border border-border bg-muted/50 p-3">
      <p className="text-xs font-semibold text-foreground">
        Data limitations
      </p>
      <BulletList items={items} />
    </div>
  );
}

function MessageContent({ message }: { message: Message }) {
  if (typeof message.content === "string") {
    return (
      <p className="whitespace-pre-wrap text-sm leading-6">
        {message.content}
      </p>
    );
  }
  return <AssistantReply reply={message.content} />;
}

function timestampLabel(isoDate: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(isoDate));
}

export function IntelligenceChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [workoutPreferences, setWorkoutPreferences] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [retryRequest, setRetryRequest] = useState<RetryRequest | null>(null);
  const [dateRange, setDateRange] =
    useState<NonNullable<IntelligenceRequest["dateRange"]>>("30d");
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
  }, []);

  async function ask(
    mode: IntelligenceRequest["mode"],
    message?: string,
    displayText?: string,
    isRetry = false,
  ) {
    if (pending || activeRequest.current) return;
    const userText =
      displayText ??
      (mode === "weekly_report"
        ? "Generate my weekly fitness report"
        : mode === "workout_recommendation"
          ? message || "Recommend a workout"
          : message ?? "");
    const historyMessages = isRetry ? messages.slice(0, -1) : messages;
    const priorHistory = historyMessages
      .slice(-8)
      .map((item) => ({
        role: item.role,
        content:
          typeof item.content === "string"
            ? item.content
            : assistantText(item.content).slice(0, 1600),
      })) satisfies NonNullable<IntelligenceRequest["history"]>;
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: userText,
      createdAt: new Date().toISOString(),
    };
    const controller = new AbortController();
    activeRequest.current = controller;
    if (!isRetry) {
      setMessages((current) => [...current, userMessage]);
      setQuestion("");
      setRetryRequest(null);
    }
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          dateRange,
          message,
          history:
            mode === "chat" || mode === "nutrition_guidance"
              ? priorHistory
              : mode === "workout_recommendation"
                ? priorHistory
                : [],
        } satisfies IntelligenceRequest),
        signal: controller.signal,
      });
      const body: unknown = await response.json();
      const parsed = intelligenceApiResponseSchema.safeParse(body);
      if (!response.ok) {
        throw new Error(
          parsed.success && parsed.data.error
            ? parsed.data.error
            : "ATHLEAT Intelligence could not complete this request.",
        );
      }
      if (!parsed.success || !parsed.data.reply) {
        throw new Error("The AI returned an unreadable response. Try again.");
      }
      const reply = parsed.data.reply;
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: reply,
          createdAt: new Date().toISOString(),
        },
      ]);
      setRetryRequest(null);
      if (mode === "workout_recommendation") setWorkoutPreferences("");
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setRetryRequest({ mode, message, displayText });
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ATHLEAT Intelligence could not complete this request.",
      );
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || pending) return;
    const isNutrition = /protein|calorie|meal|food|macro|eat|nutrition/i.test(
      text,
    );
    void ask(
      isNutrition ? "nutrition_guidance" : "chat",
      text,
      text,
    );
  }

  function startNewConversation() {
    if (pending) return;
    setMessages([]);
    setError("");
    setQuestion("");
    setWorkoutPreferences("");
    setRetryRequest(null);
  }

  return (
    <div className="app-page-enter mx-auto w-full max-w-5xl px-4 pb-12 pt-7 sm:px-7 sm:pt-10 lg:px-10 lg:pt-12">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-medium text-muted-foreground">
            Your progress, understood. Your next move, personalized.
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            ATHLEAT Intelligence
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Your personal fitness companion.
          </p>
        </div>
        <button
          type="button"
          onClick={startNewConversation}
          disabled={pending || messages.length === 0}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus aria-hidden="true" size={17} />
          New conversation
        </button>
      </header>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Personal data window for questions: {dateRange === "30d" ? "last 30 days" : "last 90 days"}.
          Weekly reports always use the previous complete local week.
        </p>
        <label className="flex items-center gap-2 text-sm font-medium text-foreground">
          Analysis window
          <select
            value={dateRange}
            onChange={(event) =>
              setDateRange(
                event.currentTarget.value === "90d" ? "90d" : "30d",
              )
            }
            className="min-h-10 rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          >
            <option value="30d">30 days</option>
            <option value="90d">90 days</option>
          </select>
        </label>
      </div>

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
        <Sparkles
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-primary"
          size={18}
        />
        <p>
          Responses are AI-generated and based on your available ATHLEAT
          records. Missing logs are unknown, not zero. This is general fitness
          guidance, not medical advice. Conversations are temporary and are not
          saved after you leave or refresh this page.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
        <section className="app-panel min-w-0 rounded-2xl border border-border bg-card">
          <div
            aria-live="polite"
            aria-relevant="additions"
            className="min-h-72 space-y-5 p-4 sm:p-6"
          >
            {messages.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center text-center">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Bot aria-hidden="true" size={24} />
                </span>
                <h2 className="mt-4 text-lg font-semibold text-foreground">
                  Ask about your fitness data
                </h2>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  I’ll use your saved progress, training, and nutrition records
                  where they’re available, and explain what the data can’t tell
                  us.
                </p>
              </div>
            ) : (
              messages.map((message) => (
                <article
                  key={message.id}
                  className={`flex gap-3 ${
                    message.role === "user" ? "flex-row-reverse" : ""
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${
                      message.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-primary"
                    }`}
                  >
                    {message.role === "user" ? (
                      <UserRound aria-hidden="true" size={16} />
                    ) : (
                      <Bot aria-hidden="true" size={17} />
                    )}
                  </span>
                  <div
                    className={`min-w-0 max-w-[90%] rounded-2xl border p-4 ${
                      message.role === "user"
                        ? "border-primary/20 bg-primary/10 text-foreground"
                        : "flex-1 border-border bg-background text-foreground"
                    }`}
                  >
                    <MessageContent message={message} />
                    <time
                      dateTime={message.createdAt}
                      className="mt-3 block text-[11px] text-muted-foreground"
                    >
                      {timestampLabel(message.createdAt)}
                    </time>
                  </div>
                </article>
              ))
            )}
            {pending && (
              <div
                role="status"
                className="flex items-center gap-3 text-sm text-muted-foreground"
              >
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin text-primary"
                  size={18}
                />
                Reviewing your records…
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
              >
                <TriangleAlert
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={17}
                />
                <div>
                  <p>{error}</p>
                  <div className="mt-1 flex gap-4">
                    {retryRequest && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          void ask(
                            retryRequest.mode,
                            retryRequest.message,
                            retryRequest.displayText,
                            true,
                          )
                        }
                        className="font-semibold underline underline-offset-2 disabled:opacity-50"
                      >
                        Try again
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setError("")}
                      className="font-semibold underline underline-offset-2"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={submitQuestion}
            className="border-t border-border p-3 sm:p-4"
          >
            <label htmlFor="intelligence-question" className="sr-only">
              Ask ATHLEAT Intelligence
            </label>
            <div className="flex items-end gap-2">
              <textarea
                id="intelligence-question"
                value={question}
                onChange={(event) => setQuestion(event.currentTarget.value)}
                maxLength={1600}
                rows={2}
                placeholder="Ask a question about your training, nutrition, or progress…"
                className="min-h-12 flex-1 resize-y rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/10"
              />
              <button
                type="submit"
                disabled={!question.trim() || pending}
                aria-label="Send question"
                className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="animate-spin"
                    size={19}
                  />
                ) : (
                  <ArrowUp aria-hidden="true" size={20} />
                )}
              </button>
            </div>
            <p className="mt-2 text-right text-[11px] text-muted-foreground">
              {question.length}/1,600
            </p>
          </form>
        </section>

        <aside className="space-y-4">
          <section className="app-panel rounded-2xl border border-border bg-card p-4">
            <h2 className="flex items-center gap-2 font-semibold text-foreground">
              <MessageCircle
                aria-hidden="true"
                className="text-primary"
                size={17}
              />
              Suggested questions
            </h2>
            <div className="mt-3 space-y-2">
              {starterQuestions.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => {
                    const isNutrition =
                      /protein|calorie|meal|food|macro|eat|nutrition/i.test(
                        starter,
                      );
                    void ask(
                      isNutrition ? "nutrition_guidance" : "chat",
                      starter,
                      starter,
                    );
                  }}
                  disabled={pending}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-left text-xs leading-5 text-foreground hover:border-primary/50 hover:bg-muted disabled:opacity-50"
                >
                  {starter}
                </button>
              ))}
            </div>
          </section>

          <section className="app-panel rounded-2xl border border-border bg-card p-4">
            <h2 className="font-semibold text-foreground">
              Weekly performance report
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              A concise review of your previous completed Monday–Sunday week.
            </p>
            <button
              type="button"
              onClick={() => void ask("weekly_report")}
              disabled={pending}
              className="mt-3 min-h-10 w-full rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              Generate weekly report
            </button>
          </section>

          <section className="app-panel rounded-2xl border border-border bg-card p-4">
            <h2 className="font-semibold text-foreground">
              Workout recommendation
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Include what equipment you can use. Recommendations are not
              automatically saved to Training.
            </p>
            <label
              htmlFor="workout-preferences"
              className="mt-3 block text-xs font-medium text-foreground"
            >
              Equipment or preferences (optional)
            </label>
            <textarea
              id="workout-preferences"
              value={workoutPreferences}
              onChange={(event) =>
                setWorkoutPreferences(event.currentTarget.value)
              }
              maxLength={500}
              rows={3}
              placeholder="For example: dumbbells and a bench; 30 minutes"
              className="mt-1 w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
            <button
              type="button"
              onClick={() =>
                void ask(
                  "workout_recommendation",
                  workoutPreferences.trim() || undefined,
                )
              }
              disabled={pending}
              className="mt-3 min-h-10 w-full rounded-xl border border-primary px-3 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
            >
              Suggest a workout
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
