(() => {
  const API_BASE = 'http://localhost:5000';
  const WISHLIST_KEY = 'styleai_wishlist';

  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  const brandSelect = document.getElementById('brand-select');
  const priceRange = document.getElementById('price-range');
  const priceRangeValue = document.getElementById('price-range-value');
  const catalogGrid = document.getElementById('catalog-grid');
  const wishlistCountLabel = document.getElementById('wishlist-count-label');

  const modalOverlay = document.getElementById('detail-modal');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalBrandBadge = document.getElementById('modal-brand-badge');
  const modalProductName = document.getElementById('modal-product-name');
  const modalProductDescription = document.getElementById('modal-product-description');
  const priceMatrixBody = document.getElementById('price-matrix-body');

  // ---------- Wishlist (localStorage) ----------

  function getWishlist() {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveWishlist(ids) {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
  }

  function updateWishlistCounter() {
    const count = getWishlist().length;
    wishlistCountLabel.textContent = `My Saved Items (${count})`;
  }

  function syncWishlist(productId, buttonEl) {
    const ids = getWishlist();
    const index = ids.indexOf(productId);
    const isSaved = index !== -1;

    if (isSaved) {
      ids.splice(index, 1);
    } else {
      ids.push(productId);
    }

    saveWishlist(ids);
    updateWishlistCounter();

    if (buttonEl) {
      applySaveButtonState(buttonEl, !isSaved);
    }
  }

  function applySaveButtonState(buttonEl, isSaved) {
    buttonEl.classList.toggle('is-saved', isSaved);
    buttonEl.textContent = isSaved ? 'Saved ✓' : 'Save';
  }

  // ---------- Catalog rendering ----------

  function formatPrice(value) {
    return `$${Number(value).toFixed(2)}`;
  }

  function createProductCard(product) {
    const card = document.createElement('article');
    card.className = 'product-card';

    const imageBox = document.createElement('div');
    imageBox.className = 'card-image';
    imageBox.textContent = product.name.charAt(0).toUpperCase();

    if (product.image_url) {
      const img = document.createElement('img');
      img.src = product.image_url;
      img.alt = product.name;
      img.addEventListener('error', () => {
        img.remove();
      });
      imageBox.appendChild(img);
    }

    const body = document.createElement('div');
    body.className = 'card-body';

    const badge = document.createElement('span');
    badge.className = 'brand-badge';
    badge.textContent = product.brand;

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = product.name;

    const price = document.createElement('p');
    price.className = 'card-price';
    price.innerHTML =
      product.minPrice != null
        ? `From <strong>${formatPrice(product.minPrice)}</strong>`
        : 'Price unavailable';

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const viewDealsBtn = document.createElement('button');
    viewDealsBtn.type = 'button';
    viewDealsBtn.className = 'btn btn-view-deals';
    viewDealsBtn.textContent = 'View Deals';
    viewDealsBtn.addEventListener('click', () => loadProductMatrix(product.id));

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn btn-save';
    applySaveButtonState(saveBtn, getWishlist().includes(product.id));
    saveBtn.addEventListener('click', () => syncWishlist(product.id, saveBtn));

    actions.append(viewDealsBtn, saveBtn);
    body.append(badge, title, price, actions);
    card.append(imageBox, body);

    return card;
  }

  function renderCatalog(products) {
    catalogGrid.innerHTML = '';

    if (products.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'catalog-empty';
      empty.textContent = 'No products matched your search.';
      catalogGrid.appendChild(empty);
      return;
    }

    products.forEach((product) => {
      catalogGrid.appendChild(createProductCard(product));
    });
  }

  function renderCatalogMessage(message, isError = false) {
    catalogGrid.innerHTML = '';
    const el = document.createElement('p');
    el.className = isError ? 'catalog-error' : 'catalog-placeholder';
    el.textContent = message;
    catalogGrid.appendChild(el);
  }

  // ---------- API: Search ----------

  async function fetchProductMinPrice(productId) {
    try {
      const res = await fetch(`${API_BASE}/api/products/${productId}/listings`);
      if (!res.ok) return null;
      const data = await res.json();
      return data.listings.length > 0 ? data.listings[0].price : null;
    } catch {
      return null;
    }
  }

  async function fetchSearchResults(query, brand, maxPrice) {
    renderCatalogMessage('Searching…');

    try {
      const res = await fetch(`${API_BASE}/api/search?q=${encodeURIComponent(query)}`);

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Search request failed (${res.status})`);
      }

      const products = await res.json();

      const enriched = await Promise.all(
        products.map(async (product) => ({
          ...product,
          minPrice: await fetchProductMinPrice(product.id),
        }))
      );

      const filtered = enriched.filter((product) => {
        const matchesBrand = !brand || product.brand === brand;
        const matchesPrice = product.minPrice == null || product.minPrice <= maxPrice;
        return matchesBrand && matchesPrice;
      });

      renderCatalog(filtered);
    } catch (err) {
      console.error('Search failed:', err);
      renderCatalogMessage('Failed to load results. Is the API server running on port 5000?', true);
    }
  }

  // ---------- API: Product detail / price matrix ----------

  async function loadProductMatrix(productId) {
    priceMatrixBody.innerHTML = '';
    modalProductName.textContent = 'Loading…';
    modalProductDescription.textContent = '';
    modalBrandBadge.textContent = '';
    openModal();

    try {
      const res = await fetch(`${API_BASE}/api/products/${productId}/listings`);

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Request failed (${res.status})`);
      }

      const data = await res.json();
      const { product, listings } = data;

      modalBrandBadge.textContent = product.brand;
      modalProductName.textContent = product.name;
      modalProductDescription.textContent = product.description || '';

      const sortedListings = [...listings].sort((a, b) => a.price - b.price);
      renderPriceMatrix(sortedListings);
    } catch (err) {
      console.error('Failed to load product listings:', err);
      modalProductName.textContent = 'Something went wrong';
      modalProductDescription.textContent = 'Could not load pricing for this product.';
    }
  }

  function renderPriceMatrix(listings) {
    priceMatrixBody.innerHTML = '';

    if (listings.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 3;
      cell.className = 'matrix-empty';
      cell.textContent = 'No store listings available for this product.';
      row.appendChild(cell);
      priceMatrixBody.appendChild(row);
      return;
    }

    listings.forEach((listing, index) => {
      const row = document.createElement('tr');
      if (index === 0) row.classList.add('best-price');

      const storeCell = document.createElement('td');
      storeCell.textContent = listing.store_name;

      const priceCell = document.createElement('td');
      priceCell.className = 'price-cell';
      priceCell.textContent = formatPrice(listing.price);

      const linkCell = document.createElement('td');
      const link = document.createElement('a');
      link.href = listing.product_url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'store-link';
      link.textContent = 'Go to Store';
      linkCell.appendChild(link);

      row.append(storeCell, priceCell, linkCell);
      priceMatrixBody.appendChild(row);
    });
  }

  // ---------- Modal controls ----------

  function openModal() {
    modalOverlay.hidden = false;
  }

  function closeModal() {
    modalOverlay.hidden = true;
  }

  modalCloseBtn.addEventListener('click', closeModal);

  modalOverlay.addEventListener('click', (event) => {
    if (event.target === modalOverlay) closeModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modalOverlay.hidden) closeModal();
  });

  // ---------- Search form wiring ----------

  priceRange.addEventListener('input', () => {
    priceRangeValue.textContent = `$${priceRange.value}`;
  });

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const query = searchInput.value.trim();
    const brand = brandSelect.value;
    const maxPrice = Number(priceRange.value);

    if (!query) return;

    fetchSearchResults(query, brand, maxPrice);
  });

  // ---------- Init ----------

  updateWishlistCounter();
})();
