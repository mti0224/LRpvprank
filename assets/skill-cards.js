(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const tab = $("skillTab"), view = $("skillView"), cards = $("skillCards");
  const search = $("skillSearch"), select = $("skillRanger"), status = $("skillStatus");
  let rows = [], revision = 0, loading = false;

  async function load() {
    if (loading) return;
    loading = $("skillReload").disabled = select.disabled = true;
    revision++;
    cards.replaceChildren();
    status.textContent = "正在讀取角色清單…";
    try {
      const response = await fetch("./data/skill-cards.json", {cache:"no-cache"});
      if (!response.ok) throw Error("技能資訊讀取失敗 " + response.status);
      const entries = Object.entries(await response.json());
      if (!entries.length) throw Error("角色清單為空");
      rows = entries.map(([id, row]) => ({id, ...row})).reverse();
      filter();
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

  const clean = value => String(value ?? "—").replace(/(\d+)\.0+(?=秒|點|%|倍|$)/g, "$1");
  function effects(skill, mixed) {
    return skill.lines.map((value, i) => {
      const range = skill.ranges[i];
      const line = value.trim().replace(/^[*＊]/, "").replace(/\s*[（(]/g, "(")
        .replace(/）/g, ")").replace(/\s+/g, " ");
      return "*" + (line || "無效果說明") +
        (mixed && skill.lines.length === skill.ranges.length && range != null ? "（" + clean(range) + "）" : "");
    });
  }

  async function loadStartup(id) {
    const file = encodeURIComponent(id) + ".json";
    for (const root of ["https://raw.githubusercontent.com/mti0224/rangerbook_res/main/animation_meta/",
                        "https://res.warmycat.com/animation_meta/"]) {
      try {
        const response = await fetch(root + file);
        if (!response.ok) continue;
        const meta = await response.json();
        if (meta.startup) return meta.startup;
      } catch { /* Try the other resource host. */ }
    }
    return {};
  }

  function draw(skill, image, title, startup) {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    const ranges = [...new Set(skill.ranges.filter(v => v != null).map(clean))];
    const lines = [];
    c.font = "20px LRHeavy";
    for (const effect of effects(skill, ranges.length > 1).flatMap(line => line.split(/\s*(?=※)/))) {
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
    // Separate the fills so the two 70% opaque grays never stack.
    function panels() {
      c.roundRect(24,76,468,77,7);
      c.roundRect(24,196,468,h-209,7);
    }
    c.beginPath();
    c.roundRect(0,0,514,h,23);
    c.roundRect(4,4,506,h-8,19);
    c.fillStyle = "#fff";
    c.fill("evenodd");
    c.beginPath();
    c.roundRect(4,4,506,h-8,19);
    panels();
    c.fillStyle = "rgba(128,128,128,0.70)";
    c.fill("evenodd");
    c.beginPath();
    panels();
    c.fillStyle = "rgba(78,78,78,0.70)";
    c.fill();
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
    write("冷卻：" + clean(skill.cooldown),34,100,20,224);
    write("發動機率：" + clean(skill.rate),267,100,20,217);
    const rear = clean(skill.target).match(/^後方敵人（倍率:([\d.]+)倍）$/);
    const suffix = rear ? " (後方" + rear[1] + "倍)" : "";
    write("範圍：" + (ranges.join("/") || "—") + suffix,34,130,20,224);
    write("前搖時間：" + startup,267,130,20,217);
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
      const r = rows.find(row => row.id === id);
      if (!r.skills.length) { status.textContent = "此角色沒有技能。"; return; }
      const [images, timing] = await Promise.all([
        Promise.all(r.skills.map(s => icon(s.icon))), loadStartup(id), fontReady()
      ]);
      if (token !== revision) return;
      r.skills.forEach((skill,i) => {
        const title = (skill.title || "技能 " + (i+1)) +
          (skill.target === "自身" ? "(輔)" : "(攻)");
        const seconds = Number(timing["skill_" + (i+1)]?.seconds);
        const startup = seconds > 0 ? seconds.toFixed(2) + "秒" : "—";
        const canvas = draw(skill,images[i],title,startup);
        const item = document.createElement("div"), button = document.createElement("button");
        item.style.cssText = "width:514px;max-width:100%;min-width:0";
        button.type = "button";
        button.textContent = "下載技能 " + (i+1) + " PNG";
        button.onclick = () => {
          const link = document.createElement("a");
          link.download = [r.label,id,title].join("_") + ".png";
          canvas.toBlob(blob => {
            if (!blob) {
              status.textContent = "PNG 產生失敗，請重新選擇角色。";
              return;
            }
            const url = URL.createObjectURL(blob);
            link.href = url;
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
          }, "image/png");
        };
        item.append(canvas,button);
        cards.append(item);
      });
      status.textContent = images.includes(null) ? "部分圖示讀取失敗，下載將不含該圖示。可重新選擇角色再試。" :
        "共 " + images.length + " 個技能，可分別下載。";
      if (!Object.keys(timing).length) status.textContent += " 前搖資料載入失敗，請重新選擇角色。";
    } catch (error) {
      if (token === revision) status.textContent = error.message + "，請重新載入。";
    }
  }

  search.oninput = () => { if (!loading && rows.length) filter(); };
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
