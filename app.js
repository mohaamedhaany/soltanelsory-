/* السلطان السوري — منطق صفحة العميل */
(function () {
  "use strict";

  const MENU_KEY = "soltan_menu_v1";
  const CART_KEY = "soltan_cart_v1";
  const BRANCH_KEY = "soltan_branch_v1";
  const BANNER_KEY = "soltan_demo_banner_v1";

  const $ = (sel) => document.querySelector(sel);
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const money = (n) => (n == null ? "—" : Number(n).toLocaleString("en-US") + " ج.م");

  /* ---------------- data ---------------- */
  function uid() {
    return "it_" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  }

  function normalize(raw) {
    const data = JSON.parse(JSON.stringify(raw));
    (data.items || []).forEach((it) => {
      if (!it.id) it.id = uid();
      if (!Array.isArray(it.prices)) {
        if (Array.isArray(it.price)) {
          it.prices = it.price.map((p) => ({ label: p[0], price: p[1] }));
        } else {
          it.prices = [{ label: "", price: it.price == null ? null : Number(it.price) }];
        }
      }
      delete it.price;
      it.prices = it.prices.map((p) =>
        Array.isArray(p)
          ? { label: p[0] || "", price: p[1] == null ? null : Number(p[1]) }
          : { label: (p && p.label) || "", price: p == null || p.price == null ? null : Number(p.price) }
      );
      it.soldOut = !!it.soldOut;
    });
    data.categories = (data.categories || []).filter((c) => c && c.id);
    return data;
  }

  function loadMenu() {
    try {
      const saved = localStorage.getItem(MENU_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.categories && parsed.items) return normalize(parsed);
      }
    } catch (e) { /* بيانات تالفة → الافتراضي */ }
    return normalize(window.SOLTAN_DEFAULT);
  }

  function loadJSON(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  const state = {
    data: loadMenu(),
    branchId: loadJSON(BRANCH_KEY, null),
    cart: loadJSON(CART_KEY, []),
    cat: null,
    query: "",
    variant: {},        // itemId -> selected price index
    orderType: "توصيل",
    notes: ""
  };

  if (!state.branchId || !state.data.branches.some((b) => b.id === state.branchId)) {
    state.branchId = state.data.branches[0].id;
  }
  state.cat = (state.data.categories[0] || {}).id || null;

  const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch (e) {} };
  const saveBranch = () => { try { localStorage.setItem(BRANCH_KEY, JSON.stringify(state.branchId)); } catch (e) {} };

  const branch = () => state.data.branches.find((b) => b.id === state.branchId) || state.data.branches[0];

  /* ---------------- cart helpers ---------------- */
  const itemById = (id) => state.data.items.find((i) => i.id === id);

  function cartTotals() {
    let count = 0, total = 0;
    state.cart.forEach((line) => {
      const it = itemById(line.id);
      if (!it) return;
      const p = it.prices[line.v || 0] || it.prices[0];
      if (!p || p.price == null) return;
      count += line.qty;
      total += p.price * line.qty;
    });
    return { count, total };
  }

  function addToCart(item, variantIdx) {
    if (item.soldOut) return;
    const p = item.prices[variantIdx || 0];
    if (!p || p.price == null) return;
    const found = state.cart.find((l) => l.id === item.id && (l.v || 0) === (variantIdx || 0));
    if (found) found.qty += 1;
    else state.cart.push({ id: item.id, v: variantIdx || 0, qty: 1 });
    saveCart();
    renderCartBar();
    if (!$("#cartSheet").hidden) renderCart();
    toast("تمت الإضافة — " + item.name);
  }

  function changeQty(idx, delta) {
    const line = state.cart[idx];
    if (!line) return;
    line.qty += delta;
    if (line.qty <= 0) state.cart.splice(idx, 1);
    saveCart();
    renderCartBar();
    renderCart();
  }

  function clearCart() {
    state.cart = [];
    saveCart();
    renderCartBar();
    renderCart();
  }

  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(msg) {
    const box = $("#toast");
    box.innerHTML = '<div class="toast__inner">' + esc(msg) + "</div>";
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, 1600);
  }

  /* ---------------- header / branch ---------------- */
  function renderBranchUI() {
    const b = branch();
    $("#branchBtnName").textContent = b.name;
    $("#heroMeta").textContent = b.name + " — " + b.address;
    const call = $("#heroCall");
    call.href = "tel:" + (b.phone || "");
    call.textContent = b.phone || "";
    $("#heroCallBtn").onclick = () => { location.href = "tel:" + (b.phone || ""); };
    renderBranchSheet();
  }

  function renderBranchSheet() {
    const box = $("#branchBody");
    box.innerHTML = "";
    state.data.branches.forEach((b) => {
      const btn = el("button", "branch-opt");
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(b.id === state.branchId));
      btn.innerHTML =
        '<span class="branch-opt__radio" aria-hidden="true"></span>' +
        '<span style="flex:1;min-width:0">' +
          '<span class="branch-opt__name" style="display:block">' + esc(b.name) + "</span>" +
          '<span class="branch-opt__addr" style="display:block">' + esc(b.address) + "</span>" +
          (b.hours ? '<span class="branch-opt__hours" style="display:block">' + esc(b.hours) + "</span>" : "") +
          '<span class="branch-opt__links" style="display:flex;gap:8px;margin-top:8px">' +
            '<a class="fb-branch__links" href="tel:' + esc(b.phone || "") + '" style="font-size:11.5px;font-weight:700;color:#590304;background:#FFF1E0;border-radius:999px;padding:3px 10px;text-decoration:none;direction:ltr">' + esc(b.phone || "") + "</a>" +
            (b.phone2 ? '<a href="tel:' + esc(b.phone2) + '" style="font-size:11.5px;font-weight:700;color:#590304;background:#FFF1E0;border-radius:999px;padding:3px 10px;text-decoration:none;direction:ltr">' + esc(b.phone2) + "</a>" : "") +
          "</span>" +
        "</span>";
      btn.addEventListener("click", () => {
        state.branchId = b.id;
        saveBranch();
        renderBranchUI();
        renderFooter();
        closeSheet($("#branchSheet"));
        toast("تم اختيار " + b.name);
      });
      box.appendChild(btn);
    });
  }

  function renderFooter() {
    const box = $("#footerBranches");
    box.innerHTML = "";
    state.data.branches.forEach((b) => {
      const d = el("div", "fb-branch");
      d.innerHTML =
        '<div class="fb-branch__name">' + esc(b.name) + "</div>" +
        '<div class="fb-branch__addr">' + esc(b.address) + "</div>" +
        '<div class="fb-branch__links">' +
          '<a href="tel:' + esc(b.phone || "") + '">' + esc(b.phone || "") + "</a>" +
          (b.phone2 ? '<a href="tel:' + esc(b.phone2) + '">' + esc(b.phone2) + "</a>" : "") +
          (b.hours ? '<span style="font-size:11.5px;color:#6B5449;align-self:center">' + esc(b.hours) + "</span>" : "") +
        "</div>";
      box.appendChild(d);
    });
  }

  /* ---------------- menu ---------------- */
  function categoriesWithItems() {
    const q = state.query.trim();
    const out = [];
    state.data.categories.forEach((c) => {
      let items = state.data.items.filter((i) => i.cat === c.id);
      if (q) items = items.filter((i) => (i.name + " " + (i.desc || "")).toLowerCase().includes(q.toLowerCase()));
      if (items.length) out.push({ cat: c, items });
    });
    return out;
  }

  function renderCats() {
    const nav = $("#cats");
    nav.innerHTML = "";
    state.data.categories.forEach((c) => {
      const b = el("button", "chip");
      b.type = "button";
      b.textContent = (c.icon ? c.icon + " " : "") + c.name;
      b.setAttribute("aria-pressed", String(!state.query && c.id === state.cat));
      b.addEventListener("click", () => {
        state.cat = c.id;
        state.query = "";
        $("#searchInput").value = "";
        $("#searchClear").hidden = true;
        renderCats();
        renderMenu();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      nav.appendChild(b);
    });
  }

  function priceChipsHtml(item) {
    if (item.prices.length === 1) {
      const p = item.prices[0];
      if (p.price == null) return '<span class="price-na">السعر عند الطلب</span>';
      return '<button type="button" class="price-chip price-chip--single" aria-pressed="true" tabindex="-1"><b>' + esc(money(p.price)) + "</b></button>";
    }
    const sel = state.variant[item.id] || 0;
    return item.prices.map((p, i) =>
      '<button type="button" class="price-chip" data-variant="' + i + '" aria-pressed="' + (i === sel) + '">' +
        (p.label ? esc(p.label) + " " : "") +
        (p.price == null ? '<span class="price-na">—</span>' : "<b>" + esc(money(p.price)) + "</b>") +
      "</button>"
    ).join("");
  }

  function cardNode(item) {
    const card = el("article", "card" + (item.soldOut ? " card--out" : ""));
    card.dataset.id = item.id;
    const thumb = item.img
      ? '<img src="' + esc(item.img) + '" alt="" loading="lazy" width="78" height="78">'
      : '<svg class="card__icon" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M7 2.5v9M4.2 2.5v4.2a2.8 2.8 0 0 0 5.6 0V2.5M7 11.5V21.5"/>' +
          '<path d="M16.5 21.5v-7.2c-1.6-.4-2.6-1.9-2.6-3.9 0-2.7 1.1-5 2.6-7.9v19.1z"/>' +
        "</svg>";
    const canAdd = !item.soldOut && item.prices.some((p) => p.price != null);
    card.innerHTML =
      '<div class="card__thumb">' + thumb + "</div>" +
      '<div class="card__body">' +
        '<div class="card__top">' +
          '<h4 class="card__name">' + esc(item.name) + "</h4>" +
          (item.tag ? '<span class="card__tag">' + esc(item.tag) + "</span>" : "") +
        "</div>" +
        (item.desc ? '<p class="card__desc">' + esc(item.desc) + "</p>" : "") +
        (item.soldOut ? '<span class="out-badge">غير متوفر حاليًا</span>' : "") +
      "</div>" +
      '<div class="card__foot">' +
        '<div class="prices">' + priceChipsHtml(item) + "</div>" +
        '<button type="button" class="add-btn" aria-label="أضف ' + esc(item.name) + '"' + (canAdd ? "" : " disabled") + ">+</button>" +
      "</div>";

    card.querySelectorAll("[data-variant]").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.variant[item.id] = Number(chip.dataset.variant);
        card.querySelectorAll("[data-variant]").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      });
    });
    card.querySelector(".add-btn").addEventListener("click", () => {
      addToCart(item, state.variant[item.id] || 0);
    });
    return card;
  }

  function renderMenu() {
    const menu = $("#menu");
    menu.innerHTML = "";
    const groups = categoriesWithItems();
    if (!groups.length) {
      $("#emptyState").hidden = false;
      return;
    }
    $("#emptyState").hidden = true;

    groups.forEach((g) => {
      if (!state.query && g.cat.id !== state.cat) return;
      const block = el("section", "cat-block");
      block.id = "cat-" + g.cat.id;
      block.innerHTML =
        '<div class="cat-block__head">' +
          '<h3 class="cat-block__title">' + esc(g.cat.name) + "</h3>" +
          '<span class="cat-block__count">' + g.items.length + " صنف</span>" +
        "</div>";
      let lastSection = null;
      g.items.forEach((item) => {
        if (item.section && item.section !== lastSection) {
          lastSection = item.section;
          const note = g.items.find((x) => x.section === item.section && x.sectionNote);
          const head = el("div", "sec-head");
          head.innerHTML = '<span class="sec-head__title">' + esc(item.section) + "</span>" +
            (note && note.sectionNote ? '<span class="sec-head__note">' + esc(note.sectionNote) + "</span>" : "");
          block.appendChild(head);
        }
        block.appendChild(cardNode(item));
      });
      menu.appendChild(block);
    });
  }

  /* ---------------- cart UI ---------------- */
  function renderCartBar() {
    const t = cartTotals();
    const bar = $("#cartBar");
    bar.hidden = t.count === 0;
    $("#cartCount").textContent = t.count;
    $("#cartTotal").textContent = money(t.total);
  }

  function renderCart() {
    const body = $("#cartBody");
    const foot = $("#cartFoot");
    body.innerHTML = "";
    foot.innerHTML = "";

    if (!state.cart.length) {
      body.innerHTML = '<p class="cart-empty">السلة فاضية — اختار من المنيو الأول 🍽️</p>';
      return;
    }

    state.cart.forEach((line, idx) => {
      const it = itemById(line.id);
      if (!it) return;
      const p = it.prices[line.v || 0] || it.prices[0];
      const row = el("div", "cart-line");
      row.innerHTML =
        '<div class="cart-line__body">' +
          '<div class="cart-line__name">' + esc(it.name) + "</div>" +
          (p && p.label ? '<div class="cart-line__variant">' + esc(p.label) + "</div>" : "") +
          '<div class="cart-line__price">' + esc(money((p ? p.price : 0) * line.qty)) + "</div>" +
        "</div>" +
        '<div class="qty">' +
          '<button type="button" class="qty__btn" data-plus aria-label="زيادة">+</button>' +
          '<span class="qty__val">' + line.qty + "</span>" +
          '<button type="button" class="qty__btn" data-minus aria-label="تقليل">−</button>' +
        "</div>";
      row.querySelector("[data-minus]").addEventListener("click", () => changeQty(idx, -1));
      row.querySelector("[data-plus]").addEventListener("click", () => changeQty(idx, 1));
      body.appendChild(row);
    });

    const t = cartTotals();
    const b = branch();
    foot.innerHTML =
      '<div class="sum-row"><span>عدد الأصناف</span><span>' + t.count + "</span></div>" +
      '<div class="sum-row sum-row--total"><span>الإجمالي</span><span>' + esc(money(t.total)) + "</span></div>" +
      '<span class="opt-label">نوع الطلب</span>' +
      '<div class="seg" id="segType">' +
        '<button type="button" data-type="توصيل" aria-pressed="' + (state.orderType === "توصيل") + '">توصيل</button>' +
        '<button type="button" data-type="استلام من الفرع" aria-pressed="' + (state.orderType === "استلام من الفرع") + '">استلام من الفرع</button>' +
      "</div>" +
      '<span class="opt-label">ملاحظات (اختياري)</span>' +
      '<textarea class="field" id="orderNotes" rows="2" placeholder="مثال: بدون بصل، عنوان التوصيل، الدور…">' + esc(state.notes) + "</textarea>" +
      '<button type="button" class="wa-btn" id="sendWa">' +
        '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.1c-.2.6-1.2 1.2-1.7 1.2-.5.1-1 .1-1.6-.1-.4-.1-.9-.3-1.5-.6-2.6-1.1-4.3-3.8-4.4-4-.1-.2-1-1.4-1-2.6s.6-1.8.9-2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.3 0 .5l-.4.6-.4.4c-.1.1-.2.3-.1.5.2.3.8 1.3 1.7 2.1 1.1 1 2 1.3 2.3 1.4.2.1.4.1.5-.1l.7-.8c.2-.2.3-.2.5-.1l1.8.9c.2.1.4.2.4.3.1.2.1.7-.1 1.3Z"/></svg>' +
        "إرسال الطلب على واتساب" +
      "</button>" +
      '<p class="hint">هيتفتح واتساب ورسالة الطلب مكتوبة — ابعت الرسالة بس.</p>' +
      '<button type="button" class="linklike" id="clearCart" style="display:block;margin:8px auto 0">تفريغ السلة</button>';

    foot.querySelectorAll("#segType button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.orderType = btn.dataset.type;
        renderCart();
      });
    });
    const notes = foot.querySelector("#orderNotes");
    notes.addEventListener("input", () => { state.notes = notes.value; });
    foot.querySelector("#clearCart").addEventListener("click", clearCart);
    foot.querySelector("#sendWa").addEventListener("click", sendOrder);
    void b;
  }

  function orderMessage() {
    const b = branch();
    const lines = [];
    lines.push("*طلب جديد — " + state.data.brand.name + "*");
    lines.push("الفرع: " + b.name + " — " + b.address);
    lines.push("نوع الطلب: " + state.orderType);
    lines.push("");
    state.cart.forEach((line) => {
      const it = itemById(line.id);
      if (!it) return;
      const p = it.prices[line.v || 0] || it.prices[0];
      const label = p && p.label ? " (" + p.label + ")" : "";
      lines.push("• " + it.name + label + " × " + line.qty + " — " + money((p ? p.price : 0) * line.qty));
    });
    const t = cartTotals();
    lines.push("");
    lines.push("الإجمالي: " + money(t.total));
    if (state.notes.trim()) {
      lines.push("");
      lines.push("ملاحظات: " + state.notes.trim());
    }
    return lines.join("\n");
  }

  function sendOrder() {
    const t = cartTotals();
    if (!t.count) return;
    const b = branch();
    const phone = (b.whatsapp || state.data.brand.whatsapp || "").replace(/\D/g, "");
    const url = "https://wa.me/" + phone + "?text=" + encodeURIComponent(orderMessage());
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /* ---------------- sheets ---------------- */
  function openSheet(sheet) {
    sheet.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeSheet(sheet) {
    sheet.hidden = true;
    document.body.style.overflow = "";
  }

  /* ---------------- install ---------------- */
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    $("#installBtn").hidden = false;
  });

  /* ---------------- init ---------------- */
  function init() {
    renderCats();
    renderMenu();
    renderBranchUI();
    renderFooter();
    renderCartBar();

    // demo banner
    if (!loadJSON(BANNER_KEY, false)) $("#demoBanner").hidden = false;
    $("#demoBannerX").addEventListener("click", () => {
      $("#demoBanner").hidden = true;
      try { localStorage.setItem(BANNER_KEY, "true"); } catch (e) {}
    });

    $("#branchBtn").addEventListener("click", () => openSheet($("#branchSheet")));
    $("#heroBranch").addEventListener("click", () => openSheet($("#branchSheet")));
    $("#cartOpen").addEventListener("click", () => { renderCart(); openSheet($("#cartSheet")); });

    document.querySelectorAll("[data-close]").forEach((n) =>
      n.addEventListener("click", () => closeSheet(n.closest(".sheet")))
    );
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") document.querySelectorAll(".sheet").forEach((s) => { if (!s.hidden) closeSheet(s); });
    });

    const search = $("#searchInput");
    let t = null;
    search.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(() => {
        state.query = search.value.trim();
        $("#searchClear").hidden = !state.query;
        renderCats();
        renderMenu();
      }, 120);
    });
    $("#searchClear").addEventListener("click", () => {
      search.value = "";
      state.query = "";
      $("#searchClear").hidden = true;
      renderCats();
      renderMenu();
    });
    $("#emptyReset").addEventListener("click", () => {
      search.value = "";
      state.query = "";
      renderCats();
      renderMenu();
    });

    $("#installBtn").addEventListener("click", async () => {
      if (!deferredPrompt) return toast("التطبيق متثبّت بالفعل أو غير مدعوم على المتصفح ده");
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      $("#installBtn").hidden = true;
    });

    // تحديث فوري لو الأدمن عدّل في تاب تاني
    window.addEventListener("storage", (e) => {
      if (e.key === MENU_KEY) {
        state.data = loadMenu();
        if (!state.data.branches.some((b) => b.id === state.branchId)) state.branchId = state.data.branches[0].id;
        renderCats();
        renderMenu();
        renderBranchUI();
        renderFooter();
      }
      if (e.key === CART_KEY) { state.cart = loadJSON(CART_KEY, []); renderCartBar(); }
    });

    // لما ترجع للتاب، اقرأ أحدث بيانات
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      const fresh = loadMenu();
      if (JSON.stringify(fresh) !== JSON.stringify(state.data)) {
        state.data = fresh;
        if (!state.data.branches.some((b) => b.id === state.branchId)) state.branchId = state.data.branches[0].id;
        renderCats(); renderMenu(); renderBranchUI(); renderFooter(); renderCartBar();
      }
    });

    const setHeaderH = () => {
      const h = document.querySelector("#appHeader");
      if (h) document.documentElement.style.setProperty("--header-h", h.offsetHeight + "px");
    };
    setHeaderH();
    window.addEventListener("resize", setHeaderH);
    window.addEventListener("load", setHeaderH);

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
