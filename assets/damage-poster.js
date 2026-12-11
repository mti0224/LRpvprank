/* Skill damage ranking list; no canvas or portrait resources required. */
(() => {
  "use strict";
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function rankRows(rows, {elements, types, star = "all", includeNft = true}) {
    return rows.filter(row => elements.includes(row.element) &&
      types.includes(row.type) && (star === "all" || row.starKey === star) &&
      (includeNft || !row.name.includes("[T]")))
      .sort((a, b) => b.damage - a.damage || compare(a.name, b.name) || compare(a.id, b.id))
      .slice(0, 10);
  }
  if (typeof module !== "undefined" && module.exports) module.exports = {rankRows};
  if (typeof document === "undefined") return;
  const $ = selector => document.querySelector(selector);
  const ui = {
    tab: $("#damageTab"), view: $("#damageView"), oldTab: $("#usageTab"),
    posterTab: $("#posterTab"), oldView: $("#usageView"), posterView: $("#posterView"),
    star: $("#damageStarSelect"), nft: $("#damageIncludeNft"),
    reload: $("#damageReloadBtn"), status: $("#damageStatus"),
    source: $("#damageSource"), list: $("#damageList")
  };
  if (!ui.tab || !ui.list) return;
  let data = null, loading = false;
  function status(message, error = false) {
    ui.status.textContent = message;
    ui.status.classList.toggle("is-error", error);
  }
  function selected(name) {
    return Array.from(document.querySelectorAll('input[name="' + name + '"]:checked'), el => el.value);
  }
  const format = n => Number(n).toLocaleString("zh-TW");
  function skillLabel(row) {
    const parts = [];
    if (row.directPercent > 0) parts.push(format(row.directPercent / 100) + "倍");
    for (const dot of row.dots || []) parts.push(format(dot.percent / 100) + "倍 × " + dot.seconds + "秒");
    return parts.join(" + ") || "—";
  }
  function render() {
    if (!data) return;
    const elements = selected("damageElement"), types = selected("damageType");
    const rows = rankRows(data.rows, {elements, types, star: ui.star.value, includeNft: ui.nft.checked});
    ui.list.replaceChildren();
    for (const row of rows) {
      const li = document.createElement("li");
      const name = document.createElement("strong");
      name.textContent = row.name;
      const detail = document.createElement("span");
      detail.className = "damage-detail";
      detail.textContent = row.element + "屬性｜" + row.type + "｜" + row.star +
        "｜" + row.skillName + "｜總攻擊力 " + format(row.attack) + "｜" + skillLabel(row);
      const damage = document.createElement("strong");
      damage.className = "damage-value";
      damage.textContent = "技能總輸出 " + format(row.damage);
      li.append(name, detail, damage);
      ui.list.appendChild(li);
    }
    status(!elements.length || !types.length ? "請至少選擇一種屬性及一種類型。" :
      rows.length ? "已顯示符合條件的前 " + rows.length + " 名。" : "沒有符合條件的角色。");
    const stamp = data.generatedAtUtc ? new Date(data.generatedAtUtc).toLocaleString("zh-TW", {timeZone:"Asia/Taipei"}) : "未知";
    ui.source.textContent = "資料來源：Rangerbook Rangers_data.json；排名更新：" + stamp + "（台灣時間）。";
  }
  async function load() {
    if (loading) return;
    loading = true; ui.reload.disabled = true;
    status("正在讀取技能輸出資料…");
    try {
      const response = await fetch("./data/skill-damage.json", {cache:"no-store"});
      if (!response.ok) throw new Error("HTTP " + response.status);
      const next = await response.json();
      if (next.schemaVersion !== 2 || !Array.isArray(next.rows)) throw new Error("排名資料格式不符");
      data = next;
      render();
    } catch (error) {
      status("讀取失敗：" + error.message + (data ? "（仍保留上次資料）" : "，請重新讀取。"), true);
    } finally { loading = false; ui.reload.disabled = false; }
  }
  function openDamage() {
    for (const tab of [ui.oldTab, ui.posterTab, ui.tab]) {
      const active = tab === ui.tab;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    ui.oldView.hidden = true; ui.posterView.hidden = true; ui.view.hidden = false;
    history.replaceState(null, "", "#skill-damage");
    if (data) render(); else void load();
  }
  ui.tab.addEventListener("click", openDamage);
  for (const tab of [ui.oldTab, ui.posterTab]) tab.addEventListener("click", () => {
    ui.view.hidden = true; ui.tab.classList.remove("is-active");
    ui.tab.setAttribute("aria-selected", "false"); ui.tab.tabIndex = -1;
  });
  for (const control of ui.view.querySelectorAll("input, select")) control.addEventListener("change", render);
  ui.reload.addEventListener("click", load);
  if (location.hash === "#skill-damage") openDamage();
})();
