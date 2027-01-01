/* Current Legend PvP usage, read from Rangerbook when the page needs it.
   Nothing is saved in this public repository. pvp-data-access.js (loaded first) brings the access pass. */
(() => {
  "use strict";
  const USAGE_URL = "https://pvp-data.warmycat.com/usage.json";
  const NAMES_URL = "https://raw.githubusercontent.com/mti0224/rangerbook/main/res/Ranger_index.json";
  const UNIT_CODE = /^u\d+[a-z]?(?:-[a-z0-9_]+)?$/i;
  let names = null;

  async function json(url) {
    const response = await fetch(url, {cache: "no-cache"});
    if (!response.ok) throw new Error("HTTP " + response.status + "：" + url);
    return response.json();
  }
  const count = row => Math.max(0, Math.trunc(Number(row?.appearanceCount)) || 0);
  const needsName = row => !row.name || row.name === row.rangerId || UNIT_CODE.test(row.name);
  async function loadNames() {
    const list = await json(NAMES_URL);
    if (!Array.isArray(list)) throw new Error("Ranger_index.json 格式錯誤");
    return new Map(list.filter(row => row?.id && row.name).map(row => [String(row.id), String(row.name)]));
  }
  function taipei(value) {
    const time = new Date(value);
    if (!value || Number.isNaN(time.getTime())) throw new Error("usage.json 缺少資料產生時間");
    return new Date(time.getTime() + 8 * 3600000).toISOString().slice(0, 19).replace("T", " ");
  }

  async function load() {
    const usage = await json(USAGE_URL);
    const metadata = usage.metadata || {};
    const lists = {
      top10: usage.scopes?.["10"]?.rangers, top50: usage.scopes?.["50"]?.rangers,
      top100: usage.scopes?.["100"]?.rangers, all: usage.rangers
    };
    for (const [key, rows] of Object.entries(lists)) {
      if (!Array.isArray(rows) || !rows.length) throw new Error("usage.json 缺少 " + key + " 角色統計");
    }
    if (!names && Object.values(lists).flat().some(needsName)) names = await loadNames();
    const snapshots = {}, sorted = {};
    for (const [key, rows] of Object.entries(lists)) {
      const counter = {};
      for (const row of rows) {
        const name = (needsName(row) && names?.get(String(row.rangerId))) || row.name || row.rangerId || "undefined";
        if (count(row)) counter[name] = (counter[name] || 0) + count(row);
      }
      snapshots[key] = counter;
      sorted[key] = Object.entries(counter).map(([name, total]) => ({name, count: total}))
        .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1));
    }
    const league = String(metadata.league || "LEGEND").toUpperCase();
    const generatedAtTaipei = taipei(metadata.generatedAtUtc);
    return {
      generatedAt: metadata.generatedAtUtc, generatedAtTaipei,
      dateTitle: Number(generatedAtTaipei.slice(5, 7)) + "/" + Number(generatedAtTaipei.slice(8, 10)),
      league, leagueName: league === "LEGEND" ? "傳奇" : league,
      playerLimit: 200, rangeLabel: "前 200 名玩家的 A/B 隊伍",
      loadedPlayers: Number(metadata.sampleCount) || 0,
      loadedTeams: Math.round(usage.rangers.reduce((sum, row) => sum + count(row), 0) / 5),
      failedMids: [],
      source: {
        url: USAGE_URL, rangerIndexUrl: NAMES_URL, generatedAtUtc: metadata.generatedAtUtc,
        rankingCount: Number(metadata.rankingCount) || 200,
        playerDataFailureCount: Number(metadata.playerDataFailureCount) || 0
      },
      snapshots, sorted,
      // Keyed by unit code, so the poster never has to guess an image from a name.
      units: usage.rangers.map(row => ({id: String(row.rangerId), count: count(row)}))
    };
  }
  window.LRUsage = {load};
})();
