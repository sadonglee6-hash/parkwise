import { useEffect, useRef, useState } from "react";
import { cents, groupBudget } from "./decision.js";

// A keyed Result owns one model. Keep it alive while changing the budget.
// Only a result for the currently requested number of cents can be adopted.
export function useDecision(plan, quotes, asOf) {
  const cap = cents(groupBudget(plan));
  const desired = useRef(cap),
    workerRef = useRef(null),
    ready = useRef(false);
  const batchLimit = useRef(14),
    frontierTimer = useRef(),
    solved = useRef(new Map());
  const [answer, setAnswer] = useState(null),
    [frontier, setFrontier] = useState({ points: [], complete: false }),
    [error, setError] = useState(""),
    [pointError, setPointError] = useState(""),
    [active, setActive] = useState(false),
    [attempt, setAttempt] = useState(0);
  desired.current = cap;
  useEffect(() => {
    const worker = new Worker(new URL("./solver.worker.js", import.meta.url), {
      type: "module",
    });
    workerRef.current = worker;
    ready.current = false;
    solved.current.clear();
    batchLimit.current = 14;
    setAnswer(null);
    setFrontier({ points: [], complete: false });
    setError("");
    setPointError("");
    setActive(false);
    let started = false;
    worker.onmessage = ({ data }) => {
      if (data.type === "error") {
        setError(data.message);
        return;
      }
      if (data.type === "frontier-error") {
        setPointError(data.message);
        setActive(false);
        return;
      }
      if (data.type === "ready") {
        ready.current = true;
        worker.postMessage({ type: "budget", cap: desired.current });
      }
      if (data.type === "budget") {
        solved.current.set(data.cap, data);
        if (data.cap === desired.current) setAnswer(data);
        if (!started && data.results[0]) {
          started = true;
          setActive(true);
          worker.postMessage({ type: "next" });
        }
      }
      if (data.type === "points") {
        setFrontier({ points: data.points, complete: data.complete });
        if (!data.complete && data.points.length < batchLimit.current)
          frontierTimer.current = setTimeout(
            () => worker.postMessage({ type: "next", advance: true }),
            30,
          );
        else setActive(false);
      }
    };
    worker.onerror = () => setError("计算模块加载失败，请重试。");
    worker.postMessage({ type: "init", plan, quotes, asOf });
    return () => {
      clearTimeout(frontierTimer.current);
      ready.current = false;
      worker.terminate();
    };
  }, [attempt]); // Parent remounts for any non-budget input, including the Beijing sale day.
  useEffect(() => {
    if (!ready.current) return;
    const cached = solved.current.get(cap);
    if (cached) {
      setAnswer(cached);
      return;
    }
    const timer = setTimeout(
      () => workerRef.current.postMessage({ type: "budget", cap }),
      150,
    );
    return () => clearTimeout(timer);
  }, [cap]);
  const more = () => {
    if (active) return;
    batchLimit.current += 14;
    setPointError("");
    setActive(true);
    workerRef.current.postMessage({ type: "next", advance: true });
  };
  return {
    results: answer?.results,
    pending: answer?.cap !== cap,
    frontier,
    active,
    more,
    error,
    pointError,
    retry: () => setAttempt((n) => n + 1),
  };
}
