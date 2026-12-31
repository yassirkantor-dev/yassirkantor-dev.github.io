(() => {
  const menuNodes = Array.from(document.querySelectorAll(".nav-menu"));
  if (!menuNodes.length) return;

  function recordFields(record) {
    if (Array.isArray(record)) {
      return {
        content_type: record[0],
        group_key: record[1],
        title: record[2],
        description: record[3],
        href: record[4],
        sort_order: record[5],
      };
    }
    return record && typeof record === "object" ? record : {};
  }

  function safeHref(value) {
    if (typeof value !== "string" || value.startsWith("//")) return null;
    try {
      const url = new URL(value, window.location.origin);
      if (url.protocol !== "http:" && url.protocol !== "https:") return null;
      if (url.origin !== window.location.origin && !value.startsWith("https://")) return null;
      return value.startsWith("/") ? `${url.pathname}${url.search}${url.hash}` : url.href;
    } catch {
      return null;
    }
  }

  function makeLink(record, label) {
    const href = safeHref(record.href);
    if (!href) return null;
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label || record.title;
    if (/^https:\/\//i.test(href)) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    return link;
  }

  function showMenuStatus(message, isError) {
    menuNodes.forEach(menu => {
      let status = menu.querySelector("[data-menu-status]");
      if (!status) {
        status = document.createElement("p");
        status.dataset.menuStatus = "";
        status.className = "nav-menu-status";
        menu.appendChild(status);
      }
      status.textContent = message;
      status.setAttribute("data-state", isError ? "error" : "ready");
    });
  }

  function renderMenu(records) {
    const groups = new Map();
    records.forEach(record => {
      const groupName = String(record.group_key || "").trim();
      const link = makeLink(record);
      if (!groupName || !link) return;
      if (!groups.has(groupName)) groups.set(groupName, []);
      groups.get(groupName).push(link);
    });
    if (!groups.size) return false;

    menuNodes.forEach(menu => {
      const fragment = document.createDocumentFragment();
      groups.forEach((links, groupName) => {
        const heading = document.createElement("strong");
        heading.textContent = groupName;
        fragment.appendChild(heading);
        links.forEach(link => fragment.appendChild(link.cloneNode(true)));
      });
      const status = document.createElement("p");
      status.dataset.menuStatus = "";
      status.className = "nav-menu-status";
      status.setAttribute("role", "status");
      status.textContent = "Menu dimuat dari database.";
      fragment.appendChild(status);
      menu.replaceChildren(fragment);
    });
    return true;
  }

  function renderCards(selector, records, className, linkLabel) {
    const container = document.querySelector(selector);
    if (!container || !records.length) return;
    const fragment = document.createDocumentFragment();
    const topicIds = {
      "Perikanan tangkap": "topik-tangkap",
      "Budidaya perikanan": "topik-budidaya",
      "Pengolahan dan pemasaran": "topik-pengolahan",
      "Konservasi sumber daya": "topik-konservasi",
    };
    records.forEach(record => {
      const title = String(record.title || "").trim();
      const description = String(record.description || "").trim();
      const link = makeLink(record, linkLabel);
      if (!title || !description || !link) return;
      const article = document.createElement("article");
      article.className = className;
      if (
        className === "topic-card" &&
        Object.prototype.hasOwnProperty.call(topicIds, title)
      ) {
        article.id = topicIds[title];
      }
      const type = document.createElement("span");
      type.className = className === "law-card" ? "law-type" : "topic-type";
      type.textContent = String(record.group_key || "");
      const heading = document.createElement("h3");
      heading.textContent = title;
      const paragraph = document.createElement("p");
      paragraph.textContent = description;
      article.append(type, heading, paragraph, link);
      fragment.appendChild(article);
    });
    if (fragment.childNodes.length) container.replaceChildren(fragment);
  }

  async function loadSiteContent() {
    try {
      const response = await fetch("/public/site-content?limit=100", {
        headers: {Accept: "application/json"},
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.toLowerCase().includes("application/json")) {
        throw new Error("Respons layanan bukan JSON");
      }
      const payload = await response.json();
      if (!Array.isArray(payload)) throw new Error("Format konten tidak valid");
      const records = payload.map(recordFields);
      const menuRecords = records.filter(record => record.content_type === "menu");
      if (!renderMenu(menuRecords)) throw new Error("Menu publik belum tersedia");
      renderCards(
        "#topic-grid",
        records.filter(record => record.content_type === "topic"),
        "topic-card",
        "Buka sumber KKP ↗",
      );
      renderCards(
        "[data-law-content]",
        records.filter(record => record.content_type === "law"),
        "law-card",
        "Buka naskah resmi ↗",
      );
      showMenuStatus("Menu perikanan dimuat dari database.", false);
    } catch (error) {
      console.warn("Konten perikanan dari database tidak tersedia:", error);
      showMenuStatus("Database belum terhubung; menu dan rujukan bawaan tetap tersedia.", true);
    }
  }

  loadSiteContent();
})();
