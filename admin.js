/* السلطان السوري — لوحة الإدارة (نسخة تجريبية، تخزين محلي) */
(function () {
  "use strict";

  const MENU_KEY = "soltan_menu_v1";
  const PASS = "soltan2026";
  const SESSION_KEY = "soltan_admin_ok";

  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const money = (n) => (n == null ? "—" : Number(n).toLocaleString("en-US") + " ج.م");
  const uid = () => "it_" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);

  let data = null;
  let editing = null; // {type:'item'|'cat', catId, itemId}

  function normalize(raw) {
    const d = JSON.parse(JSON.stringify(raw));
    (d.items || []).forEach((it) => {
      if (!it.id) it.id = uid();
      if (!Array.isArray(it.prices)) {
        if (Array.isArray(it.price)) it.prices = it.price.map((p) => ({ label: p[0], price: p[1] }));
        else it.prices = [{ label: "", price: it.price == null ? null : Number(it.price) }];
      }
      delete it.price;
      it.prices = it.prices.map((p) =>
        Array.isArray(p)
          ? { label: p[0] || "", price: p[1] == null ? null : Number(p[1]) }
          : { label: (p && p.label) || "", price: p == null || p.price == null ? null : Number(p.price) }
      );
      it.soldOut = !!it.soldOut;
    });
    return d;
  }

  function load() {
    try {
      const raw = localStorage.getItem(MENU_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.categories && p.items) return normalize(p);
      }
    } catch (e) {}
    return normalize(window.SOLTAN_DEFAULT);
  }

  function save() {
    localStorage.setItem(MENU_KEY, JSON.stringify(data));
  }

  let toastTimer;
  function toast(msg) {
    const box = $("#toast");
    box.innerHTML = '<div class="toast__inner">' + esc(msg) + "</div>";
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (box.hidden = true), 1700);
  }

  /* ---------- render ---------- */
  function render() {
    const wrap = $("#adminList");
    wrap.innerHTML = "";
    data.categories.forEach((cat) => {
      const items = data.items.filter((i) => i.cat === cat.id);
      const box = document.createElement("section");
      box.className = "admin-cat";
      box.innerHTML =
        '<div class="admin-cat__head">' +
          '<span class="admin-cat__name">' + (cat.icon ? esc(cat.icon) + " " : "") + esc(cat.name) + "</span>" +
          '<span class="admin-cat__count">' + items.length + " صنف</span>" +
          '<button type="button" class="icon-btn" data-act="rename-cat" title="تعديل اسم القسم">✎</button>' +
          '<button type="button" class="icon-btn icon-btn--danger" data-act="del-cat" title="حذف القسم">🗑</button>' +
        "</div>";

      const head = box.querySelector(".admin-cat__head");
      head.querySelector('[data-act="rename-cat"]').addEventListener("click", () => openCatModal(cat));
      head.querySelector('[data-act="del-cat"]').addEventListener("click", () => {
        if (!confirm("حذف قسم «" + cat.name + "» وكل الأصناف اللي فيه؟")) return;
        data.items = data.items.filter((i) => i.cat !== cat.id);
        data.categories = data.categories.filter((c) => c.id !== cat.id);
        save(); render(); toast("تم حذف القسم");
      });

      items.forEach((item) => {
        const row = document.createElement("div");
        row.className = "admin-item" + (item.soldOut ? " admin-item--out" : "");
        const pricesTxt = item.prices
          .map((p) => (p.label ? p.label + ": " : "") + (p.price == null ? "—" : money(p.price)))
          .join(" • ");
        row.innerHTML =
          '<div class="admin-item__main">' +
            '<div class="admin-item__name">' + esc(item.name) +
              (item.soldOut ? ' <span class="badge-out">غير متوفر</span>' : "") +
            "</div>" +
            '<div class="admin-item__prices">' + esc(pricesTxt) + "</div>" +
          "</div>" +
          '<button type="button" class="icon-btn" data-act="sold" title="تبديل التوفر">' + (item.soldOut ? "✔" : "⏸") + "</button>" +
          '<button type="button" class="icon-btn" data-act="edit" title="تعديل">✎</button>' +
          '<button type="button" class="icon-btn icon-btn--danger" data-act="del" title="حذف">🗑</button>';
        row.querySelector('[data-act="sold"]').addEventListener("click", () => {
          item.soldOut = !item.soldOut;
          save(); render(); toast(item.soldOut ? "تم تعليمه غير متوفر" : "رجع متوفر");
        });
        row.querySelector('[data-act="edit"]').addEventListener("click", () => openItemModal(cat, item));
        row.querySelector('[data-act="del"]').addEventListener("click", () => {
          if (!confirm("حذف «" + item.name + "»؟")) return;
          data.items = data.items.filter((i) => i.id !== item.id);
          save(); render(); toast("تم حذف الصنف");
        });
        box.appendChild(row);
      });

      const addRow = document.createElement("div");
      addRow.className = "admin-item";
      addRow.innerHTML = '<button type="button" class="btn btn--outline" style="width:100%">+ صنف جديد في ' + esc(cat.name) + "</button>";
      addRow.querySelector("button").addEventListener("click", () => openItemModal(cat, null));
      box.appendChild(addRow);

      wrap.appendChild(box);
    });
  }

  /* ---------- modals ---------- */
  function openModal(title, bodyHtml, onSave) {
    $("#modalTitle").textContent = title;
    $("#modalBody").innerHTML = bodyHtml;
    $("#modal").hidden = false;
    $("#modalSave").onclick = onSave;
  }
  function closeModal() { $("#modal").hidden = true; }

  function openCatModal(cat) {
    const isNew = !cat;
    const c = cat || { name: "", icon: "" };
    openModal(isNew ? "قسم جديد" : "تعديل القسم",
      '<div class="form-row"><label>اسم القسم</label><input class="field" id="fName" value="' + esc(c.name) + '"></div>' +
      '<div class="form-row"><label>إيموجي (اختياري)</label><input class="field" id="fIcon" value="' + esc(c.icon || "") + '" placeholder="🍗"></div>',
      () => {
        const name = $("#fName").value.trim();
        if (!name) return toast("اكتب اسم القسم");
        if (isNew) {
          data.categories.push({ id: "cat_" + Math.random().toString(36).slice(2, 7), name, icon: $("#fIcon").value.trim() });
        } else {
          cat.name = name;
          cat.icon = $("#fIcon").value.trim();
        }
        save(); render(); closeModal(); toast("تم الحفظ");
      });
  }

  function priceRowsHtml(item) {
    const rows = (item ? item.prices : [{ label: "", price: null }]).map((p, i) =>
      '<div class="form-grid price-row" style="margin-bottom:6px">' +
        '<input class="field" data-plabel placeholder="الحجم (اختياري)" value="' + esc(p.label || "") + '">' +
        '<input class="field" data-pprice type="number" inputmode="decimal" placeholder="السعر" value="' + (p.price == null ? "" : p.price) + '">' +
      "</div>").join("");
    return rows;
  }

  function openItemModal(cat, item) {
    const isNew = !item;
    const it = item || { name: "", desc: "", prices: [{ label: "", price: null }], soldOut: false };
    openModal(isNew ? "صنف جديد — " + cat.name : "تعديل الصنف",
      '<div class="form-row"><label>اسم الصنف</label><input class="field" id="fName" value="' + esc(it.name) + '"></div>' +
      '<div class="form-row"><label>الوصف (اختياري)</label><textarea class="field" id="fDesc" rows="3">' + esc(it.desc || "") + "</textarea></div>" +
      '<div class="form-row"><label>الأسعار — سيب السعر فاضي لو مش واضح</label><div id="priceRows">' + priceRowsHtml(it) + "</div>" +
        '<button type="button" class="btn btn--outline" id="addPrice" style="margin-top:6px">+ سعر/حجم إضافي</button></div>' +
      '<div class="form-row"><label><input type="checkbox" id="fSold"' + (it.soldOut ? " checked" : "") + "> غير متوفر حاليًا (Sold out)</label></div>",
      () => {
        const name = $("#fName").value.trim();
        if (!name) return toast("اكتب اسم الصنف");
        const prices = [];
        document.querySelectorAll("#priceRows .price-row").forEach((r) => {
          const label = r.querySelector("[data-plabel]").value.trim();
          const raw = r.querySelector("[data-pprice]").value.trim();
          if (!label && !raw) return;
          prices.push({ label, price: raw === "" ? null : Number(raw) });
        });
        if (!prices.length) prices.push({ label: "", price: null });
        const payload = {
          name,
          desc: $("#fDesc").value.trim(),
          prices,
          soldOut: $("#fSold").checked,
          section: it.section || "",
          img: it.img || ""
        };
        if (isNew) {
          data.items.push(Object.assign({ id: uid(), cat: cat.id }, payload));
        } else {
          Object.assign(item, payload);
        }
        save(); render(); closeModal(); toast("تم الحفظ");
      });

    $("#addPrice").addEventListener("click", () => {
      const rows = document.getElementById("priceRows");
      rows.insertAdjacentHTML("beforeend",
        '<div class="form-grid price-row" style="margin-bottom:6px">' +
          '<input class="field" data-plabel placeholder="الحجم (اختياري)">' +
          '<input class="field" data-pprice type="number" inputmode="decimal" placeholder="السعر">' +
        "</div>");
    });
  }

  /* ---------- init ---------- */
  function showAdmin() {
    $("#loginView").hidden = true;
    $("#adminView").hidden = false;
    data = load();
    render();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (sessionStorage.getItem(SESSION_KEY) === "1") showAdmin();

    $("#loginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("#passInput").value.trim();
      if (v === PASS) {
        sessionStorage.setItem(SESSION_KEY, "1");
        showAdmin();
      } else {
        $("#loginErr").hidden = false;
      }
    });

    $("#logoutBtn").addEventListener("click", () => {
      sessionStorage.removeItem(SESSION_KEY);
      location.reload();
    });

    $("#addCatBtn").addEventListener("click", () => openCatModal(null));
    $("#openCustomer").addEventListener("click", () => window.open("index.html", "_blank"));
    $("#exportBtn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "soltan-menu.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    $("#resetBtn").addEventListener("click", () => {
      if (!confirm("استرجاع المنيو الأصلي؟ كل التعديلات هتضيع.")) return;
      localStorage.removeItem(MENU_KEY);
      data = load();
      render();
      toast("تم استرجاع المنيو الأصلي");
    });
    document.querySelectorAll("[data-close]").forEach((n) =>
      n.addEventListener("click", closeModal)
    );
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
  });
})();
