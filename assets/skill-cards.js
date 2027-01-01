(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const tab = $("skillTab"), view = $("skillView"), cards = $("skillCards");
  const search = $("skillSearch"), select = $("skillRanger"), status = $("skillStatus");
  const base = "https://rangerbook.warmycat.com/res/v2/fast/";
  const publicFetch = window.LRPublicFetch;
  let rows = [], revision = 0, loading = false;

  async function data(path) {
    const response = await fetch(base + path + ".json", {cache:"no-cache"});
    if (!response.ok) throw Error("資料讀取失敗 " + response.status);
    const {rangers, locales} = await response.json();
    return {rangers, terms:new Map(locales.map(row => [row.key, row.zh_TW]))};
  }

  async function load() {
    if (loading) return;
    loading = $("skillReload").disabled = select.disabled = true;
    revision++;
    cards.replaceChildren();
    status.textContent = "正在讀取角色清單…";
    try {
      const response = await publicFetch("https://rangerbook.warmycat.com/res/v2/names/ranger-zh_TW.json", {cache:"no-cache"});
      if (!response.ok) throw Error("角色名稱讀取失敗 " + response.status);
      const names = await response.json();
      const entries = Object.entries(names);
      if (!entries.length) throw Error("角色清單為空");
      rows = entries.map(([id,label]) => ({id,label})).reverse();
      filter();
      const {rangers, terms} = await data("ranger-list").catch(() => ({rangers:[]}));
      if (!rangers.length) return;
      const selected = select.value;
      rows = rangers.map(r => {
        const prefix = {HYPER:"超進化", ULTRA:"終極進化"}[r.evolution] || "";
        return {id:r.rangerCode, label:(names[r.rangerCode] || terms.get(r.nameKey) || r.rangerCode) +
          " · " + prefix + r.starGrade + "星"};
      }).reverse();
      if (!selected) filter();
    } catch (error) {
      status.textContent = error.message + "，請重新載入。";
    } finally { loading = $("skillReload").disabled = false; }
  }

  function filter() {
    revision++;
    cards.replaceChildren();
    const query = search.value.trim().toLowerCase();
    const matches = rows.filter(r => (r.label + r.id).toLowerCase().includes(query));
    select.replaceChildren(new Option("請選擇角色", ""), ...matches.map(r =>
      new Option(r.label + " · " + r.id, r.id)));
    select.disabled = !matches.length;
    status.textContent = matches.length ? "共 " + matches.length + " 位角色，選擇後即可預覽。" : "找不到符合的角色。";
  }

  let fontPromise;
  function fontReady() {
    return fontPromise ||= new FontFace("LRHeavy",
      'local("王漢宗特黑體繁"),local("HanWangHeiHeavy"),url("https://cdn.jsdelivr.net/gh/tadlearn/webfonts@main/HanWangHeiHeavy.woff2")')
      .load().then(face => document.fonts.add(face)).catch(() => {
        fontPromise = null;
        throw Error("王漢宗特黑體繁載入失敗");
      });
  }

  async function icon(file) {
    for (const root of ["https://raw.githubusercontent.com/mti0224/rangerbook_res/main/skill_icon/",
                        "https://rangers.lerico.net/res/skill_icon/"]) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = root + encodeURIComponent(file);
      try { await img.decode(); return img; } catch { /* Try alternate host. */ }
    }
    return null;
  }

  function effects(skill, terms, mixed) {
    const description = terms.get(skill.descriptionKey) || "";
    const bullets = ("\n" + description).replace(/\\n/g, "\n").split(/\n\s*[*＊]/);
    if (bullets.length > 1) bullets.shift();
    return bullets.map((value, i) => {
      const range = skill.effects[i]?.rangePoints;
      const line = value.trim().replace(/^[*＊]/, "").replace(/\s*[（(]/g, "(")
        .replace(/）/g, ")").replace(/\s+/g, " ");
      return "*" + (line || "無效果說明") +
        (mixed && bullets.length === skill.effects.length && range != null ? "（" + range + "點）" : "");
    });
  }

  function draw(skill, terms, image, title) {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    const ranges = [...new Set(skill.effects.map(e => e.rangePoints).filter(v => v != null))];
    const lines = [];
    c.font = "20px LRHeavy";
    for (const effect of effects(skill, terms, ranges.length > 1)) {
      let line = "";
      for (const ch of effect) {
        if (c.measureText(line + ch).width > 452) {
          lines.push(line);
          line = "  ";
        }
        line += ch;
      }
      lines.push(line);
    }
    const h = 224 + 30 * lines.length;
    canvas.width = 514 * 2;
    canvas.height = h * 2;
    canvas.style.cssText = "display:block;width:100%;height:auto;margin-bottom:12px";
    canvas.setAttribute("aria-label", title + " " + lines.join(" "));
    c.scale(2, 2);
    function box(x,y,w,height,r,color) {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x,y,w,height,r);
      c.fill();
    }
    box(0,0,514,h,23,"#fff");
    box(4,4,506,h-8,19,"#808080");
    box(24,76,468,77,7,"#4e4e4e");
    box(24,196,468,h-209,7,"#4e4e4e");
    c.shadowColor = "#0008";
    c.shadowOffsetY = 3;
    c.shadowOffsetX = 2;
    c.shadowBlur = 5;
    function write(str,x,y,size,max) {
      c.fillStyle = "#fff";
      c.textBaseline = "middle";
      c.font = size + "px LRHeavy";
      c.fillText(str,x,y,max);
    }
    if (image) c.drawImage(image,24,24,46,46);
    write(title,image ? 79 : 24,47,36,image ? 413 : 468);
    const trigger = {SELF:"自身", SEARCH:"前方敵人", RSEARCH:"後方敵人"}[skill.trigger.type];
    const ratio = skill.trigger.searchRatio;
    write("冷卻時間：" + skill.cooldownSeconds + "秒",34,100,20,224);
    write("發動機率：" + skill.activationRate + "%",267,100,20,217);
    write("技能範圍：" + (ranges.length ? ranges.join("/") + "點" : "—"),34,130,20,224);
    write("觸發基準：" + trigger + (ratio != null ? "×" + ratio : ""),267,130,20,217);
    write("效果：",27,179,28,450);
    lines.forEach((line,i) => write(line,32,219+i*30,20,452));
    return canvas;
  }

  async function show() {
    const id = select.value, token = ++revision;
    cards.replaceChildren();
    if (!id) { status.textContent = "請選擇角色。"; return; }
    status.textContent = "正在產生技能資訊圖…";
    try {
      const {rangers:[r], terms} = await data("ranger/" + encodeURIComponent(id));
      if (token !== revision) return;
      if (r.rangerCode !== id) throw Error("角色資料不符");
      if (!r.skillSet.length) { status.textContent = "此角色沒有技能。"; return; }
      const [images] = await Promise.all([Promise.all(r.skillSet.map(s => icon(s.icon))),fontReady()]);
      if (token !== revision) return;
      r.skillSet.forEach((skill,i) => {
        const title = (terms.get(skill.nameKey) || skill.skillCode) +
          (skill.trigger.type === "SELF" ? "(輔)" : "(攻)");
        const canvas = draw(skill,terms,images[i],title);
        const item = document.createElement("div"), button = document.createElement("button");
        item.style.cssText = "width:514px;max-width:100%;min-width:0";
        button.type = "button";
        button.textContent = "下載技能 " + (i+1) + " PNG";
        button.onclick = () => {
          const link = document.createElement("a");
          link.download = [terms.get(r.nameKey),id,title].join("_") + ".png";
          link.href = canvas.toDataURL("image/png");
          link.click();
        };
        item.append(canvas,button);
        cards.append(item);
      });
      status.textContent = images.includes(null) ? "部分圖示讀取失敗，下載將不含該圖示。可重新選擇角色再試。" :
        "共 " + images.length + " 個技能，可分別下載。";
    } catch (error) {
      if (token === revision) status.textContent = error.message + "，請重新載入。";
    }
  }

  search.oninput = () => { if (rows.length) filter(); };
  select.onchange = show;
  $("skillReload").onclick = load;
  for (const button of document.querySelectorAll(".view-tab")) {
    button.addEventListener("click", () => {
      const active = button === tab;
      view.hidden = !active;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      if (!active) return;
      for (const other of document.querySelectorAll(".view-tab")) {
        if (other === tab) continue;
        $(other.getAttribute("aria-controls")).hidden = true;
        other.classList.remove("is-active");
        other.setAttribute("aria-selected","false");
      }
      history.replaceState(null,"","#skill-info");
      if (!rows.length) load();
    });
  }
  if (location.hash === "#skill-info") tab.click();
})();
