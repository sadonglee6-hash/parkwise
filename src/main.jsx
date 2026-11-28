import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Ticket,
  ChartNoAxesCombined,
  Layers2,
  ScanLine,
  Bookmark,
  Trash2,
  FileDown,
  Info,
} from "lucide-react";
import Home from "./Home.jsx";
import Wizard from "./Wizard.jsx";
import Annual from "./Annual.jsx";
import Compare from "./Compare.jsx";
import Scan from "./Scan.jsx";
import { Brand, useLocal, Modal, SourceLink, go } from "./ui.jsx";
import { defaultPlan, money, activeQuotes } from "./data.js";
import { sources } from "./catalog.js";
import { downloadCard } from "./share.js";
import "./style.css";
const nav = [
  ["home", "首页", House],
  ["smart", "智能购票", Ticket],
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
    [saved, setSaved] = useLocal("saved", []),
    [examples, setExamples] = useLocal("ocr-examples", []);
  useEffect(() => {
    const f = () => {
      setPage(readRoute());
      setModal("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  useEffect(() => {
    document.title =
      (nav.find((n) => n[0] === page)?.[1] || "首页") +
      " · ParkWise 北京环球购票决策助手";
  }, [page]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  const addQuote = (q) => {
    const isExample = q.demo === true || q.origin === "example";
    const save = isExample ? setExamples : setOwned;
    save((prev) => [
      ...prev.filter((old) => old.id !== q.id),
      { ...q, demo: isExample },
    ]);
    setDemo(isExample);
  };
  const quotes = React.useMemo(
    () => activeQuotes(owned, demo, examples),
    [owned, demo, examples],
  );
  const shared = {
    plan,
    setPlan,
    quotes,
    owned,
    setOwned,
    examples,
    setExamples,
    demo,
    setDemo,
    addQuote,
    step,
    setStep,
    notify: setToast,
  };
  return (
    <>
      <header className="header">
        <div className="topbar">
          <Brand />
          <span className="brand-sub">
            北京环球
            <wbr />
            购票决策助手
          </span>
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
          <button className="saved-btn" onClick={() => setModal("saved")}>
            <Bookmark size={16} />
            <span>我的方案</span>
            {saved.length > 0 && <b>{saved.length}</b>}
          </button>
        </div>
      </header>
      {page === "home" ? (
        <Home
          begin={() => {
            setStep(0);
            setDemo(true);
          }}
          compare={() => setDemo(false)}
          savedCount={saved.length}
          openSaved={() => setModal("saved")}
        />
      ) : page === "smart" ? (
        <Wizard
          {...shared}
          onSave={(snap) => {
            setSaved((prev) => [snap, ...prev]);
            setToast("已保存到「我的方案」");
          }}
        />
      ) : page === "annual" ? (
        <Annual plan={plan} setPlan={setPlan} />
      ) : page === "compare" ? (
        <Compare {...shared} />
      ) : (
        <Scan {...shared} />
      )}
      <footer className="footer container">
        <div>
          <Brand />
          <span>北京环球购票决策助手</span>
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
      {modal === "about" && (
        <Modal title="数据与说明" onClose={() => setModal("")}>
          <p>
            ParkWise 2.0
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
            行程、报价草稿及已保存的方案保存在当前浏览器。截图和识别原文仅在本次识别期间使用，识别在设备上完成。
          </p>
        </Modal>
      )}
      {modal === "saved" && (
        <Modal title="我的方案" wide onClose={() => setModal("")}>
          {saved.length === 0 ? (
            <div className="empty">
              <Bookmark size={34} />
              <h3>还没有保存的购票方案</h3>
              <p>完成智能计算后，可以保存方案或导出分享卡片。</p>
              <button
                className="btn primary"
                onClick={() => {
                  setModal("");
                  go("smart");
                }}
              >
                开始智能计算
              </button>
            </div>
          ) : (
            saved.map((s) => (
              <article className="saved-item" key={s.id}>
                <div>
                  <small>
                    {s.date} · {s.count} 人 · {s.days} 天
                    {s.demo
                      ? " · 演示试算 · 非实时售价"
                      : " · 已确认的个人报价"}
                  </small>
                  <h3>
                    {s.title} <em>{money(s.total)}</em>
                  </h3>
                  <p>{s.lines.map((l) => l.name + " × " + l.qty).join("、")}</p>
                </div>
                <div className="row">
                  <button
                    className="btn secondary small"
                    onClick={() => downloadCard(s)}
                  >
                    <FileDown size={15} />
                    分享卡片
                  </button>
                  <button
                    className="iconbtn"
                    aria-label={"删除" + s.title}
                    onClick={() =>
                      setSaved((old) => old.filter((x) => x.id !== s.id))
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))
          )}
        </Modal>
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
