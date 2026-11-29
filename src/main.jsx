import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Map as MapIcon,
  House,
  Ticket,
  ChartNoAxesCombined,
  Layers2,
  ScanLine,
  Bookmark,
  Info,
} from "lucide-react";
import Home from "./Home.jsx";
const ParkMap = React.lazy(() => import("./ParkMap.jsx"));
import Wizard from "./Wizard.jsx";
import Annual from "./Annual.jsx";
import Compare from "./Compare.jsx";
import Scan from "./Scan.jsx";
import { Brand, useLocal, Modal, SourceLink, go } from "./ui.jsx";
import { sampleTrip } from "./sampleTrip.js";
import {
  defaultPlan,
  money,
  activeQuotes,
  countGuests,
  tripReviewKey,
  manualConditions,
  assessQuote,
  tripConfirmed,
  needsApproval,
} from "./data.js";
import { sources } from "./catalog.js";
import SavedPlans from "./SavedPlans.jsx";
import { useSavedRecords } from "./useSavedRecords.js";
import "./style.css";
import "./atlas.css";
import "./decision.css";
const nav = [
  ["home", "首页", House],
  ["smart", "智能购票", Ticket],
  ["map", "游园地图", MapIcon],
  ["annual", "年卡回本", ChartNoAxesCombined],
  ["compare", "套餐比价", Layers2],
  ["scan", "截图识票", ScanLine],
];
function readRoute() {
  const p = location.hash.slice(1).split("/")[0];
  return nav.some((n) => n[0] === p) ? p : "home";
}
function App() {
  const [page, setPage] = useState(readRoute),
    [modal, setModal] = useState(""),
    [toast, setToast] = useState(""),
    [step, setStep] = useLocal("step", 0);
  const [plan, setPlan] = useLocal("plan", defaultPlan),
    [owned, setOwned] = useLocal("quotes", []),
    [demo, setDemo] = useLocal("demo", true),
    [saved, setSaved] = useSavedRecords(setToast),
    [selectedRecord, setSelectedRecord] = useState(""),
    [examples, setExamples] = useLocal("ocr-examples", []),
    [session, setSession] = useLocal("ocr-session", null, "sessionStorage"),
    [review, setReview] = useState(null);
  const previousPage = React.useRef(readRoute());
  const canResume =
    step > 0 ||
    !!plan.confirmedTrip ||
    !!Object.keys(plan.priorities || {}).length ||
    Object.values(plan.mapWishes || {}).some((v) => v > 0) ||
    !!plan.tripId;
  const training =
    Boolean(session) && ["smart", "compare", "scan", "map"].includes(page);
  useEffect(() => {
    if (session && !training) setSession(null);
  }, [page, training]);
  function startTraining(reset = false) {
    setSession((old) =>
      old && !reset
        ? old
        : {
            plan: sampleTrip(),
            quotes: [],
            step: 4,
            returnPage:
              old?.returnPage ||
              (previousPage.current === "compare"
                ? "compare"
                : canResume
                  ? "smart"
                  : "scan"),
          },
    );
  }
  function exitTraining() {
    const destination = session?.returnPage || "scan";
    setSession(null);
    go(destination);
  }
  function beginPlan(e) {
    if (canResume) {
      e.preventDefault();
      setModal("planning");
      return;
    }
    setStep(0);
    setDemo(true);
  }
  function newPlan() {
    setPlan({ ...defaultPlan(), tripId: crypto.randomUUID() });
    setStep(0);
    setDemo(true);
    setSession(null);
    setModal("");
    go("smart");
  }
  useEffect(() => {
    const f = () => {
      const dest = readRoute();
      setPage((old) => {
        if (old !== dest) previousPage.current = old;
        return dest;
      });
      if (!["smart", "compare", "scan", "map"].includes(dest)) setSession(null);
      setModal("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  useEffect(() => {
    document.title =
      (nav.find((n) => n[0] === page)?.[1] || "首页") +
      " · ParkWise · 智能决策助手";
  }, [page]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  function setSampleField(key, value) {
    setSession((old) =>
      old
        ? {
            ...old,
            [key]: typeof value === "function" ? value(old[key]) : value,
          }
        : old,
    );
  }
  function confirmSamples(items, toResult = false) {
    setSession((old) => {
      const current = old || {
        plan: sampleTrip(),
        quotes: [],
        step: 4,
        returnPage: canResume ? "smart" : "scan",
      };
      const ids = new Set(items.map((q) => q.id));
      return {
        ...current,
        quotes: [
          ...current.quotes.filter((q) => !ids.has(q.id)),
          ...items.map((q) => ({ ...q, demo: true, origin: "example" })),
        ],
        step: toResult ? 4 : current.step,
      };
    });
    if (toResult) go("smart");
  }
  const addQuote = (q) => {
    if (q.demo || q.origin === "example") {
      if (training || page === "scan") {
        confirmSamples([q]);
        return;
      }
      setExamples((old) => [...old.filter((x) => x.id !== q.id), q]);
      return;
    }
    setSession(null);
    setOwned((prev) => [
      ...prev.filter((old) => old.id !== q.id),
      { ...q, demo: false },
    ]);
    setDemo(false);
  };
  const activePlan = training ? session.plan : plan,
    activeDemo = training || demo;
  const quotes = React.useMemo(
    () => (training ? session.quotes : activeQuotes(owned, demo, examples)),
    [training, session, owned, demo, examples],
  );
  const shared = {
    plan: activePlan,
    setPlan: training ? (v) => setSampleField("plan", v) : setPlan,
    quotes,
    owned,
    setOwned,
    setExamples: training ? (v) => setSampleField("quotes", v) : setExamples,
    demo: activeDemo,
    setDemo: (value) => {
      if (training && !value) setSession(null);
      if (!training || !value) setDemo(value);
    },
    training,
    startTraining,
    confirmSamples,
    exitTraining,
    addQuote,
    step: training ? session.step : step,
    setStep: training ? (v) => setSampleField("step", v) : setStep,
    onReview: (id) => {
      setReview(id);
      setModal("review");
    },
    notify: setToast,
  };
  function openSaved() {
    setSelectedRecord("");
    setModal("saved");
  }
  function openMapRecord(s) {
    setModal("");
    go("map/record/" + encodeURIComponent(s.id));
  }
  function activateMapPlan(s) {
    const copy = structuredClone(s.plan);
    if (s.demo) {
      setSession({
        plan: copy,
        quotes: structuredClone(s.sampleQuotes || activeQuotes([], true)),
        step: 2,
        returnPage: "map",
      });
    } else {
      setSession(null);
      setPlan(copy);
      setDemo(false);
      setStep(2);
    }
    setToast(s.demo ? "已切换到独立演示行程" : "已切换到这份清单的行程");
  }
  function replan(snapshot) {
    const copy = snapshot.plan ? structuredClone(snapshot.plan) : defaultPlan();
    copy.tripId = crypto.randomUUID();
    if (snapshot.source === "example") {
      setSession({
        plan: copy,
        quotes: structuredClone(snapshot.sampleQuotes || []),
        step: 4,
        returnPage: "smart",
      });
    } else {
      setSession(null);
      setPlan(copy);
      setStep(snapshot.plan ? 4 : 1);
      setDemo(snapshot.demo !== false);
    }
    setModal("");
    go("smart");
    window.scrollTo(0, 0);
  }
  const offer = owned.find((q) => q.id === review);
  return (
    <>
      <header className="header">
        <div className="topbar">
          <Brand />
          <span className="brand-sub">智能决策助手</span>
          <nav aria-label="主导航">
            {nav.map(([to, label, Icon]) => (
              <a
                key={to}
                href={"#" + to}
                aria-current={page === to ? "page" : undefined}
                className={page === to ? "active" : ""}
              >
                {label}
              </a>
            ))}
          </nav>
          <button className="saved-btn" onClick={openSaved}>
            <Bookmark size={16} />
            <span>我的方案</span>
            {saved.length > 0 && <b>{saved.length}</b>}
          </button>
        </div>
      </header>
      {training && (
        <aside className="sandbox-note container">
          <div>
            <strong>示例体验 · 独立演示行程</strong>
            <span>
              {activePlan.date} · {countGuests(activePlan)} 人 · 人均预算{" "}
              {money(activePlan.budget)}
            </span>
          </div>
          <button className="btn secondary small" onClick={exitTraining}>
            退出示例，返回我的规划
          </button>
        </aside>
      )}
      {page === "home" ? (
        <Home
          begin={beginPlan}
          compare={() => setDemo(false)}
          savedCount={saved.length}
          openSaved={openSaved}
        />
      ) : page === "smart" ? (
        <Wizard
          key={training ? "example" : plan.tripId || "personal"}
          {...shared}
          onSave={async (snap, adopt) => {
            if (await setSaved((prev) => [snap, ...prev])) {
              if (adopt) {
                setSelectedRecord(snap.id);
                setModal("saved");
              } else setToast("已保存到「我的方案」");
            }
          }}
        />
      ) : page === "map" ? (
        <React.Suspense
          fallback={
            <main className="container subpage" role="status">
              正在打开游园地图…
            </main>
          }
        >
          <ParkMap
            plan={activePlan}
            setPlan={shared.setPlan}
            saved={saved}
            training={training}
            onActivate={activateMapPlan}
            onOpenRecord={(id) => {
              setSelectedRecord(id);
              setModal("saved");
            }}
          />
        </React.Suspense>
      ) : page === "annual" ? (
        <Annual plan={plan} setPlan={setPlan} />
      ) : page === "compare" ? (
        <Compare key={training ? "example" : "personal"} {...shared} />
      ) : (
        <Scan {...shared} />
      )}
      <footer className="footer container">
        <div>
          <Brand />
          <span>智能决策助手 · 北京环球影城版</span>
        </div>
        <div>
          <span className="independent">非官方独立工具</span>
          <button onClick={() => setModal("about")}>
            数据与说明 <Info size={13} />
          </button>
        </div>
      </footer>
      <div className="mobile-nav">
        {nav.map(([to, label, Icon]) => (
          <a href={"#" + to} key={to} className={page === to ? "active" : ""}>
            <Icon size={19} />
            {label}
          </a>
        ))}
      </div>
      {modal === "planning" && (
        <Modal title="继续上一次规划？" onClose={() => setModal("")}>
          <p>
            {plan.date} · {countGuests(plan)} 人 ·{" "}
            {plan.wishSkipped
              ? 0
              : Object.values(plan.priorities || {}).filter((n) => n > 0)
                  .length}{" "}
            项心愿。新规划从空白心愿开始，已录入的报价和保存的方案可以继续使用。
          </p>
          <div className="form-actions">
            <button className="btn secondary" onClick={newPlan}>
              开始新的规划
            </button>
            <button
              className="btn primary"
              onClick={() => {
                setModal("");
                go("smart");
              }}
            >
              继续上一次规划
            </button>
          </div>
        </Modal>
      )}
      {modal === "review" && offer && (
        <Modal title="核对本次行程的适用条件" onClose={() => setModal("")}>
          <h3>{offer.name}</h3>
          <p>
            商品信息已确认 · 每份 {money(offer.price)}。本次行程为 {plan.date}{" "}
            起 {plan.days} 天，共 {countGuests(plan)} 人。
          </p>
          <ul>
            {manualConditions(offer).map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
          <p>请逐一核对本次同行人的资格、预约名额和商品限制。</p>
          <div className="form-actions">
            <button className="btn secondary" onClick={() => setModal("")}>
              暂不确认
            </button>
            <button
              className="btn primary"
              onClick={() => {
                if (
                  tripConfirmed(plan) &&
                  assessQuote(offer, plan) === needsApproval
                ) {
                  setOwned((old) =>
                    old.map((q) =>
                      q.id === offer.id
                        ? { ...q, tripApproval: tripReviewKey(plan) }
                        : q,
                    ),
                  );
                  setToast("本次适用条件已确认");
                }
                setModal("");
              }}
            >
              确认本次行程满足条件
            </button>
          </div>
        </Modal>
      )}
      {modal === "about" && (
        <Modal title="数据与说明" onClose={() => setModal("")}>
          <p>
            ParkWise · 智能决策助手 2.3.1
            是独立的非官方购票决策工具。项目资料参考北京环球度假区公开说明。演示报价用于试算，实际支付金额、可用日期和权益由购买页确认。
          </p>
          <h3>官方资料</h3>
          <div className="source-list">
            {sources.map((s) => (
              <SourceLink key={s.url} href={s.url}>
                {s.name}
              </SourceLink>
            ))}
          </div>
          <h3>你的数据</h3>
          <p>
            个人行程、报价和已保存的方案保存在当前浏览器。示例行程使用单独的标签页会话，退出后返回个人规划。截图和识别原文仅在本次识别期间使用，识别在设备上完成。
          </p>
        </Modal>
      )}
      {modal === "saved" && (
        <SavedPlans
          saved={saved}
          setSaved={setSaved}
          selected={selectedRecord}
          setSelected={setSelectedRecord}
          onReplan={replan}
          onMap={openMapRecord}
          onClose={() => setModal("")}
          onStart={() => {
            setModal("");
            go("smart");
          }}
          notify={setToast}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
