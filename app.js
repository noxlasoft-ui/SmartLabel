(() => {
  "use strict";

  const MAX_BATCH_LABELS = 500;
  const products = typeof catalogoStellar !== "undefined" && Array.isArray(catalogoStellar) ? catalogoStellar : [];
  const searchInput = document.getElementById("productSearch");
  const resultsBox = document.getElementById("searchResults");
  const batchList = document.getElementById("batchList");
  const labelsContainer = document.getElementById("labelsContainer");
  const printRoot = document.getElementById("printRoot");
  const emptyBatch = document.getElementById("emptyBatch");
  const announcer = document.getElementById("announcer");
  const installDialog = document.getElementById("installDialog");
  const queue = [];
  let matches = [];
  let activeIndex = -1;
  let mode = "price";
  let installPrompt = null;

  const normalize = value => String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");

  const formatPrice = value => Number(value || 0).toFixed(2);
  const announce = message => { announcer.textContent = message; };
  const totalQuantity = () => queue.reduce((total, item) => total + item.qty, 0);

  function showResults(show) {
    resultsBox.hidden = !show;
    searchInput.setAttribute("aria-expanded", String(show));
    if (!show) {
      activeIndex = -1;
      matches = [];
      resultsBox.replaceChildren();
      searchInput.removeAttribute("aria-activedescendant");
    }
  }

  function setActiveResult(index) {
    if (matches.length === 0) return;
    activeIndex = (index + matches.length) % matches.length;
    const options = resultsBox.querySelectorAll('[role="option"]');
    options.forEach((option, optionIndex) => {
      const selected = optionIndex === activeIndex;
      option.setAttribute("aria-selected", String(selected));
      if (selected) {
        searchInput.setAttribute("aria-activedescendant", option.id);
        option.scrollIntoView({ block: "nearest" });
      }
    });
  }

  function renderSearchResults(query) {
    const term = normalize(query.trim());
    resultsBox.replaceChildren();
    matches = [];
    activeIndex = -1;

    if (term.length < 2) {
      showResults(false);
      return;
    }

    matches = products.filter(product =>
      normalize(product.codigo).includes(term) || normalize(product.name).includes(term)
    ).slice(0, 20);

    if (matches.length === 0) {
      const empty = document.createElement("div");
      empty.className = "no-results";
      empty.textContent = "No se encontraron productos.";
      resultsBox.append(empty);
    } else {
      matches.forEach((product, index) => {
        const option = document.createElement("button");
        option.id = `product-option-${index}`;
        option.className = "search-result";
        option.type = "button";
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");

        const details = document.createElement("span");
        const name = document.createElement("span");
        name.className = "result-name";
        name.textContent = product.name;
        const code = document.createElement("span");
        code.className = "result-code";
        code.textContent = `Código ${product.codigo}${product.size ? ` · ${product.size}` : ""}`;
        details.append(name, code);

        const price = document.createElement("span");
        price.className = "result-price";
        price.textContent = `$${formatPrice(product.price)}`;
        option.append(details, price);
        option.addEventListener("mouseenter", () => setActiveResult(index));
        option.addEventListener("click", () => addProduct(product));
        resultsBox.append(option);
      });
    }
    showResults(true);
  }

  function addProduct(product, requestedQuantity = Number(document.getElementById("manualQuantity").value) || 1) {
    const quantity = Number(requestedQuantity);
    if (!product || !product.codigo || !product.name || !Number.isInteger(quantity) || quantity < 1) {
      announce("No se pudo agregar el producto. Revisa el código, la descripción y la cantidad.");
      return false;
    }
    if (totalQuantity() + quantity > MAX_BATCH_LABELS) {
      announce(`El lote admite hasta ${MAX_BATCH_LABELS} etiquetas.`);
      return false;
    }
    queue.push({
      name: String(product.name).toLocaleUpperCase("es"),
      size: String(product.size || "").toLocaleUpperCase("es"),
      code: String(product.codigo),
      price: Number.isFinite(Number(product.price)) ? Number(product.price) : 0,
      qty: quantity
    });
    searchInput.value = "";
    renderSearchResults("");
    render();
    searchInput.focus();
    announce(`${quantity} etiqueta(s) de ${product.name} agregada(s) a la cola.`);
    return true;
  }

  function makeLabel(item) {
    const page = document.createElement("div");
    page.className = "label-page";
    const card = document.createElement("article");
    card.className = "label-card";

    const logo = document.createElement("img");
    logo.className = "label-logo";
    logo.src = "./logo-coisa.png";
    logo.alt = "COISA";
    card.append(logo);

    const name = document.createElement("div");
    name.className = "label-name";
    if (item.name.length > 27) name.classList.add("name-small");
    else if (item.name.length > 17) name.classList.add("name-medium");
    name.textContent = item.name;
    card.append(name);

    if (mode === "barcode") {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("label-barcode");
      card.append(svg);
      try {
        if (typeof window.JsBarcode !== "function") throw new Error("No se cargó el generador de códigos.");
        window.JsBarcode(svg, item.code, {
          format: "CODE128",
          lineColor: "#111318",
          width: 1.35,
          height: 38,
          displayValue: true,
          fontSize: 13,
          fontOptions: "bold",
          margin: 0
        });
      } catch {
        const fallback = document.createElement("span");
        fallback.className = "barcode-text";
        fallback.textContent = `No se pudo generar el código: ${item.code}`;
        card.append(fallback);
      }
    } else {
      if (item.size) {
        const size = document.createElement("div");
        size.className = "label-size";
        size.textContent = `MEDIDA: ${item.size}`;
        card.append(size);
      }
      const divider = document.createElement("div");
      divider.className = "label-divider";
      card.append(divider);
      if (mode === "wall") {
        const code = document.createElement("div");
        code.className = "label-centered-code";
        code.textContent = item.code;
        card.append(code);
      } else {
        const footer = document.createElement("div");
        footer.className = "label-footer";
        const codeBlock = document.createElement("div");
        const caption = document.createElement("div");
        caption.className = "label-code-caption";
        caption.textContent = "CÓDIGO INTERNO";
        const code = document.createElement("div");
        code.className = "label-code";
        code.textContent = item.code;
        code.style.fontSize = item.code.length <= 6 ? "14pt" : item.code.length <= 9 ? "11pt" : item.code.length <= 14 ? "8pt" : "6pt";
        codeBlock.append(caption, code);
        const price = document.createElement("div");
        price.className = "label-price";
        price.textContent = `${formatPrice(item.price)}$`;
        footer.append(codeBlock, price);
        card.append(footer);
      }
    }
    page.append(card);
    return page;
  }

  function render() {
    batchList.replaceChildren();
    labelsContainer.replaceChildren();
    printRoot.replaceChildren();
    emptyBatch.hidden = queue.length > 0;
    batchList.hidden = queue.length === 0;
    document.getElementById("totalLabels").textContent = String(totalQuantity());

    queue.forEach((item, index) => {
      const row = document.createElement("article");
      row.className = "queue-item";
      const controls = document.createElement("div");
      controls.className = "queue-main";

      const nameField = document.createElement("div");
      const nameLabel = document.createElement("label");
      nameLabel.htmlFor = `queue-name-${index}`;
      nameLabel.textContent = "Descripción";
      const nameInput = document.createElement("input");
      nameInput.id = nameLabel.htmlFor;
      nameInput.value = item.name;
      nameInput.maxLength = 100;
      nameInput.addEventListener("change", () => {
        item.name = nameInput.value.trim().toLocaleUpperCase("es") || item.name;
        render();
      });
      nameField.append(nameLabel, nameInput);

      const priceField = document.createElement("div");
      const priceLabel = document.createElement("label");
      priceLabel.htmlFor = `queue-price-${index}`;
      priceLabel.textContent = "Precio ($)";
      const priceInput = document.createElement("input");
      priceInput.id = priceLabel.htmlFor;
      priceInput.type = "number";
      priceInput.min = "0";
      priceInput.step = "0.01";
      priceInput.value = formatPrice(item.price);
      priceInput.addEventListener("change", () => {
        item.price = Math.max(0, Number(priceInput.value) || 0);
        render();
      });
      priceField.append(priceLabel, priceInput);

      const quantity = document.createElement("div");
      quantity.className = "quantity-control";
      const decrease = document.createElement("button");
      decrease.type = "button";
      decrease.textContent = "−";
      decrease.setAttribute("aria-label", `Disminuir cantidad de ${item.name}`);
      decrease.addEventListener("click", () => {
        item.qty = Math.max(1, item.qty - 1);
        render();
      });
      const quantityOutput = document.createElement("output");
      quantityOutput.textContent = String(item.qty);
      const increase = document.createElement("button");
      increase.type = "button";
      increase.textContent = "+";
      increase.setAttribute("aria-label", `Aumentar cantidad de ${item.name}`);
      increase.addEventListener("click", () => {
        if (totalQuantity() >= MAX_BATCH_LABELS) {
          announce(`El lote admite hasta ${MAX_BATCH_LABELS} etiquetas.`);
          return;
        }
        item.qty += 1;
        render();
      });
      quantity.append(decrease, quantityOutput, increase);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-item";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Quitar ${item.name} de la cola`);
      remove.addEventListener("click", () => {
        queue.splice(index, 1);
        render();
        announce(`${item.name} eliminado de la cola.`);
      });
      controls.append(nameField, priceField, quantity, remove);

      const meta = document.createElement("div");
      meta.className = "queue-meta";
      meta.textContent = `${item.size ? `Medida: ${item.size} · ` : ""}Código: ${item.code}`;
      row.append(controls, meta);
      batchList.append(row);

      for (let copy = 0; copy < item.qty; copy += 1) {
        const label = makeLabel(item);
        labelsContainer.append(label);
        printRoot.append(label.cloneNode(true));
      }
    });
  }

  searchInput.addEventListener("input", () => renderSearchResults(searchInput.value));
  searchInput.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" && matches.length) {
      event.preventDefault();
      setActiveResult(activeIndex + 1);
    } else if (event.key === "ArrowUp" && matches.length) {
      event.preventDefault();
      setActiveResult(activeIndex < 0 ? matches.length - 1 : activeIndex - 1);
    } else if (event.key === "Enter" && matches.length) {
      event.preventDefault();
      addProduct(matches[activeIndex < 0 ? 0 : activeIndex]);
    } else if (event.key === "Escape") {
      showResults(false);
      activeIndex = -1;
    }
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".search-field")) showResults(false);
  });

  document.getElementById("manualProductForm").addEventListener("submit", event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const price = Number(data.get("price"));
    const quantity = Number(data.get("quantity"));
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(quantity) || quantity < 1 || quantity > 200) {
      announce("Verifica el precio y la cantidad indicada.");
      return;
    }
    const added = addProduct({
      codigo: String(data.get("code")).trim(),
      name: String(data.get("name")).trim(),
      size: String(data.get("size")).trim(),
      price
    }, quantity);
    if (added) {
      form.reset();
      document.getElementById("manualQuantity").value = "1";
    }
  });

  document.querySelectorAll('input[name="labelMode"]').forEach(input => {
    input.addEventListener("change", () => {
      mode = input.value;
      render();
    });
  });
  document.getElementById("clearBatch").addEventListener("click", () => {
    queue.length = 0;
    render();
    announce("La cola de impresión está vacía.");
  });
  document.getElementById("printBatch").addEventListener("click", () => {
    if (totalQuantity() === 0) {
      announce("Agrega al menos un producto antes de imprimir.");
      return;
    }
    window.print();
  });
  document.getElementById("refreshCatalog").addEventListener("click", () => window.location.reload());

  const status = document.getElementById("catalogStatus");
  if (products.length) {
    status.textContent = `Catálogo listo · ${products.length.toLocaleString("es-CO")} productos`;
  } else {
    status.textContent = "No se pudo cargar el catálogo";
    status.classList.add("status-error");
    announce("No se pudo cargar el catálogo. Comprueba que catalogo_db.js esté disponible.");
  }

  function isInstalled() {
    return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  }

  function showInstallInstructions() {
    const platform = navigator.userAgentData?.platform || navigator.platform || "";
    const browser = navigator.userAgent.toLowerCase();
    let recommendation = "Usa la opción de instalación del menú del navegador. La aplicación es compatible con Chrome, Edge y Safari en macOS reciente.";
    if (/mac/i.test(platform) && /safari/.test(browser) && !/chrome|chromium|edg/.test(browser)) {
      recommendation = "En este Mac, Safari permite instalar el sitio desde Archivo → Añadir al Dock (macOS Sonoma o posterior).";
    } else if (/mac/i.test(platform)) {
      recommendation = "En este Mac, usa el menú de Chrome o Edge para instalar el sitio como aplicación; Safari también ofrece Añadir al Dock en macOS Sonoma o posterior.";
    } else if (/win/i.test(platform)) {
      recommendation = "En Windows, instala desde el icono o el menú de Edge o Chrome. Aparecerá como «Pedidos · COISA HOGAR» con su icono azul.";
    } else if (/linux/i.test(platform)) {
      recommendation = "En Linux, instala desde Chrome, Chromium o Edge. Firefox para escritorio no ofrece instalación PWA nativa.";
    }

    document.getElementById("installRecommendation").textContent = recommendation;
    if (typeof installDialog.showModal === "function") installDialog.showModal();
    else installDialog.setAttribute("open", "");
  }

  function closeInstallInstructions() {
    if (typeof installDialog.close === "function") installDialog.close();
    else installDialog.removeAttribute("open");
  }

  document.getElementById("installApp").addEventListener("click", async () => {
    if (isInstalled()) {
      announce("Pedidos · COISA HOGAR ya está instalada en este equipo.");
      return;
    }
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        announce(choice.outcome === "accepted"
          ? "Pedidos · COISA HOGAR se está instalando."
          : "La instalación no se completó. Puedes seguir las instrucciones del navegador.");
      } catch {
        announce("No se pudo abrir la instalación nativa. Consulta las instrucciones para tu sistema.");
        showInstallInstructions();
      }
      return;
    }
    showInstallInstructions();
  });
  document.getElementById("closeInstallDialog").addEventListener("click", closeInstallInstructions);
  document.getElementById("closeInstallDialogFooter").addEventListener("click", closeInstallInstructions);
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
  });
  window.addEventListener("appinstalled", () => {
    announce("Pedidos · COISA HOGAR quedó instalada en este equipo.");
    document.getElementById("installApp").textContent = "Instalada";
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      status.textContent += " · modo sin instalación";
    });
  }

  render();
})();
