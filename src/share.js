import { money } from "./data.js";
import { rides } from "./catalog.js";
export async function downloadCard(snapshot) {
  const s = snapshot,
    canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d"),
    width = 920;
  const rows = [];
  function paragraph(text, size = 25, bold = false, color = "#19353a") {
    ctx.font = (bold ? "600 " : "") + size + "px system-ui";
    let line = "";
    for (const ch of text) {
      if (ctx.measureText(line + ch).width > width - 112 && line) {
        rows.push({ line, size, bold, color });
        line = "";
      }
      line += ch;
    }
    rows.push({ line, size, bold, color });
  }
  paragraph(s.title, 44, true);
  paragraph(s.date + " 入园   /   " + s.count + " 人   /   " + s.days + " 天");
  paragraph(
    "总计 " + money(s.total) + "    人均 " + money(s.total / s.count),
    33,
    true,
  );
  paragraph(
    s.demo === undefined
      ? "历史来源未记录"
      : s.demo
        ? "演示试算 · 非实时售价"
        : "根据用户确认的实际报价计算 · 限当前有效报价",
    24,
    false,
    "#806038",
  );
  paragraph("购买清单", 29, true);
  for (const l of s.lines || []) {
    paragraph(
      l.name + "  × " + l.qty + "    " + money(l.price * l.qty),
      25,
      true,
    );
    paragraph(
      (l.visitDates?.join("、") || l.date) +
        " · " +
        (l.channel || "渠道待补充") +
        " · " +
        (l.guests || []).join("、"),
      22,
    );
    for (const a of l.selections || [])
      paragraph(
        a.guest +
          "：" +
          a.ids
            .map((id) => rides.find((r) => r.id === id)?.name || id)
            .join("、"),
        21,
      );
  }
  if (Object.keys(s.coverage || {}).length) {
    paragraph("心愿项目的优速通覆盖", 29, true);
    for (const [id, n] of Object.entries(s.coverage))
      paragraph(
        (rides.find((r) => r.id === id)?.name || id) +
          "    " +
          n +
          "/" +
          s.count +
          " 人",
        22,
      );
  }
  paragraph("购买前核实适用日期、身高限制、预约及退改条件。", 21);
  paragraph("优速通权益不代表实际游玩数量或等候时间。", 21);
  const height = 205 + rows.reduce((a, r) => a + r.size + 19, 0);
  canvas.width = width;
  canvas.height = height;
  ctx.fillStyle = "#f7f4e9";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#112e37";
  ctx.fillRect(0, 0, width, 110);
  ctx.font = "bold 46px Georgia";
  ctx.fillStyle = "#f5dca5";
  ctx.fillText("ParkWise", 52, 71);
  ctx.font = "23px system-ui";
  ctx.textAlign = "right";
  ctx.fillText("智能决策助手 · 北京环球影城版", width - 52, 65);
  ctx.textAlign = "left";
  let y = 146;
  for (const r of rows) {
    y += r.size;
    ctx.font = (r.bold ? "600 " : "") + r.size + "px system-ui";
    ctx.fillStyle = r.color;
    ctx.fillText(r.line, 54, y);
    y += 19;
  }
  ctx.font = "21px system-ui";
  ctx.fillStyle = "#687673";
  ctx.fillText("ParkWise · 独立非官方工具", 54, height - 28);
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw Error("无法导出");
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.download = "ParkWise-" + s.date + "-" + s.title + ".png";
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
