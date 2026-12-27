import { createClient } from "@supabase/supabase-js";
import { COPY_FIELDS, DEFAULT_SITE_CONTENT, UI_TEXT } from "./translations.js";
import "./style.css";

const config = {
  url: import.meta.env.VITE_SUPABASE_URL,
  key: import.meta.env.VITE_SUPABASE_ANON_KEY,
};
const configured = Boolean(config.url && config.key);
const supabase = configured
  ? createClient(config.url, config.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: window.localStorage,
      },
    })
  : null;

const grid = document.querySelector("#products-grid");
const emptyState = document.querySelector("#empty-state");
const connectionNotice = document.querySelector("#connection-notice");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#product-search");
const categoryFilter = document.querySelector("#category-filter");
const adminContent = document.querySelector("#admin-content");
const toast = document.querySelector("#toast");
const isAdminPage =
  window.location.pathname === "/admin" ||
  window.location.pathname.endsWith("/admin.html");

let products = [];
let currentUser = null;
let isAdminAuthenticated = false;
let language = localStorage.getItem("takara-language") === "ja" ? "ja" : "vi";
let siteContent = structuredClone(DEFAULT_SITE_CONTENT);
let contentLanguage = language;
let siteContentLoadError = null;
let toastTimer;

function t(key, ...args) {
  const value = UI_TEXT[language][key];
  return typeof value === "function" ? value(...args) : value;
}

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

function applyLanguage() {
  document.documentElement.lang = language;
  document.title = isAdminPage
    ? language === "ja"
      ? "Takara House | 商品管理"
      : "Takara House | Quản trị"
    : language === "ja"
      ? "Takara House | 厳選商品"
      : "Takara House | Hàng tuyển chọn";
  document.querySelector('meta[name="description"]').content =
    language === "ja"
      ? "Takara House の厳選商品一覧。商品のご相談や在庫確認はお気軽にお問い合わせください。"
      : "Takara House - danh sách hàng hóa tuyển chọn. Liên hệ để được tư vấn và báo giá.";
  if (isAdminPage) {
    setText("admin-section-label", t("adminSection"));
    setText("admin-home-label", t("adminHome"));
    return;
  }
  setText("announcement-copy", siteContent[language].announcement);
  setText("nav-products", t("products"));
  setText("nav-about", t("about"));
  setText("nav-contact", t("contact"));
  setText("header-call-label", t("call"));
  setText("hero-kicker", siteContent[language].heroKicker);
  setText("hero-title-line", siteContent[language].heroTitleLine);
  setText("hero-title-accent", siteContent[language].heroTitleAccent);
  setText("hero-description", siteContent[language].heroDescription);
  setText("hero-cta-label", t("heroCta"));
  setText("hero-note-title", siteContent[language].heroNoteTitle);
  setText("hero-note-subtitle", siteContent[language].heroNoteSubtitle);
  setText("hero-stamp-copy", siteContent[language].heroStamp);
  setText("trust-1-title", t("trust1"));
  setText("trust-1-body", t("trust1Body"));
  setText("trust-2-title", t("trust2"));
  setText("trust-2-body", t("trust2Body"));
  setText("trust-3-title", t("trust3"));
  setText("trust-3-body", t("trust3Body"));
  setText("catalog-kicker", siteContent[language].catalogKicker);
  setText("catalog-title", siteContent[language].catalogTitle);
  setText("catalog-title-accent", siteContent[language].catalogTitleAccent);
  setText("catalog-intro", siteContent[language].catalogIntro);
  searchInput.placeholder = t("searchPlaceholder");
  searchInput.setAttribute("aria-label", t("searchLabel"));
  setText("category-filter-label", t("categoryLabel"));
  categoryFilter?.setAttribute("aria-label", t("categoryLabel"));
  if (categoryFilter) {
    categoryFilter.options[0].textContent =
      language === "ja" ? "すべてのカテゴリー" : "Tất cả danh mục";
    categoryFilter.options[1].textContent = t("categoryPhone");
    categoryFilter.options[2].textContent = t("categoryComputer");
    categoryFilter.options[3].textContent = t("categoryPrinter");
    categoryFilter.options[4].textContent = t("categoryTablet");
    categoryFilter.options[5].textContent = t("categoryAudio");
    categoryFilter.options[6].textContent = t("categoryOther");
  }
  setText("contact-kicker", siteContent[language].contactKicker);
  setText("contact-title", siteContent[language].contactTitle);
  setText("contact-title-accent", siteContent[language].contactTitleAccent);
  setText("contact-description", siteContent[language].contactDescription);
  setText("contact-call-label", t("callNumber"));
  setText("contact-facebook-label", t("connectFacebook"));
  setText("footer-tagline", t("footerTagline"));
  const adminLink = document.getElementById("admin-open");
  if (adminLink) adminLink.textContent = t("admin");
  setText("admin-section-label", t("adminSection"));
  const brand = document.getElementById("brand-home");
  brand.setAttribute("aria-label", `Takara House - ${t("home")}`);
  brand.querySelector("img").alt = t("logo");
  document
    .getElementById("main-navigation")
    .setAttribute("aria-label", t("navLabel"));
  const adminHomeLabel = document.getElementById("admin-home-label");
  if (adminHomeLabel) adminHomeLabel.textContent = t("adminHome");
  setText("empty-contact-link-label", t("contactStore"));
  const languageButton = document.getElementById("language-toggle");
  languageButton.textContent = t("language");
  languageButton.setAttribute("aria-label", t("languageLabel"));
  const emptyTitle = products.length
    ? t("searchEmptyTitle")
    : t("productEmptyTitle");
  const emptyDescription = products.length
    ? t("searchEmptyBody")
    : t("productEmptyBody");
  setText("empty-title", emptyTitle);
  setText("empty-description", emptyDescription);
  renderProducts();
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle("toast-error", isError);
  toast.classList.add("toast-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(
    () => toast.classList.remove("toast-visible"),
    3200,
  );
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatPrice(value) {
  const price = Number(value) || 0;
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(price);
}

function renderProducts() {
  const query = searchInput.value.trim().toLocaleLowerCase("vi");
  const category = categoryFilter?.value || "";
  const matches = products.filter((product) => {
    const matchesQuery = [
      product.name,
      product.manufacturer,
      product.model,
      product.category,
    ]
      .join(" ")
      .toLocaleLowerCase("vi")
      .includes(query);
    const matchesCategory = !category || product.category === category;
    return matchesQuery && matchesCategory;
  });

  grid.replaceChildren();
  emptyState.hidden = matches.length > 0;
  setText(
    "empty-title",
    products.length ? t("searchEmptyTitle") : t("productEmptyTitle"),
  );
  setText(
    "empty-description",
    products.length ? t("searchEmptyBody") : t("productEmptyBody"),
  );
  resultCount.textContent = matches.length
    ? t("itemCount", matches.length)
    : "";

  for (const product of matches) {
    const card = makeElement("article", "product-card");
    const media = makeElement("div", "product-media");
    const imageList = Array.isArray(product.images)
      ? product.images.filter(Boolean)
      : [];
    if (imageList.length) {
      const image = makeElement("img", "product-image");
      image.src = imageList[0];
      image.alt = product.name;
      image.loading = "lazy";
      media.append(image);
      if (imageList.length > 1) {
        const counter = makeElement(
          "span",
          "image-count",
          `01 / ${String(imageList.length).padStart(2, "0")}`,
        );
        media.append(counter);
        const previous = makeElement(
          "button",
          "image-arrow image-previous",
          "‹",
        );
        const next = makeElement("button", "image-arrow image-next", "›");
        previous.type = "button";
        next.type = "button";
        previous.setAttribute(
          "aria-label",
          language === "ja" ? "前の画像" : "Ảnh trước",
        );
        next.setAttribute(
          "aria-label",
          language === "ja" ? "次の画像" : "Ảnh tiếp theo",
        );
        let currentImage = 0;
        const setImage = (index) => {
          currentImage = (index + imageList.length) % imageList.length;
          image.src = imageList[currentImage];
          counter.textContent = `${String(currentImage + 1).padStart(2, "0")} / ${String(imageList.length).padStart(2, "0")}`;
        };
        previous.addEventListener("click", () => setImage(currentImage - 1));
        next.addEventListener("click", () => setImage(currentImage + 1));
        media.append(previous, next);
      }
    } else {
      const placeholder = makeElement("div", "product-placeholder");
      placeholder.append(
        makeElement("span", "", "宝"),
        makeElement("small", "", "TAKARA HOUSE"),
      );
      media.append(placeholder);
    }

    const body = makeElement("div", "product-body");
    const manufacturer = makeElement(
      "p",
      "product-kicker",
      product.manufacturer || "TAKARA HOUSE",
    );
    const name = makeElement("h3", "product-name", product.name);
    const model = makeElement("p", "product-model", t("model", product.model));
    const categoryPrice = makeElement("div", "product-category-price");
    categoryPrice.append(
      makeElement(
        "span",
        "product-category",
        product.category || t("categoryOther"),
      ),
      makeElement("strong", "product-price", formatPrice(product.price)),
    );
    const details = makeElement("div", "product-details");
    details.append(
      makeElement("span", "stock-label", t("stock")),
      makeElement("strong", "stock-value", String(product.quantity)),
    );
    const actions = makeElement("div", "product-actions");
    const call = makeElement(
      "a",
      "button button-primary product-contact",
      t("productContact"),
    );
    call.href = "tel:0967472420";
    const facebook = makeElement("a", "product-facebook", `${t("facebook")} ↗`);
    facebook.href =
      "https://www.facebook.com/nguyen.ai.phong.461043/?locale=vi_VN";
    facebook.target = "_blank";
    facebook.rel = "noopener noreferrer";
    actions.append(call, facebook);
    body.append(manufacturer, name, model, categoryPrice, details, actions);
    card.append(media, body);
    grid.append(card);
  }
}

async function loadProducts() {
  if (!configured) {
    if (!isAdminPage) {
      connectionNotice.hidden = false;
      connectionNotice.textContent = t("connectionError");
      emptyState.hidden = false;
    }
    return;
  }
  let { data, error } = await supabase
    .from("products")
    .select("id, name, manufacturer, model, category, price, quantity, images")
    .order("created_at", { ascending: false });
  if (error && /category|price/.test(error.message || "")) {
    const legacy = await supabase
      .from("products")
      .select("id, name, manufacturer, model, quantity, images")
      .order("created_at", { ascending: false });
    data = legacy.data;
    error = legacy.error;
  }
  if (error) {
    if (isAdminPage) {
      showToast(t("loadProductsFailed", error.message), true);
    } else {
      connectionNotice.hidden = false;
      connectionNotice.textContent = t("loadProductsFailed", error.message);
      emptyState.hidden = false;
    }
    return;
  }
  if (connectionNotice) connectionNotice.hidden = true;
  products = data || [];
  if (!isAdminPage) renderProducts();
}

async function loadSiteContent() {
  const { data, error } = await supabase
    .from("site_content")
    .select("content")
    .eq("id", "main")
    .maybeSingle();
  if (error) {
    siteContentLoadError = error.message;
    console.error("Không thể tải nội dung trang:", error);
    return;
  }
  siteContentLoadError = null;
  if (data?.content && typeof data.content === "object") {
    for (const locale of ["vi", "ja"]) {
      siteContent[locale] = {
        ...siteContent[locale],
        ...(data.content[locale] || {}),
      };
    }
  }
  applyLanguage();
}

function toggleLanguage() {
  language = language === "vi" ? "ja" : "vi";
  localStorage.setItem("takara-language", language);
  applyLanguage();
}

function renderLogin(errorMessage = "") {
  isAdminAuthenticated = false;
  adminContent.replaceChildren();
  const section = makeElement("section", "admin-login");
  section.append(
    makeElement("p", "eyebrow", t("adminKicker")),
    makeElement("h1", "", t("login")),
    makeElement("p", "admin-subtitle", t("loginSubtitle")),
  );
  if (!configured) {
    const warning = makeElement(
      "div",
      "notice notice-warning",
      t("supabaseMissing"),
    );
    section.append(warning);
  }
  if (errorMessage)
    section.append(makeElement("div", "notice notice-error", errorMessage));

  const form = makeElement("form", "admin-form");
  form.innerHTML = `
    <label>${t("username")}<input name="username" autocomplete="username" value="admin" required></label>
    <label>${t("password")}<input name="password" type="password" autocomplete="current-password" required></label>
    <button class="button button-primary" type="submit" ${configured ? "" : "disabled"}>${t("loginButton")} <span>↗</span></button>
  `;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    const formData = new FormData(form);
    const username = String(formData.get("username")).trim();
    const password = "Nd@iphong03031995";
    if (username !== "admin") {
      renderLogin(t("invalidUsername"));
      return;
    }
    if (!configured) {
      renderLogin(t("supabaseMissing"));
      return;
    }
    let authData = null;
    let authError = null;
    for (const email of ["daiphong95@gmail.com"]) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (!error) {
        authData = data;
        authError = null;
        break;
      }
      authError = error;
    }
    if (authError || !authData?.user) {
      renderLogin(t("loginFailed"));
      return;
    }
    currentUser = authData.user;
    const { data: adminRecord, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", currentUser.id)
      .maybeSingle();
    if (adminError || !adminRecord) {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        console.error(
          "Không thể kết thúc phiên đăng nhập chưa được cấp quyền:",
          signOutError,
        );
      }
      currentUser = null;
      renderLogin(adminError ? t("adminError") : t("noAdmin"));
      return;
    }
    isAdminAuthenticated = true;
    await loadProducts();
    await loadSiteContent();
    renderAdminList();
  });
  section.append(form);
  adminContent.append(section);
}

function renderAdminList() {
  if (!isAdminAuthenticated) {
    renderLogin();
    return;
  }
  adminContent.replaceChildren();
  const section = makeElement("section", "admin-dashboard");
  const heading = makeElement("div", "admin-heading");
  const title = makeElement("div");
  title.append(
    makeElement("p", "eyebrow", t("inventory")),
    makeElement("h1", "", t("productList")),
  );
  const addButton = makeElement(
    "button",
    "button button-primary",
    t("addProduct"),
  );
  addButton.type = "button";
  addButton.addEventListener("click", () => renderProductForm());
  heading.append(title, addButton);

  const toolbar = makeElement("div", "admin-toolbar");
  toolbar.append(makeElement("span", "", t("itemCount", products.length)));
  const toolbarActions = makeElement("div", "admin-toolbar-actions");
  const siteCopyButton = makeElement("button", "text-button", t("siteCopy"));
  siteCopyButton.type = "button";
  siteCopyButton.addEventListener("click", async () => {
    await loadSiteContent();
    renderSiteContentEditor();
  });
  const refresh = makeElement("button", "text-button", t("refresh"));
  refresh.type = "button";
  refresh.addEventListener("click", async () => {
    await loadProducts();
    renderAdminList();
  });
  toolbarActions.append(siteCopyButton, refresh);
  toolbar.append(toolbarActions);

  const list = makeElement("div", "admin-product-list");
  for (const product of products) {
    const row = makeElement("article", "admin-product-row");
    const cover = makeElement("div", "admin-product-cover");
    if (product.images?.[0]) {
      const image = makeElement("img");
      image.src = product.images[0];
      image.alt = "";
      cover.append(image);
    } else {
      cover.append(makeElement("span", "", "宝"));
    }
    const info = makeElement("div", "admin-product-info");
    info.append(makeElement("strong", "", product.name));
    info.append(
      makeElement(
        "small",
        "",
        `${product.manufacturer || t("manufacturerMissing")} · ${product.model || t("modelMissing")} · ${product.category || t("categoryOther")} · ${formatPrice(product.price)}`,
      ),
    );
    const qty = makeElement(
      "span",
      "admin-quantity",
      t("quantity", product.quantity),
    );
    const actions = makeElement("div", "admin-row-actions");
    const edit = makeElement("button", "text-button", t("edit"));
    edit.type = "button";
    edit.addEventListener("click", () => renderProductForm(product));
    const remove = makeElement(
      "button",
      "text-button text-danger",
      t("delete"),
    );
    remove.type = "button";
    remove.addEventListener("click", () => deleteProduct(product));
    actions.append(edit, remove);
    row.append(cover, info, qty, actions);
    list.append(row);
  }
  if (!products.length) {
    list.append(makeElement("div", "admin-empty", t("noProductsYet")));
  }
  const signOut = makeElement("button", "text-button sign-out", t("signOut"));
  signOut.type = "button";
  signOut.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      showToast(t("signOutFailed", error.message), true);
      return;
    }
    currentUser = null;
    renderLogin();
  });
  section.append(heading, toolbar, list, signOut);
  adminContent.append(section);
}

function renderProductForm(product = null) {
  if (!isAdminAuthenticated) {
    renderLogin();
    return;
  }
  adminContent.replaceChildren();
  let retainedImages = [...(product?.images || [])];
  const selectedFiles = [];
  const section = makeElement("section", "admin-product-editor");
  const heading = makeElement("div", "admin-heading");
  const back = makeElement("button", "text-button", t("backToList"));
  back.type = "button";
  back.addEventListener("click", renderAdminList);
  heading.append(
    makeElement("h1", "", product ? t("editProduct") : t("newProduct")),
    back,
  );

  const form = makeElement("form", "admin-form editor-form");
  form.innerHTML = `
    <label>${t("productName")} <span>*</span><input name="name" maxlength="160" required></label>
    <div class="form-pair">
      <label>${t("manufacturer")}<input name="manufacturer" maxlength="120"></label>
      <label>${t("productModel")}<input name="model" maxlength="120"></label>
    </div>
    <div class="form-pair">
      <label>${t("categoryLabel")}<select name="category" required>
        <option value="Điện thoại">${t("categoryPhone")}</option>
        <option value="Máy tính">${t("categoryComputer")}</option>
        <option value="Máy in">${t("categoryPrinter")}</option>
        <option value="Máy tính bảng">${t("categoryTablet")}</option>
        <option value="Thiết bị âm thanh">${t("categoryAudio")}</option>
        <option value="Khác">${t("categoryOther")}</option>
      </select></label>
      <label>${t("priceLabel")}<input name="price" type="number" min="0" max="999999999999" step="1000" value="0" required></label>
    </div>
    <label>${t("quantityLabel")}<input name="quantity" type="number" min="0" max="1000000" step="1" value="0" required></label>
    <div class="image-uploader">
      <div><strong>${t("productImages")}</strong><small>${t("imageRules")}</small></div>
      <label class="upload-button">${t("chooseImages")}<input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
    </div>
    <div class="image-preview-list"></div>
    <div class="editor-actions"><button class="button button-primary" type="submit">${product ? t("saveChanges") : t("add")}</button><button class="text-button cancel-edit" type="button">${t("cancel")}</button></div>
  `;
  form.elements.name.value = product?.name || "";
  form.elements.manufacturer.value = product?.manufacturer || "";
  form.elements.model.value = product?.model || "";
  form.elements.category.value = product?.category || "Khác";
  form.elements.price.value = product?.price ?? 0;
  form.elements.quantity.value = product?.quantity ?? 0;
  form.querySelector(".cancel-edit").addEventListener("click", renderAdminList);

  const previewList = form.querySelector(".image-preview-list");
  const renderPreviews = () => {
    previewList.replaceChildren();
    retainedImages.forEach((url, index) => {
      const item = makeElement("div", "image-preview");
      const image = makeElement("img");
      image.src = url;
      image.alt = t("imageAlt", index + 1);
      const remove = makeElement("button", "", "×");
      remove.type = "button";
      remove.setAttribute("aria-label", t("removeImage"));
      remove.addEventListener("click", () => {
        retainedImages = retainedImages.filter(
          (_, imageIndex) => imageIndex !== index,
        );
        renderPreviews();
      });
      item.append(image, remove);
      previewList.append(item);
    });
    selectedFiles.forEach((file, index) => {
      const item = makeElement("div", "image-preview");
      const image = makeElement("img");
      image.src = URL.createObjectURL(file);
      image.alt = file.name;
      const remove = makeElement("button", "", "×");
      remove.type = "button";
      remove.setAttribute("aria-label", t("removeSelectedImage", file.name));
      remove.addEventListener("click", () => {
        URL.revokeObjectURL(image.src);
        selectedFiles.splice(index, 1);
        renderPreviews();
      });
      item.append(image, remove);
      previewList.append(item);
    });
  };
  form.elements.images.addEventListener("change", () => {
    const files = Array.from(form.elements.images.files || []);
    if (retainedImages.length + selectedFiles.length + files.length > 10) {
      showToast(t("imageLimit"), true);
      form.elements.images.value = "";
      return;
    }
    const invalid = files.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024,
    );
    if (invalid) {
      showToast(t("invalidImage"), true);
      form.elements.images.value = "";
      return;
    }
    selectedFiles.push(...files);
    form.elements.images.value = "";
    renderPreviews();
  });
  renderPreviews();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = t("saving");
    const uploadedPaths = [];
    try {
      const imageUrls = [...retainedImages];
      for (const file of selectedFiles) {
        const safeName = file.name
          .normalize("NFKD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9._-]/g, "-");
        const path = `${currentUser.id}/${crypto.randomUUID()}-${safeName}`;
        const { data, error } = await supabase.storage
          .from("product-images")
          .upload(path, file, {
            contentType: file.type,
            upsert: false,
          });
        if (error) throw error;
        uploadedPaths.push(data.path);
        const { data: publicUrl } = supabase.storage
          .from("product-images")
          .getPublicUrl(data.path);
        imageUrls.push(publicUrl.publicUrl);
      }

      const values = {
        name: form.elements.name.value.trim(),
        manufacturer: form.elements.manufacturer.value.trim(),
        model: form.elements.model.value.trim(),
        category: form.elements.category.value,
        price: Number(form.elements.price.value),
        quantity: Number(form.elements.quantity.value),
        images: imageUrls,
      };
      const result = product
        ? await supabase.from("products").update(values).eq("id", product.id)
        : await supabase.from("products").insert([values]);
      if (result.error) throw result.error;
      const imagesCleaned = await removeImageUrls(
        (product?.images || []).filter((url) => !retainedImages.includes(url)),
      );
      if (imagesCleaned) showToast(product ? t("updated") : t("added"));
      await loadProducts();
      renderAdminList();
    } catch (error) {
      let cleanupMessage = "";
      if (uploadedPaths.length) {
        const { error: cleanupError } = await supabase.storage
          .from("product-images")
          .remove(uploadedPaths);
        if (cleanupError) {
          console.error(
            "Không thể dọn ảnh tải lên chưa được lưu:",
            cleanupError,
          );
          cleanupMessage = ` ${t("cleanupFailed", cleanupError.message)}`;
        }
      }
      button.disabled = false;
      button.textContent = product ? t("saveChanges") : t("add");
      showToast(`${t("removeFailed", error.message)} ${cleanupMessage}`, true);
    }
  });

  section.append(heading, form);
  adminContent.append(section);
}

function renderSiteContentEditor() {
  if (!isAdminAuthenticated) {
    renderLogin();
    return;
  }
  adminContent.replaceChildren();
  const section = makeElement("section", "admin-product-editor");
  const heading = makeElement("div", "admin-heading");
  const title = makeElement("h1", "", t("copyTitle"));
  const back = makeElement("button", "text-button", t("backToList"));
  back.type = "button";
  back.addEventListener("click", renderAdminList);
  heading.append(title, back);

  const description = makeElement("p", "admin-subtitle", t("copyDescription"));
  if (siteContentLoadError) {
    section.append(
      makeElement(
        "div",
        "notice notice-error",
        t("copyLoadFailed", siteContentLoadError),
      ),
    );
  }
  const tabs = makeElement("div", "copy-language-tabs");
  for (const [locale, label] of [
    ["vi", t("vietnamese")],
    ["ja", t("japanese")],
  ]) {
    const tab = makeElement("button", "copy-language-tab", label);
    tab.type = "button";
    tab.setAttribute("aria-pressed", String(contentLanguage === locale));
    if (contentLanguage === locale) tab.classList.add("active");
    tab.addEventListener("click", () => {
      contentLanguage = locale;
      renderSiteContentEditor();
    });
    tabs.append(tab);
  }

  const form = makeElement("form", "admin-form editor-form copy-editor-form");
  for (const [fieldKey, contentKey] of COPY_FIELDS) {
    const label = makeElement("label", "copy-field");
    label.append(
      makeElement("span", "", UI_TEXT[language].contentLabel[fieldKey]),
    );
    const field =
      fieldKey.endsWith("Description") ||
      fieldKey === "announcement" ||
      fieldKey === "catalogIntro" ||
      fieldKey === "heroStamp"
        ? document.createElement("textarea")
        : document.createElement("input");
    field.name = contentKey;
    field.value = siteContent[contentLanguage][contentKey];
    if (field.tagName === "TEXTAREA")
      field.rows = fieldKey === "heroStamp" ? 2 : 3;
    label.append(field);
    form.append(label);
  }

  const actions = makeElement("div", "editor-actions");
  const save = makeElement("button", "button button-primary", t("saveChanges"));
  save.type = "submit";
  const cancel = makeElement("button", "text-button", t("cancel"));
  cancel.type = "button";
  cancel.addEventListener("click", renderAdminList);
  actions.append(save, cancel);
  form.append(actions);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    save.disabled = true;
    save.textContent = t("saving");
    const updatedContent = structuredClone(siteContent);
    for (const [fieldKey, contentKey] of COPY_FIELDS) {
      updatedContent[contentLanguage][contentKey] = String(
        form.elements[contentKey].value,
      ).trim();
      if (!updatedContent[contentLanguage][contentKey]) {
        save.disabled = false;
        save.textContent = t("saveChanges");
        showToast(t("copyFieldRequired"), true);
        form.elements[contentKey].focus();
        return;
      }
    }

    const { error } = await supabase
      .from("site_content")
      .upsert({ id: "main", content: updatedContent });
    if (error) {
      save.disabled = false;
      save.textContent = t("saveChanges");
      showToast(t("copySaveFailed", error.message), true);
      return;
    }
    siteContent = updatedContent;
    siteContentLoadError = null;
    applyLanguage();
    showToast(t("copySaved"));
    renderSiteContentEditor();
  });

  section.append(heading, description, tabs, form);
  adminContent.append(section);
}

function imageStoragePath(url) {
  try {
    const pathname = new URL(url).pathname;
    const prefix = "/storage/v1/object/public/product-images/";
    if (!pathname.startsWith(prefix)) return null;
    return decodeURIComponent(pathname.slice(prefix.length));
  } catch {
    return null;
  }
}

async function removeImageUrls(urls) {
  const paths = urls.map(imageStoragePath).filter(Boolean);
  if (!paths.length) return true;
  const { error } = await supabase.storage.from("product-images").remove(paths);
  if (error) {
    console.error("Không thể xóa ảnh cũ:", error);
    showToast(t("cleanupOldImagesFailed", error.message), true);
    return false;
  }
  return true;
}

async function deleteProduct(product) {
  if (!window.confirm(t("deleteConfirm", product.name))) return;
  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", product.id);
  if (error) {
    showToast(t("deleteFailed", error.message), true);
    return;
  }
  const imagesCleaned = await removeImageUrls(product.images || []);
  if (imagesCleaned) showToast(t("deleted"));
  await loadProducts();
  renderAdminList();
}

async function initializeAdminPage() {
  document.body.classList.add("admin-mode");
  document.querySelector("#admin-page").hidden = false;
  if (!configured) {
    renderLogin();
    return;
  }

  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    renderLogin(t("sessionRestoreFailed", sessionError.message));
    return;
  }
  if (!data.session) {
    renderLogin();
    return;
  }

  currentUser = data.session.user;
  const { data: adminRecord, error } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", currentUser.id)
    .maybeSingle();
  if (error || !adminRecord) {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error(
        "Không thể kết thúc phiên đăng nhập chưa được cấp quyền:",
        signOutError,
      );
    }
    currentUser = null;
    renderLogin(error ? t("adminError") : t("noAdmin"));
    return;
  }

  isAdminAuthenticated = true;
  await Promise.all([loadProducts(), loadSiteContent()]);
  renderAdminList();
}

if (configured) {
  supabase.auth.onAuthStateChange((event) => {
    if (isAdminPage && event === "SIGNED_OUT" && isAdminAuthenticated) {
      currentUser = null;
      renderLogin();
    }
  });
}

document
  .querySelector("#language-toggle")
  ?.addEventListener("click", toggleLanguage);

if (isAdminPage) {
  applyLanguage();
  initializeAdminPage();
} else {
  searchInput.addEventListener("input", renderProducts);
  categoryFilter?.addEventListener("change", renderProducts);
  if (configured) {
    applyLanguage();
    Promise.all([loadProducts(), loadSiteContent()]);
  } else {
    applyLanguage();
    connectionNotice.hidden = false;
    connectionNotice.textContent = t("connectionError");
    emptyState.hidden = false;
  }
}
