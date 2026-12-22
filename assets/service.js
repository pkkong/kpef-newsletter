(() => {
  const archive = Array.isArray(window.KPEF_DAILY_ARCHIVE) ? window.KPEF_DAILY_ARCHIVE : [];
  const lpMonitor = Array.isArray(window.KPEF_LP_MONITOR) ? window.KPEF_LP_MONITOR : [];
  const searchInput = document.getElementById("clipSearch");
  const searchArea = document.getElementById("searchArea");
  const searchToggle = document.getElementById("searchToggle");
  const searchClose = document.getElementById("searchClose");
  const serviceBar = document.querySelector(".service-bar");
  const dateControl = document.querySelector(".date-control");
  const dateSelect = document.getElementById("briefDateSelect");
  const dateInput = document.getElementById("briefDateInput");
  const dateLabel = document.getElementById("briefDateLabel");
  const weekdayLabel = document.getElementById("briefWeekday");
  const datePrev = document.getElementById("datePrev");
  const dateNext = document.getElementById("dateNext");
  const todayList = document.getElementById("todayList");
  const todayView = document.getElementById("todayView");
  const lpMonitorPanel = document.getElementById("lpMonitorPanel");
  const lpMonitorList = document.getElementById("lpMonitorList");
  const lpDetailBackdrop = document.getElementById("lpDetailBackdrop");
  const lpDetailSheet = document.getElementById("lpDetailSheet");
  const lpDetailBody = document.getElementById("lpDetailBody");
  const lpDetailClose = document.getElementById("lpDetailClose");
  const skeleton = document.querySelector(".skeleton-list");
  const resultSummary = document.getElementById("resultSummary");
  const navItems = [...document.querySelectorAll("[data-view]")];
  const showLpMonitor = lpMonitor.length > 0 && Boolean(lpMonitorPanel);

  const initialParams = new URLSearchParams(window.location.search);
  const queryDate = initialParams.get("date");
  const initialQuery = initialParams.get("q") || "";
  if (searchInput && initialQuery) searchInput.value = initialQuery;
  const initialDate = queryDate || (dateSelect && dateSelect.value) || (dateInput && dateInput.value) || "";
  let activeBrief = archive.find((brief) => brief.reportDate === initialDate) || archive[0] || {
    reportDate: "",
    visibleDate: "",
    basis: "",
    articles: []
  };
  let articles = Array.isArray(activeBrief.articles) ? activeBrief.articles : [];

  const setSearchOpen = (open) => {
    if (!searchArea) return;
    const shouldOpen = Boolean(open || queryText());
    searchArea.classList.toggle("active", shouldOpen);
    if (serviceBar) serviceBar.classList.toggle("search-open", shouldOpen);
    if (searchToggle) searchToggle.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
    if (shouldOpen) window.requestAnimationFrame(() => searchInput && searchInput.focus());
  };

  const queryText = () => (searchInput ? searchInput.value.trim().toLowerCase() : "");

  const formatCount = (value) => Number(value || 0).toLocaleString("ko-KR");

  const issueArticleCount = (brief) => {
    const rows = Array.isArray(brief?.articles) ? brief.articles : [];
    if (rows.length) return rows.length;
    const count = Number(brief?.articleCount);
    return Number.isFinite(count) && count > 0 ? count : 0;
  };

  const syncSearchUrl = () => {
    const url = new URL(window.location.href);
    const value = searchInput ? searchInput.value.trim() : "";
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    if (activeBrief.reportDate) url.searchParams.set("date", activeBrief.reportDate);
    window.history.replaceState({}, "", url);
  };

  // Section keys stay as stored (news_taxonomy); only the visible name is Korean.
  const SECTION_LABELS = { "AI & PE": "AI·PE", "Deal": "거래", "LP": "출자", "GP": "운용사", "Market": "시장" };
  const sectionLabel = (section) => SECTION_LABELS[section] || section || "뉴스";

  // Summary lines are cleaned for display only; stored text is unchanged.
  const compactText = (value) => String(value || "").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
  const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const cleanSummaryLine = (line, source) => {
    let text = String(line || "").trim();
    const credit = text.match(/\((?:사진|사진제공|제공|자료|그래픽)\s*=[^)]*\)\s*/);
    if (credit && credit.index <= 40) text = text.slice(credit.index + credit[0].length);
    text = text.replace(/^[가-힣]{2,4}\s*(?:기자|특파원)\s*=\s*/, "");
    text = text.replace(/,\s*[가-힣]{2,4}\s*기자(?:\s*,\s*[가-힣·]{1,8})?\s*$/, "");
    if (source) text = text.replace(new RegExp(`\\s*-\\s*${escapeRegExp(source)}\\s*$`), "");
    return text.trim();
  };
  const displaySummary = (article) => {
    const title = compactText(article.title);
    const seen = new Set();
    const keep = (line) => {
      const key = compactText(line);
      if (key.length < 4 || seen.has(key)) return false;
      seen.add(key);
      return !(title && (title.includes(key) || key.includes(title)));
    };
    const stored = Array.isArray(article.summaryLines) ? article.summaryLines : [];
    if (stored.length) {
      return { lines: stored.map((line) => cleanSummaryLine(line, article.source)).filter(keep).slice(0, 3), text: "" };
    }
    const text = cleanSummaryLine(article.summaryText, article.source);
    return { lines: [], text: keep(text) ? text : "" };
  };

  const textMatches = (values, query) => {
    if (!query) return true;
    return values
      .filter((value) => value !== null && value !== undefined)
      .join(" ")
      .toLowerCase()
      .includes(query);
  };

  const allArchiveArticles = () => {
    const byUrl = new Map();
    const briefs = archive.length ? archive : [{
      reportDate: activeBrief.reportDate,
      visibleDate: activeBrief.visibleDate,
      articles: []
    }];
    briefs.forEach((brief) => {
      const rows = Array.isArray(brief.articles) ? brief.articles : [];
      rows.forEach((article) => {
        if (!article.url || byUrl.has(article.url)) return;
        byUrl.set(article.url, {
          ...article,
          reportDate: brief.reportDate,
          visibleDate: brief.visibleDate
        });
      });
    });
    return [...byUrl.values()];
  };

  const weekdayName = (dateText) => {
    const date = new Date(`${dateText}T00:00:00+09:00`);
    if (Number.isNaN(date.getTime())) return "";
    return ["일", "월", "화", "수", "목", "금", "토"][date.getDay()];
  };

  const activeBriefIndex = () => archive.findIndex((brief) => brief.reportDate === activeBrief.reportDate);

  const setBriefByOffset = (offset) => {
    const index = activeBriefIndex();
    if (index < 0) return;
    const next = archive[index + offset];
    if (next) setActiveBrief(next.reportDate);
  };

  const updateDateControl = () => {
    const index = activeBriefIndex();
    const activeCount = issueArticleCount(activeBrief);
    if (dateInput) dateInput.value = activeBrief.reportDate || "";
    if (dateLabel) dateLabel.textContent = activeBrief.visibleDate || activeBrief.reportDate || "";
    if (weekdayLabel) weekdayLabel.textContent = activeBrief.reportDate ? (activeCount > 0 ? weekdayName(activeBrief.reportDate) : "발행 없음") : "";
    if (datePrev) datePrev.disabled = index < 0 || index >= archive.length - 1;
    if (dateNext) dateNext.disabled = index <= 0;
  };

  const updateBriefChrome = () => {
    articles = Array.isArray(activeBrief.articles) ? activeBrief.articles : [];
    if (dateSelect) dateSelect.value = activeBrief.reportDate || "";
    updateDateControl();
  };

  const setActiveBrief = (reportDate, options = {}) => {
    const next = archive.find((brief) => brief.reportDate === reportDate);
    if (!next) return;
    activeBrief = next;
    updateBriefChrome();
    render();
    if (options.updateUrl !== false && activeBrief.reportDate) {
      const url = new URL(window.location.href);
      url.searchParams.set("date", activeBrief.reportDate);
      window.history.replaceState({}, "", url);
    }
  };

  const articleSearchValues = (article) => [
    article.title,
    article.summaryText,
    article.source,
    article.section,
    sectionLabel(article.section),
    article.subCategory,
    article.rawSection,
    article.visibleDate,
    article.reportDate,
    Array.isArray(article.gpNames) ? article.gpNames.join(" ") : "",
    Array.isArray(article.lpNames) ? article.lpNames.join(" ") : "",
    Array.isArray(article.searchTerms) ? article.searchTerms.join(" ") : ""
  ];

  const articleMatches = (article, query) => textMatches(articleSearchValues(article), query);

  const filtered = () => {
    const query = queryText();
    const sourceRows = query ? allArchiveArticles() : articles;
    if (!query) return sourceRows;
    return sourceRows.filter((article) => articleMatches(article, query));
  };

  const updateResultSummary = (items) => {
    if (!resultSummary) return;
    const query = queryText();
    const visibleDate = activeBrief.visibleDate || activeBrief.reportDate || "";
    if (query) {
      resultSummary.textContent = `전체 아카이브 검색 · ${formatCount(items.length)}건`;
      return;
    }
    const activeCount = issueArticleCount(activeBrief);
    if (activeCount > 0) {
      resultSummary.textContent = `기사 ${formatCount(activeCount)}건`;
      return;
    }
    resultSummary.textContent = visibleDate ? "발행 없음" : "브리프 준비 중";
  };

  const filteredLpMonitor = () => {
    if (!showLpMonitor) return [];
    const query = queryText();
    if (!query) return lpMonitor;
    return lpMonitor.filter((item) => textMatches([
      item.title,
      item.displayTitle,
      item.lpName,
      item.programName,
      item.roundName,
      item.purpose,
      item.strategy,
      item.defaultTeam,
      eventLabel(item.eventType),
      assetClassLabel(item.assetClass),
      amountLabel(item.allocationAmount),
      item.announcedDate,
      item.applicationDeadline,
      Array.isArray(item.selectedGpNames) ? item.selectedGpNames.join(" ") : ""
    ], query));
  };

  const issueStopwords = new Set([
    "pe", "pef", "vc", "m&a", "사모펀드", "운용사", "펀드", "투자", "시그널", "마켓인", "fn마켓워치", "더벨", "딜사이트",
    "단독", "인터뷰", "인수", "매각", "매물", "품는다", "사들인다", "추진", "마무리", "엑시트",
    "리캡", "인수금융", "우선협상", "입찰", "지분", "지분매각", "회수", "전망", "기대감", "언급",
    "신규", "최종", "공식", "전략", "전문", "국내", "해외", "업계"
  ]);

  // Story words come from the headline alone. GP/LP tags are left out because a
  // firm named in both the headline and its tag counted twice and joined two
  // different deals of the same firm; bracketed series labels such as
  // [패밀리오피스의 부상] are left out because they join different articles.
  const issueTokens = (article) => {
    const text = String(article.title || "").replace(/\[[^\]]*\]/g, " ");
    return new Set(
      text
        .toLowerCase()
        .replace(/[()[\]'"“”‘’….,·:：]/g, " ")
        .split(/\s+/)
        .map((token) => token.trim().replace(/^\[|\]$/g, ""))
        .map((token) => (token.length >= 3 ? token.replace(/(와|과|의|이|가|은|는|을|를|에|도|로|으로|에서)$/, "") : token))
        .filter((token) => token.length >= 2 && !issueStopwords.has(token))
    );
  };

  // '코오롱' and '코오롱인더' name the same company in two headlines.
  const tokenMatches = (token, other) => token === other
    || (Math.min(token.length, other.length) >= 3 && (token.startsWith(other) || other.startsWith(token)));

  // Words such as 국민연금, MBK or 내년 appear in many briefs; a story match also
  // needs one word that only a few briefs use (테일러메이드, 코오롱, 3.8조).
  let tokenDateCounts = null;
  const tokenDates = (token) => {
    if (!tokenDateCounts) {
      tokenDateCounts = new Map();
      (archive.length ? archive : [activeBrief]).forEach((brief) => {
        const seen = new Set();
        (Array.isArray(brief.articles) ? brief.articles : []).forEach((article) => issueTokens(article).forEach((t) => seen.add(t)));
        seen.forEach((t) => tokenDateCounts.set(t, (tokenDateCounts.get(t) || 0) + 1));
      });
    }
    return tokenDateCounts.get(token) || 0;
  };
  const RARE_DATES = 3;

  const issueOverlap = (left, right) => {
    if (left.section !== right.section) return 0;
    const a = issueTokens(left);
    const b = issueTokens(right);
    let score = 0;
    let specific = false;
    a.forEach((token) => {
      for (const other of b) {
        if (tokenMatches(token, other)) {
          score += 1;
          if (Math.min(tokenDates(token), tokenDates(other)) <= RARE_DATES) specific = true;
          break;
        }
      }
    });
    return specific ? score : 0;
  };

  // One issue's articles become story groups: a lead plus articles on the same story.
  const clusterStories = (items) => {
    const remaining = items.slice().sort((a, b) => (a.sectionOrder - b.sectionOrder) || ((a.rank || 0) - (b.rank || 0)));
    const clusters = [];
    while (remaining.length) {
      const seed = remaining.shift();
      const cluster = [seed];
      for (let index = 0; index < remaining.length; index += 1) {
        if (issueOverlap(seed, remaining[index]) >= 2) {
          cluster.push(remaining.splice(index, 1)[0]);
          index -= 1;
        }
      }
      clusters.push(cluster);
    }
    return clusters;
  };

  const groupBySection = (items) => {
    const groups = new Map();
    if (queryText()) {
      // Search spans the whole archive: newest issue first, one heading per date,
      // every hit shown on its own row.
      items
        .slice()
        .sort((a, b) => String(b.reportDate || "").localeCompare(String(a.reportDate || ""))
          || ((a.sectionOrder || 0) - (b.sectionOrder || 0)) || ((a.rank || 0) - (b.rank || 0)))
        .forEach((article) => {
          const key = article.visibleDate || article.reportDate || "날짜 미상";
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push([article]);
        });
      return groups;
    }
    clusterStories(items).forEach((cluster) => {
      const section = cluster[0].section;
      if (!groups.has(section)) groups.set(section, []);
      groups.get(section).push(cluster);
    });
    return groups;
  };

  // The lead row carries every GP/LP tag of its story group, each tag once.
  const mergeTags = (cluster) => {
    if (cluster.length === 1) return cluster[0];
    const lead = { ...cluster[0] };
    const all = (field) => cluster.flatMap((article) => (Array.isArray(article[field]) ? article[field] : []));
    const uniqNames = (values) => [...new Set(values.filter(Boolean))];
    const uniqLinks = (values) => {
      const seen = new Set();
      return values.filter((item) => {
        if (!item || !item.name || !item.url) return false;
        if (seen.has(item.url) || seen.has(item.name)) return false;
        seen.add(item.url);
        seen.add(item.name);
        return true;
      });
    };
    lead.gpNames = uniqNames(all("gpNames"));
    lead.lpNames = uniqNames(all("lpNames"));
    lead.gpProfileLinks = uniqLinks(all("gpProfileLinks"));
    lead.lpProfileLinks = uniqLinks(all("lpProfileLinks"));
    lead.programLinks = uniqLinks(all("programLinks"));
    return lead;
  };

  // Folded by default; the reader opens "관련 기사 N건" to see the other articles.
  const makeStory = (cluster) => {
    const item = makeCell(mergeTags(cluster));
    if (cluster.length < 2) return item;
    const more = document.createElement("details");
    more.className = "related-stories";
    const summary = document.createElement("summary");
    summary.textContent = `관련 기사 ${formatCount(cluster.length - 1)}건`;
    const list = document.createElement("ul");
    cluster.slice(1).forEach((article) => {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.href = article.url;
      link.target = "_blank";
      link.rel = "noreferrer";
      const title = document.createElement("span");
      title.className = "related-title";
      title.textContent = article.title || "";
      const source = document.createElement("span");
      source.className = "related-source";
      source.textContent = article.source || "출처 미확인";
      link.append(title, source);
      row.append(link);
      list.append(row);
    });
    more.append(summary, list);
    (item.querySelector(".kpef-row-body") || item).append(more);
    return item;
  };

  const eventLabel = (value) => ({
    new_notice: "신규 공고",
    deadline_soon: "마감 임박",
    deadline_closed: "마감",
    shortlist: "숏리스트",
    final_selection: "최종 선정",
    revision: "정정",
    cancellation: "취소",
    performance_update: "성과"
  }[value] || "공고");

  const amountLabel = (value) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return "";
    if (parsed >= 10000) return `${(parsed / 10000).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}조`;
    return `${Math.round(parsed).toLocaleString("ko-KR")}억`;
  };

  const assetClassLabel = (value) => {
    const text = String(value || "");
    if (/private credit|credit|크레딧/i.test(text)) return "Credit";
    if (/vc|벤처/i.test(text)) return "VC";
    if (/pe|buyout|private equity|사모/i.test(text)) return "PE";
    return text;
  };

  const daysUntil = (dateText) => {
    if (!dateText) return null;
    const today = new Date();
    const target = new Date(`${dateText}T23:59:59+09:00`);
    if (Number.isNaN(target.getTime())) return null;
    return Math.ceil((target.getTime() - today.getTime()) / 86400000);
  };

  const deadlineBadge = (dateText) => {
    if (!dateText) return null;
    const remaining = daysUntil(dateText);
    if (remaining === null) return { label: "마감일 확인", urgent: false };
    if (remaining > 0) return { label: `D-${remaining}`, urgent: remaining <= 7 };
    if (remaining === 0) return { label: "오늘 마감", urgent: true };
    return { label: "마감", urgent: false };
  };

  const lpMonitorBadges = (item) => {
    const badges = [];
    const deadline = deadlineBadge(item.applicationDeadline);
    if (deadline) badges.push({ ...deadline, type: "deadline" });
    const amount = amountLabel(item.allocationAmount);
    if (amount) badges.push({ label: amount, type: "amount", urgent: false });
    const assetClass = assetClassLabel(item.assetClass);
    if (assetClass) badges.push({ label: assetClass, type: "asset", urgent: false });
    badges.push({ label: "공식", type: "official", urgent: false });
    return badges;
  };

  const scheduleLabel = (item) => {
    if (item.applicationDeadline) {
      const remaining = daysUntil(item.applicationDeadline);
      if (remaining === null) return `신청 마감 ${item.applicationDeadline}`;
      if (remaining > 0) return `신청 마감 ${item.applicationDeadline} · D-${remaining}`;
      if (remaining === 0) return `신청 마감 ${item.applicationDeadline} · 오늘 마감`;
      return `신청 마감 ${item.applicationDeadline} · 마감`;
    }
    if (item.eventDate) return `공고 확인 ${item.eventDate}`;
    return "공식 공고 확인";
  };

  const detailValue = (value, fallback = "-") => {
    if (Array.isArray(value)) return value.filter(Boolean).join(", ") || fallback;
    const text = String(value || "").trim();
    return text || fallback;
  };

  const appendDetailRow = (list, label, value) => {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = detailValue(value);
    list.append(dt, dd);
  };

  const openLpDetail = (item) => {
    if (!lpDetailSheet || !lpDetailBody || !lpDetailBackdrop) return;
    lpDetailBody.replaceChildren();

    const title = document.createElement("h3");
    title.className = "lp-detail-title";
    title.textContent = item.displayTitle || item.title;

    const summary = document.createElement("div");
    summary.className = "lp-detail-summary";
    [item.lpName, eventLabel(item.eventType), assetClassLabel(item.assetClass), amountLabel(item.allocationAmount)]
      .filter(Boolean)
      .forEach((label) => {
        const chip = document.createElement("span");
        chip.textContent = label;
        summary.append(chip);
      });

    const details = document.createElement("dl");
    details.className = "lp-detail-grid";
    appendDetailRow(details, "사업명", item.programName || item.displayTitle || item.title);
    appendDetailRow(details, "기관", item.lpName);
    appendDetailRow(details, "주목적", item.purpose || item.strategy || item.programName);
    appendDetailRow(details, "PE/VC 분류", assetClassLabel(item.assetClass));
    appendDetailRow(details, "담당자/팀", item.defaultTeam);
    appendDetailRow(details, "공고일", item.announcedDate || item.eventDate);
    appendDetailRow(details, "마감일", item.applicationDeadline);
    appendDetailRow(details, "향후 일정", scheduleLabel(item));

    const actions = document.createElement("div");
    actions.className = "lp-detail-actions";
    const official = document.createElement("a");
    official.href = item.url;
    official.target = "_blank";
    official.rel = "noreferrer";
    official.textContent = "공식 공고 보기";
    actions.append(official);

    lpDetailBody.append(title, summary, details, actions);

    const attachments = Array.isArray(item.attachments) ? item.attachments.filter((file) => file && file.url) : [];
    if (attachments.length) {
      const attachmentTitle = document.createElement("h4");
      attachmentTitle.className = "lp-attachment-title";
      attachmentTitle.textContent = "공식 첨부파일";
      const list = document.createElement("div");
      list.className = "lp-attachment-list";
      attachments.forEach((file, index) => {
        const link = document.createElement("a");
        link.href = file.url;
        link.target = "_blank";
        link.rel = "noreferrer";
        link.textContent = file.name || `공식 첨부파일 ${index + 1}`;
        list.append(link);
      });
      lpDetailBody.append(attachmentTitle, list);
    }

    lpDetailBackdrop.hidden = false;
    lpDetailSheet.hidden = false;
    document.body.style.overflow = "hidden";
  };

  const closeLpDetail = () => {
    if (!lpDetailSheet || !lpDetailBackdrop) return;
    lpDetailSheet.hidden = true;
    lpDetailBackdrop.hidden = true;
    document.body.style.overflow = "";
  };

  const renderLpMonitor = (items = lpMonitor) => {
    if (!lpMonitorPanel || !lpMonitorList) return;
    const visibleItems = items;
    lpMonitorPanel.hidden = !visibleItems.length;
    lpMonitorList.replaceChildren();
    const headTitle = lpMonitorPanel.querySelector(".lp-monitor-head h2");
    if (headTitle) headTitle.textContent = `공식 공고 ${items.length}건`;
    visibleItems.forEach((item) => {
      const link = document.createElement("button");
      link.type = "button";
      link.className = "lp-monitor-item";
      link.addEventListener("click", () => openLpDetail(item));

      const badges = document.createElement("span");
      badges.className = "lp-monitor-badges";
      lpMonitorBadges(item).forEach((badge) => {
        const pill = document.createElement("span");
        pill.className = `lp-badge ${badge.type || ""} ${badge.urgent ? "urgent" : ""}`.trim();
        pill.textContent = badge.label;
        badges.append(pill);
      });

      const title = document.createElement("strong");
      title.textContent = item.displayTitle || item.title;

      const meta = document.createElement("span");
      meta.className = "lp-monitor-meta";
      [item.lpName, eventLabel(item.eventType), item.applicationDeadline && `마감 ${item.applicationDeadline}`]
        .filter(Boolean)
        .forEach((label) => {
          const part = document.createElement("span");
          part.textContent = label;
          meta.append(part);
        });
      link.append(badges, title, meta);
      lpMonitorList.append(link);
    });
  };

  const makeCell = (article) => {
    const item = document.createElement("li");
    item.className = "kpef-row";

    const mark = document.createElement("span");
    mark.className = "kpef-logo";
    mark.setAttribute("aria-label", article.source || "언론사");
    if (article.sourceIconStyle) mark.setAttribute("style", article.sourceIconStyle);
    const fallback = document.createElement("span");
    fallback.className = "kpef-logo-mono";
    fallback.textContent = article.sourceBadge || "뉴";
    if (article.sourceIconUrl) {
      const icon = document.createElement("img");
      icon.src = article.sourceIconUrl;
      icon.alt = "";
      // The letters stay until the logo has loaded, so a slow or missing logo is never an empty circle.
      mark.classList.add("mono");
      if (article.sourceIconStyle) mark.removeAttribute("style");
      icon.addEventListener("load", () => {
        mark.classList.remove("mono");
        if (article.sourceIconStyle) mark.setAttribute("style", article.sourceIconStyle);
      });
      mark.append(icon, fallback);
    } else {
      mark.classList.add("mono");
      mark.append(fallback);
    }

    const main = document.createElement("div");
    main.className = "kpef-row-body";

    const link = document.createElement("a");
    link.className = "brief-row-link";
    link.href = article.url;
    link.target = "_blank";
    link.rel = "noreferrer";

    const title = document.createElement("span");
    title.className = "kpef-row-title";
    const titleBadges = Array.isArray(article.titleBadges) ? article.titleBadges.filter(Boolean) : [];
    titleBadges.forEach((label) => {
      const badge = document.createElement("span");
      badge.className = "title-badge";
      badge.textContent = label;
      title.append(badge);
    });
    const titleText = document.createElement("span");
    titleText.textContent = article.title;
    title.append(titleText);

    const { lines: summaryLines, text: summaryText } = displaySummary(article);
    let summary = null;
    if (summaryLines.length || summaryText) {
      summary = document.createElement("span");
      summary.className = "kpef-row-text";
      if (summaryLines.length) {
        summaryLines.forEach((line) => {
          const item = document.createElement("span");
          item.className = "brief-summary-line";
          item.textContent = line;
          summary.append(item);
        });
      } else {
        summary.textContent = summaryText;
      }
    }

    const meta = document.createElement("span");
    meta.className = "kpef-row-meta";
    const source = document.createElement("span");
    source.textContent = article.source || "출처 미확인";
    const articleDate = article.visibleDate || article.reportDate || "";
    // Search results are grouped under date headings, so rows do not repeat the date.
    if (articleDate && !queryText() && article.reportDate !== activeBrief.reportDate) {
      const date = document.createElement("span");
      date.className = "article-date-meta";
      date.textContent = articleDate;
      meta.append(date);
    }
    meta.append(source);
    link.append(title);
    if (summary) link.append(summary);
    link.append(meta);
    main.append(link);

    const chips = document.createElement("span");
    chips.className = "cell-tags";
    const appendChip = (label, extraClass = "") => {
      if (!label) return;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `kpef-chip small ${extraClass}`.trim();
      chip.dataset.filter = label;
      chip.textContent = label;
      chips.append(chip);
    };
    const appendLinkChip = (label, href, extraClass = "", hint = "") => {
      if (!label || !href) return;
      const chip = document.createElement("a");
      chip.className = `kpef-chip small ${extraClass}`.trim();
      chip.href = href;
      chip.textContent = label;
      if (hint) chip.title = hint;
      chips.append(chip);
    };
    const lpLinks = Array.isArray(article.lpProfileLinks) ? article.lpProfileLinks.filter((item) => item && item.name && item.url) : [];
    const lpLinkedNames = new Set(lpLinks.map((item) => item.name));
    lpLinks.forEach((item) => appendLinkChip(item.name, item.url, "lp-chip"));
    const lpNames = Array.isArray(article.lpNames) ? article.lpNames.filter(Boolean) : [];
    lpNames.filter((name) => !lpLinkedNames.has(name)).forEach((name) => appendChip(name, "lp-chip"));
    const programLinks = Array.isArray(article.programLinks) ? article.programLinks.filter((item) => item && item.name && item.url) : [];
    programLinks.forEach((item) => appendLinkChip(item.name, item.url, "lp-chip program-chip", [item.stage, item.name].filter(Boolean).join(" · ")));
    const gpLinks = Array.isArray(article.gpProfileLinks) ? article.gpProfileLinks.filter((item) => item && item.name && item.url) : [];
    const gpLinkedNames = new Set(gpLinks.map((item) => item.name));
    gpLinks.forEach((item) => appendLinkChip(item.name, item.url, "gp-chip"));
    const gpNames = Array.isArray(article.gpNames) ? article.gpNames.filter(Boolean) : [];
    gpNames.filter((name) => !gpLinkedNames.has(name)).forEach((name) => appendChip(name, "gp-chip"));
    if (chips.childElementCount) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "tag-toggle";
      toggle.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      chips.append(toggle);
      main.append(chips);
    }

    item.append(mark, main);
    return item;
  };

  const updateTagGroup = (group) => {
    const toggle = group.querySelector(".tag-toggle");
    if (!toggle) return;
    const chips = [...group.children].filter((child) => !child.classList.contains("tag-toggle"));
    group.classList.remove("collapsible", "collapsed", "expanded");
    group.style.maxHeight = "";
    toggle.hidden = true;
    if (chips.length < 2) {
      group.dataset.expanded = "0";
      return;
    }
    const firstTop = chips[0]?.offsetTop ?? 0;
    const hiddenCount = chips.filter((chip) => chip.offsetTop > firstTop + 2).length;
    if (hiddenCount <= 0) {
      group.dataset.expanded = "0";
      return;
    }
    const expanded = group.dataset.expanded === "1";
    group.classList.add("collapsible", expanded ? "expanded" : "collapsed");
    toggle.hidden = false;
    toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
    toggle.textContent = expanded ? "접기" : `더보기 ${hiddenCount}`;
    toggle.setAttribute("aria-label", expanded ? "태그 접기" : `숨긴 태그 ${hiddenCount}개 더 보기`);
  };

  const updateTagGroups = () => {
    document.querySelectorAll(".cell-tags").forEach(updateTagGroup);
  };

  const renderGrouped = (target, items) => {
    target.replaceChildren();
    const groups = groupBySection(items);
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state visible";
      const visibleDate = activeBrief.visibleDate || activeBrief.reportDate || "선택한 날짜";
      empty.innerHTML = queryText()
        ? "<strong>검색 결과가 없습니다</strong><span>다른 기관명, 운용사명, 기사 키워드로 확인합니다.</span>"
        : `<strong>발행 없음</strong><span>${visibleDate}에는 공개된 브리프가 없습니다.</span>`;
      target.append(empty);
      return;
    }
    groups.forEach((groupItems, section) => {
      const block = document.createElement("section");
      block.className = "section-block";
      block.dataset.sectionName = section || "뉴스";
      const title = document.createElement("h2");
      title.className = "section-title";
      title.textContent = sectionLabel(section);
      const list = document.createElement("ul");
      list.className = "kpef-list";
      groupItems.forEach((cluster) => list.append(makeStory(cluster)));
      block.append(title, list);
      target.append(block);
    });
    requestAnimationFrame(updateTagGroups);
  };

  const render = () => {
    if (skeleton) skeleton.classList.add("hidden");
    if (dateControl) dateControl.hidden = Boolean(queryText());
    const newsItems = filtered();
    const noticeItems = filteredLpMonitor();
    updateBriefChrome();
    updateResultSummary(newsItems);
    renderLpMonitor(noticeItems);
    renderGrouped(todayList, newsItems);
  };

  const setView = (view) => {
    todayView.classList.toggle("active", true);
    navItems.forEach((item) => {
      item.classList.toggle("active", item.dataset.view === "today");
    });
  };

  const setViewFromHash = () => {
    setView("today");
  };

  document.addEventListener("click", (event) => {
    const tagToggle = event.target.closest(".tag-toggle");
    if (tagToggle) {
      const group = tagToggle.closest(".cell-tags");
      if (group) {
        group.dataset.expanded = group.dataset.expanded === "1" ? "0" : "1";
        updateTagGroup(group);
      }
      return;
    }

    const filterChip = event.target.closest(".kpef-chip[data-filter]");
    if (filterChip) {
      searchInput.value = filterChip.dataset.filter || "";
      setSearchOpen(true);
      setView("today");
      syncSearchUrl();
      render();
      searchInput.focus();
      return;
    }

    const navButton = event.target.closest("[data-view]");
    if (navButton) setView(navButton.dataset.view);
  });

  if (lpDetailClose) lpDetailClose.addEventListener("click", closeLpDetail);
  if (lpDetailBackdrop) lpDetailBackdrop.addEventListener("click", closeLpDetail);
  if (searchToggle) searchToggle.addEventListener("click", () => setSearchOpen(true));
  if (searchClose) {
    searchClose.addEventListener("click", () => {
      if (searchInput && searchInput.value) {
        searchInput.value = "";
        syncSearchUrl();
        render();
      }
      setSearchOpen(false);
    });
  }
  if (datePrev) datePrev.addEventListener("click", () => setBriefByOffset(1));
  if (dateNext) dateNext.addEventListener("click", () => setBriefByOffset(-1));
  if (dateInput) {
    dateInput.addEventListener("change", () => {
      const next = archive.find((brief) => brief.reportDate === dateInput.value);
      if (next) {
        setActiveBrief(next.reportDate);
        return;
      }
      updateDateControl();
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeLpDetail();
      if (searchInput && !searchInput.value) setSearchOpen(false);
    }
  });

  if (searchInput) searchInput.addEventListener("input", () => {
    setSearchOpen(true);
    syncSearchUrl();
    render();
  });
  if (dateSelect) {
    dateSelect.addEventListener("change", () => setActiveBrief(dateSelect.value));
  }
  let tagResizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(tagResizeTimer);
    tagResizeTimer = window.setTimeout(updateTagGroups, 90);
  });
  window.addEventListener("hashchange", setViewFromHash);
  render();
  setViewFromHash();
})();
