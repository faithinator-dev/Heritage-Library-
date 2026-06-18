// --- Global State ---
let state = {
  books: [],
  genres: [],
  activeTab: 'store', // store, borrowed, admin
  filters: {
    search: '',
    genre: 'All Genres',
    page: 1,
    limit: 12,
    sortBy: 'title',
    sortOrder: 'asc'
  },
  readingShelf: JSON.parse(localStorage.getItem('readingShelf')) || [],
  adminFilters: {
    search: '',
    page: 1,
    limit: 8
  }
};

const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:3000/api' : '/api';

// --- Three.js 3D Detail Book Viewer State ---
let bookScene, bookCamera, bookRenderer, bookMesh, bookControls, bookAnimationFrameId;

// --- Three.js Hero Background State ---
let heroScene, heroCamera, heroRenderer, heroParticles, heroBooks = [], heroAnimationFrameId;

// --- Chart.js Instances ---
let genreChartInstance = null;
let statusChartInstance = null;

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  initApp();
  initHeroThreeD();
});

function initApp() {
  // Navigation Event Listeners
  setupNavigation();

  // Search & Filter Listeners
  setupFilters();

  // Admin Listeners
  setupAdmin();

  // Load Initial Data
  loadGenres();
  fetchBooks();
  
  // Initialize Theme
  initTheme();
}

// --- Theme Management ---
function initTheme() {
  const toggleBtn = document.getElementById('theme-toggle');
  
  // Check local storage or system preferences
  if (localStorage.getItem('theme') === 'light') {
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.add('dark');
  }

  toggleBtn.addEventListener('click', () => {
    if (document.documentElement.classList.contains('dark')) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    }
  });
}

// --- Navigation ---
function setupNavigation() {
  const tabs = {
    'nav-store': 'store',
    'nav-borrowed': 'borrowed',
    'nav-admin': 'admin',
    'mobile-nav-store': 'store',
    'mobile-nav-borrowed': 'borrowed',
    'mobile-nav-admin': 'admin',
    'go-to-store-btn': 'store',
    'success-close-btn': 'borrowed'
  };

  Object.entries(tabs).forEach(([btnId, tabName]) => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.addEventListener('click', () => {
        switchTab(tabName);
        // Close mobile menu if open
        closeMobileMenu();
      });
    }
  });

  // Mobile Menu Toggles
  const menuToggle = document.getElementById('mobile-menu-toggle');
  const menuClose = document.getElementById('mobile-menu-close');
  const mobileMenu = document.getElementById('mobile-menu');

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', () => {
      mobileMenu.classList.remove('pointer-events-none', 'opacity-0');
      mobileMenu.firstElementChild.classList.remove('translate-x-full');
    });
  }

  if (menuClose && mobileMenu) {
    menuClose.addEventListener('click', closeMobileMenu);
    mobileMenu.addEventListener('click', (e) => {
      if (e.target === mobileMenu) closeMobileMenu();
    });
  }
}

function closeMobileMenu() {
  const mobileMenu = document.getElementById('mobile-menu');
  if (mobileMenu) {
    mobileMenu.classList.add('pointer-events-none', 'opacity-0');
    mobileMenu.firstElementChild.classList.add('translate-x-full');
  }
}

function switchTab(tabName) {
  state.activeTab = tabName;
  
  // Hide all sections
  document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('hidden'));
  
  // Show active section
  document.getElementById(`view-${tabName}`).classList.remove('hidden');

  // Update nav button styles
  const navIds = ['nav-store', 'nav-borrowed', 'nav-admin'];
  navIds.forEach(id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    
    const isActive = id === `nav-${tabName}`;
    if (isActive) {
      btn.className = "px-4 py-2 rounded-lg text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/50 transition-colors font-medium";
    } else {
      btn.className = "px-4 py-2 rounded-lg text-slate-600 hover:text-brand-600 dark:text-slate-300 dark:hover:text-brand-400 transition-colors font-medium";
    }
  });

  // Load tab specific details
  if (tabName === 'store') {
    fetchBooks();
  } else if (tabName === 'borrowed') {
    renderBorrowedShelf();
  } else if (tabName === 'admin') {
    loadAdminDashboard();
  }
}

// --- Loading Overlay Controller ---
function toggleLoading(show, title = "Loading Fidel's Library...", desc = "Sorting 1,008 books from the archives") {
  const overlay = document.getElementById('loading-overlay');
  if (!overlay) return;
  
  document.getElementById('loading-title').innerText = title;
  document.getElementById('loading-desc').innerText = desc;

  if (show) {
    overlay.classList.add('opacity-100');
    overlay.classList.remove('pointer-events-none');
  } else {
    overlay.classList.remove('opacity-100');
    overlay.classList.add('pointer-events-none');
  }
}

// --- Data Fetching ---
async function fetchBooks() {
  toggleLoading(true, "Browsing catalog...", "Searching pages in the central stack");
  
  const { search, genre, page, limit, sortBy, sortOrder } = state.filters;
  const url = `${API_BASE}/books?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}&genre=${encodeURIComponent(genre)}&sortBy=${sortBy}&sortOrder=${sortOrder}`;

  try {
    const response = await fetch(url);
    const data = await response.json();
    
    state.books = data.books;
    
    // Update live total count in hero
    const resultsText = document.getElementById('results-count');
    if (resultsText) resultsText.innerText = `${data.totalBooks} Book${data.totalBooks === 1 ? '' : 's'}`;

    renderBooksGrid();
    renderPagination(data.totalPages, data.currentPage);
  } catch (err) {
    console.error('Failed to fetch books:', err);
    showToast('Failed to load books. Please check server connection.', 'error');
    renderEmptyState(true); // display Fidel Error mascot
  } finally {
    setTimeout(() => toggleLoading(false), 400); // smooth release
  }
}

async function loadGenres() {
  try {
    const res = await fetch(`${API_BASE}/genres`);
    const data = await res.json();
    state.genres = data;
    
    renderGenreFilters();
    
    // Populate admin add/edit select box
    const adminGenreSelect = document.getElementById('admin-form-genre');
    if (adminGenreSelect) {
      adminGenreSelect.innerHTML = data
        .filter(g => g !== 'All Genres')
        .map(g => `<option value="${g}">${g}</option>`)
        .join('');
    }
  } catch (err) {
    console.error('Failed to load genres:', err);
  }
}

// --- Filters Setup ---
function setupFilters() {
  // Search bar input with debounce
  const searchInput = document.getElementById('store-search');
  let searchTimeout;
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        state.filters.search = e.target.value;
        state.filters.page = 1; // reset page
        fetchBooks();
      }, 400); // 400ms debounce
    });
  }

  // Sorting
  const sortSelect = document.getElementById('sort-selector');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      const [sortBy, sortOrder] = e.target.value.split(':');
      state.filters.sortBy = sortBy;
      state.filters.sortOrder = sortOrder;
      state.filters.page = 1;
      fetchBooks();
    });
  }

  // Reset Button
  const resetBtn = document.getElementById('clear-filters');
  const emptyResetBtn = document.getElementById('empty-state-reset');
  const resetFunc = () => {
    if (searchInput) searchInput.value = '';
    state.filters = {
      search: '',
      genre: 'All Genres',
      page: 1,
      limit: 12,
      sortBy: 'title',
      sortOrder: 'asc'
    };
    
    // reset Sort Dropdown
    if (sortSelect) sortSelect.value = 'title:asc';

    fetchBooks();
  };

  if (resetBtn) resetBtn.addEventListener('click', resetFunc);
  if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetFunc);
}

function renderGenreFilters() {
  const container = document.getElementById('genres-container');
  if (!container) return;

  container.innerHTML = state.genres.map(genre => {
    const isSelected = state.filters.genre === genre;
    const activeClass = isSelected 
      ? "bg-brand-600 text-white font-bold" 
      : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300";
    
    return `
      <button class="genre-filter-btn text-left px-3 py-1.5 lg:px-4 lg:py-2.5 rounded-xl text-xs font-medium transition-all ${activeClass}">
        ${genre === 'All Genres' ? '<i class="fa-solid fa-list mr-2"></i>' : '<i class="fa-solid fa-folder-open mr-2 text-slate-400"></i>'}${genre}
      </button>
    `;
  }).join('');

  // Add click listeners to dynamic buttons
  container.querySelectorAll('.genre-filter-btn').forEach((btn, index) => {
    btn.addEventListener('click', () => {
      state.filters.genre = state.genres[index];
      state.filters.page = 1;
      renderGenreFilters(); // update highlighting
      fetchBooks();
    });
  });
}

// --- Book Grid Rendering ---
function renderBooksGrid() {
  const grid = document.getElementById('books-grid');
  const emptyState = document.getElementById('empty-state');
  if (!grid) return;

  if (state.books.length === 0) {
    grid.innerHTML = '';
    grid.classList.add('hidden');
    if (emptyState) {
      emptyState.classList.remove('hidden');
      emptyState.classList.add('flex');
    }
    return;
  }

  if (emptyState) {
    emptyState.classList.add('hidden');
    emptyState.classList.remove('flex');
  }
  grid.classList.remove('hidden');

  grid.innerHTML = state.books.map(book => {
    const stars = generateStarRating(book.rating);
    const gradStart = book.coverColor[0];
    const gradEnd = book.coverColor[1];

    return `
      <div class="glow-card group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col h-full cursor-pointer" onclick="openDetailsModal(${book.id})">
        
        <!-- Book Cover Preview -->
        <div class="h-48 relative overflow-hidden flex items-center justify-center p-6 bg-slate-100 dark:bg-slate-950/40">
          <div class="absolute inset-0 bg-gradient-to-br from-slate-200/50 to-slate-300/20 dark:from-slate-800/20 dark:to-slate-950/40 opacity-40 z-0"></div>
          
          <!-- Miniature Dynamic Cover -->
          <div class="w-24 h-36 rounded shadow-lg flex flex-col justify-between p-2.5 text-white transform group-hover:scale-105 transition-transform duration-300 relative z-10 border border-white/10" style="background: linear-gradient(135deg, ${gradStart}, ${gradEnd})">
            <div>
              <span class="text-[8px] font-black tracking-tight line-clamp-3 leading-none">${book.title.toUpperCase()}</span>
              <span class="text-[5px] block opacity-85 mt-1 font-semibold">${book.author}</span>
            </div>
            <div class="flex justify-between items-center mt-auto">
              <span class="text-[5px] font-bold opacity-60">${book.genre}</span>
              <i class="fa-solid fa-bookmark text-[7px] text-white/50"></i>
            </div>
          </div>
        </div>

        <!-- Book Card Body -->
        <div class="p-5 flex flex-col flex-1 gap-2.5">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-brand-600 dark:text-brand-400 uppercase tracking-wider">${book.genre}</span>
            <span class="text-[10px] text-slate-400 font-semibold"><i class="fa-solid fa-clock mr-1"></i>${book.year}</span>
          </div>

          <div class="flex flex-col gap-0.5">
            <h3 class="font-extrabold text-base tracking-tight line-clamp-1 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">${book.title}</h3>
            <span class="text-xs text-slate-400 font-medium">by ${book.author}</span>
          </div>

          <div class="flex items-center gap-1 mt-1">
            <div class="flex text-yellow-400 text-[10px]">
              ${stars}
            </div>
            <span class="text-[10px] text-slate-500 font-bold ml-1">${book.rating}</span>
          </div>

          <!-- Card Footer Read Badge -->
          <div class="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80 mt-auto">
            <span class="text-[10px] text-slate-400 font-semibold"><i class="fa-solid fa-book-open mr-1"></i>Free Reading</span>
            <span class="px-2.5 py-1 bg-brand-50 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400 rounded-lg text-[10px] font-extrabold flex items-center gap-1"><i class="fa-solid fa-circle-check text-[8px]"></i>Available</span>
          </div>
        </div>

      </div>
    `;
  }).join('');
}

function generateStarRating(rating) {
  const fullStars = Math.floor(rating);
  const halfStar = rating % 1 >= 0.5 ? 1 : 0;
  const emptyStars = 5 - fullStars - halfStar;
  
  let html = '';
  for (let i = 0; i < fullStars; i++) html += '<i class="fa-solid fa-star"></i>';
  if (halfStar) html += '<i class="fa-solid fa-star-half-stroke"></i>';
  for (let i = 0; i < emptyStars; i++) html += '<i class="fa-regular fa-star"></i>';
  return html;
}

function renderEmptyState(isError = false) {
  const grid = document.getElementById('books-grid');
  const emptyState = document.getElementById('empty-state');
  if (!grid || !emptyState) return;

  grid.innerHTML = '';
  grid.classList.add('hidden');
  emptyState.classList.remove('hidden');
  emptyState.classList.add('flex');

  const img = document.getElementById('empty-state-img');
  const title = emptyState.querySelector('h3');
  const desc = emptyState.querySelector('p');

  if (isError) {
    if (img) img.src = "assets/mascot_error.png";
    title.innerText = "Connection Issue";
    desc.innerText = "Fidel dropped the catalog index connection. Please check that your Express server is running and try again.";
  } else {
    if (img) img.src = "assets/mascot_oops.png";
    title.innerText = "Oh No! No Books Found";
    desc.innerText = "Fidel looked through all 1,000+ shelves and couldn't find matches. Try adjusting your search query or reset the filters.";
  }
}

// --- Pagination Rendering ---
function renderPagination(totalPages, currentPage) {
  const prevBtn = document.getElementById('pagination-prev');
  const nextBtn = document.getElementById('pagination-next');
  const pagesContainer = document.getElementById('pagination-pages');
  if (!pagesContainer) return;

  pagesContainer.innerHTML = '';
  
  if (totalPages <= 1) {
    if (prevBtn) prevBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;
    return;
  }

  if (prevBtn) {
    prevBtn.disabled = currentPage === 1;
    // Remove old listeners by replacing button node
    const newPrev = prevBtn.cloneNode(true);
    prevBtn.parentNode.replaceChild(newPrev, prevBtn);
    newPrev.addEventListener('click', () => {
      state.filters.page--;
      fetchBooks();
    });
  }

  if (nextBtn) {
    nextBtn.disabled = currentPage === totalPages;
    const newNext = nextBtn.cloneNode(true);
    nextBtn.parentNode.replaceChild(newNext, nextBtn);
    newNext.addEventListener('click', () => {
      state.filters.page++;
      fetchBooks();
    });
  }

  // Generate page numbers
  const maxPagesToShow = 5;
  let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
  let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);

  if (endPage - startPage + 1 < maxPagesToShow) {
    startPage = Math.max(1, endPage - maxPagesToShow + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    const isSelected = i === currentPage;
    const btn = document.createElement('button');
    btn.className = isSelected 
      ? "w-8 h-8 rounded-lg bg-brand-600 text-white font-bold text-center" 
      : "w-8 h-8 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-center";
    btn.innerText = i;
    btn.addEventListener('click', () => {
      state.filters.page = i;
      fetchBooks();
    });
    pagesContainer.appendChild(btn);
  }
}

// --- Details Modal & 3D Three.js Book Visualizer ---
function openDetailsModal(bookId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book) return;

  // Set modal text
  document.getElementById('modal-genre').innerText = book.genre;
  document.getElementById('modal-title').innerText = book.title;
  document.getElementById('modal-author').innerText = `by ${book.author}`;
  document.getElementById('modal-rating').innerText = book.rating;
  document.getElementById('modal-reviews').innerText = `(${book.reviews} reviews)`;
  document.getElementById('modal-pages').innerText = book.pages;
  document.getElementById('modal-year').innerText = book.year;
  document.getElementById('modal-synopsis').innerText = book.synopsis;

  // Setup dynamic read listener
  const readBtn = document.getElementById('modal-read-btn');
  const newRead = readBtn.cloneNode(true);
  readBtn.parentNode.replaceChild(newRead, readBtn);

  newRead.addEventListener('click', () => {
    addToShelf(book);
    closeDetailsModal();
  });

  // Open modal UI
  const modal = document.getElementById('details-modal');
  modal.classList.add('modal-active');

  // Trigger 3D Rendering of the specific book cover
  setupThreeDBook(book);
}

function closeDetailsModal() {
  const modal = document.getElementById('details-modal');
  modal.classList.remove('modal-active');
  
  // Stop Three.js rendering animation loop
  if (bookAnimationFrameId) {
    cancelAnimationFrame(bookAnimationFrameId);
  }
}

document.getElementById('modal-close').addEventListener('click', closeDetailsModal);
document.getElementById('details-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('details-modal')) closeDetailsModal();
});

// --- Three.js Dynamic Book Renderer ---
function drawCanvasTexture(book) {
  const canvas = document.getElementById('texture-canvas');
  const ctx = canvas.getContext('2d');
  
  // Paint Background Gradient
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, book.coverColor[0]);
  grad.addColorStop(1, book.coverColor[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Border frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

  // Write Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Outfit';
  ctx.textAlign = 'center';
  
  // Word wrap title
  const words = book.title.toUpperCase().split(' ');
  let line = '';
  let y = 80;
  const maxWidth = 240;
  const lineHeight = 28;

  for (let n = 0; n < words.length; n++) {
    let testLine = line + words[n] + ' ';
    let metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line, canvas.width / 2, y);
      line = words[n] + ' ';
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, canvas.width / 2, y);

  // Write Author
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = '500 13px Outfit';
  ctx.fillText(book.author, canvas.width / 2, y + 50);

  // Write Genre / Bottom text
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.font = '600 10px Outfit';
  ctx.fillText(book.genre.toUpperCase(), canvas.width / 2, canvas.height - 40);

  return canvas;
}

function setupThreeDBook(book) {
  const container = document.getElementById('canvas-3d-container');
  container.innerHTML = ''; // Clear old canvas

  // Generate canvas texture
  const coverCanvas = drawCanvasTexture(book);
  const coverTex = new THREE.CanvasTexture(coverCanvas);

  // Scene setup
  bookScene = new THREE.Scene();

  // Camera setup
  bookCamera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
  bookCamera.position.set(0, 0, 7.5);

  // Renderer setup
  bookRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  bookRenderer.setSize(container.clientWidth, container.clientHeight);
  bookRenderer.setPixelRatio(window.devicePixelRatio);
  bookRenderer.shadowMap.enabled = true;
  container.appendChild(bookRenderer.domElement);

  // OrbitControls
  bookControls = new THREE.OrbitControls(bookCamera, bookRenderer.domElement);
  bookControls.enableDamping = true;
  bookControls.dampingFactor = 0.05;
  bookControls.maxPolarAngle = Math.PI / 1.5;
  bookControls.minDistance = 3.5;
  bookControls.maxDistance = 12;

  // Lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
  bookScene.add(ambientLight);

  const keyLight = new THREE.PointLight(0xffffff, 0.95);
  keyLight.position.set(5, 5, 5);
  bookScene.add(keyLight);

  const fillLight = new THREE.PointLight(0x7c3aed, 0.4); // soft brand fill
  fillLight.position.set(-5, -3, 3);
  bookScene.add(fillLight);

  // Book materials mapping (Box geometry has 6 sides: right, left, top, bottom, front, back)
  // 3D Model: W=2.8, H=4.0, D=0.65
  const width = 2.8;
  const height = 4.0;
  const depth = 0.65;
  const geometry = new THREE.BoxGeometry(width, height, depth);

  // Create Spine texture using Canvas
  const spineCanvas = document.createElement('canvas');
  spineCanvas.width = 100;
  spineCanvas.height = 400;
  const sCtx = spineCanvas.getContext('2d');
  const sGrad = sCtx.createLinearGradient(0, 0, spineCanvas.width, 0);
  sGrad.addColorStop(0, book.coverColor[0]);
  sGrad.addColorStop(1, book.coverColor[1]);
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, spineCanvas.width, spineCanvas.height);
  
  // Spine Title rotation
  sCtx.fillStyle = '#ffffff';
  sCtx.font = 'bold 15px Outfit';
  sCtx.translate(50, 200);
  sCtx.rotate(-Math.PI / 2);
  sCtx.textAlign = 'center';
  sCtx.fillText(book.title.substring(0, 24).toUpperCase(), 0, 0);
  const spineTex = new THREE.CanvasTexture(spineCanvas);

  // Pages texture (cream edges)
  const pagesCanvas = document.createElement('canvas');
  pagesCanvas.width = 128;
  pagesCanvas.height = 128;
  const pCtx = pagesCanvas.getContext('2d');
  pCtx.fillStyle = '#fefae0';
  pCtx.fillRect(0, 0, 128, 128);
  pCtx.fillStyle = '#e9d8a6';
  // simulate lines
  for (let y = 4; y < 128; y += 4) {
    pCtx.fillRect(0, y, 128, 1);
  }
  const pagesTex = new THREE.CanvasTexture(pagesCanvas);

  const materials = [
    new THREE.MeshLambertMaterial({ map: pagesTex }), // Right (pages)
    new THREE.MeshLambertMaterial({ map: spineTex }), // Left (spine)
    new THREE.MeshLambertMaterial({ map: pagesTex }), // Top (pages)
    new THREE.MeshLambertMaterial({ map: pagesTex }), // Bottom (pages)
    new THREE.MeshLambertMaterial({ map: coverTex }), // Front (cover)
    new THREE.MeshLambertMaterial({ map: coverTex })  // Back (cover duplicate)
  ];

  bookMesh = new THREE.Mesh(geometry, materials);
  bookMesh.castShadow = true;
  bookScene.add(bookMesh);

  // Animation Loop
  let hoverTime = 0;
  const animate = () => {
    bookAnimationFrameId = requestAnimationFrame(animate);
    
    // Auto rotation if user is not active
    if (!bookControls.state == -1) {
      bookMesh.rotation.y = Math.sin(hoverTime) * 0.25;
      bookMesh.rotation.x = 0.1 + Math.sin(hoverTime * 0.5) * 0.05;
      hoverTime += 0.008;
    } else {
      bookControls.update();
    }
    
    bookRenderer.render(bookScene, bookCamera);
  };
  animate();

  // Handle Resize
  window.addEventListener('resize', () => {
    if (bookCamera && bookRenderer && container) {
      bookCamera.aspect = container.clientWidth / container.clientHeight;
      bookCamera.updateProjectionMatrix();
      bookRenderer.setSize(container.clientWidth, container.clientHeight);
    }
  });
}

// --- Three.js Hero Canvas Background ---
function initHeroThreeD() {
  const container = document.getElementById('hero-3d-canvas');
  if (!container) return;

  heroScene = new THREE.Scene();
  
  heroCamera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 100);
  heroCamera.position.z = 12;

  heroRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  heroRenderer.setSize(container.clientWidth, container.clientHeight);
  heroRenderer.setPixelRatio(window.devicePixelRatio);
  container.appendChild(heroRenderer.domElement);

  // Generate particles (floating pages/stars)
  const particleCount = 100;
  const particleGeo = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount * 3; i += 3) {
    particlePositions[i] = (Math.random() - 0.5) * 30; // X
    particlePositions[i+1] = (Math.random() - 0.5) * 15; // Y
    particlePositions[i+2] = (Math.random() - 0.5) * 10; // Z
  }

  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0x8b5cf6,
    size: 0.15,
    transparent: true,
    opacity: 0.4
  });

  heroParticles = new THREE.Points(particleGeo, particleMat);
  heroScene.add(heroParticles);

  // Generate a few floating 3D Book meshes in background
  const colors = [0x8b5cf6, 0x3b82f6, 0xec4899];
  for (let i = 0; i < 6; i++) {
    const bookGeo = new THREE.BoxGeometry(1.2, 1.8, 0.25);
    const bookMat = new THREE.MeshBasicMaterial({
      color: colors[i % colors.length],
      wireframe: true,
      transparent: true,
      opacity: 0.2
    });
    const mesh = new THREE.Mesh(bookGeo, bookMat);
    mesh.position.set(
      (Math.random() - 0.5) * 20 + 5, // cluster towards right side
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 8
    );
    // Random rotation speed
    mesh.userData = {
      rotX: (Math.random() - 0.5) * 0.005,
      rotY: (Math.random() - 0.5) * 0.005,
      driftY: (Math.random() - 0.5) * 0.002
    };
    heroScene.add(mesh);
    heroBooks.push(mesh);
  }

  // Lights
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(0, 0, 10);
  heroScene.add(light);

  const animate = () => {
    heroAnimationFrameId = requestAnimationFrame(animate);

    // Rotate particles
    heroParticles.rotation.y += 0.0003;
    heroParticles.rotation.x += 0.0001;

    // Rotate and drift books
    heroBooks.forEach(b => {
      b.rotation.x += b.userData.rotX;
      b.rotation.y += b.userData.rotY;
      b.position.y += Math.sin(Date.now() * 0.001 + b.position.x) * b.userData.driftY;
    });

    heroRenderer.render(heroScene, heroCamera);
  };
  animate();

  // Handle Resize
  window.addEventListener('resize', () => {
    if (heroCamera && heroRenderer && container) {
      heroCamera.aspect = container.clientWidth / container.clientHeight;
      heroCamera.updateProjectionMatrix();
      heroRenderer.setSize(container.clientWidth, container.clientHeight);
    }
  });
}

// --- Cart Drawer Manager ---
// --- Reading Shelf Management ---
function addToShelf(book) {
  const exists = state.readingShelf.some(item => item.id === book.id);
  if (!exists) {
    state.readingShelf.push(book);
    localStorage.setItem('readingShelf', JSON.stringify(state.readingShelf));
    showToast(`"${book.title}" added to your shelf!`);
  } else {
    showToast(`"${book.title}" is already on your shelf!`, 'info');
  }
  
  // Open preview link in a new window/tab
  if (book.previewLink) {
    window.open(book.previewLink, '_blank');
  }

  // Refresh shelf if active tab
  if (state.activeTab === 'borrowed') {
    renderBorrowedShelf();
  }
}

function openBookReader(index) {
  const book = state.readingShelf[index];
  if (book && book.previewLink) {
    window.open(book.previewLink, '_blank');
  }
}

function removeFromShelf(index) {
  const book = state.readingShelf[index];
  state.readingShelf.splice(index, 1);
  localStorage.setItem('readingShelf', JSON.stringify(state.readingShelf));
  renderBorrowedShelf();
  showToast(`Removed "${book.title}" from your shelf.`, 'info');
}

// --- My shelf / Borrowed Shelf Renderer ---
function renderBorrowedShelf() {
  const grid = document.getElementById('borrowed-grid');
  const emptyState = document.getElementById('empty-shelf-state');
  if (!grid || !emptyState) return;

  if (state.readingShelf.length === 0) {
    grid.innerHTML = '';
    emptyState.classList.remove('hidden');
    emptyState.classList.add('flex');
    return;
  }

  emptyState.classList.add('hidden');
  emptyState.classList.remove('flex');

  grid.innerHTML = state.readingShelf.map((book, index) => {
    return `
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow relative">
        <div class="flex gap-4">
          <div class="w-14 h-20 rounded shadow flex-shrink-0 flex flex-col justify-between p-2 text-white border border-white/5" style="background: linear-gradient(135deg, ${book.coverColor[0]}, ${book.coverColor[1]})">
            <span class="text-[6px] font-black line-clamp-3 leading-none">${book.title.toUpperCase()}</span>
            <span class="text-[4px] opacity-75">${book.author}</span>
          </div>
          <div class="flex-1 min-w-0">
            <h3 class="font-extrabold text-sm tracking-tight text-slate-900 dark:text-slate-50 truncate">${book.title}</h3>
            <span class="text-xs text-slate-400 block font-medium mb-1">by ${book.author}</span>
            <span class="text-[9px] px-2 py-0.5 rounded font-black uppercase bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              Free Book
            </span>
          </div>
        </div>

        <div class="border-t border-slate-100 dark:border-slate-800/80 pt-3 flex flex-col gap-2">
          <button onclick="openBookReader(${index})" class="w-full py-2 px-3 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 shadow-md shadow-brand-500/10">
            <i class="fa-solid fa-book-open-reader"></i>Start Reading
          </button>
          <button onclick="removeFromShelf(${index})" class="w-full py-2 px-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-250 dark:hover:bg-slate-750 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5">
            <i class="fa-regular fa-trash-can"></i>Remove from Shelf
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// --- Librarian Panel (Admin Dashboard) ---
async function loadAdminDashboard() {
  toggleLoading(true, "Generating reports...", "Fidel is compiling catalog metrics");

  try {
    // Fetch stats
    const res = await fetch(`${API_BASE}/stats`);
    const stats = await res.json();

    // Animate stats numbers
    animateNumber('stat-total-books', 0, stats.totalBooks, 800);
    animateNumber('stat-borrowed-books', 0, stats.totalReviews || 0, 800);
    
    const avgRatingEl = document.getElementById('stat-avg-rating');
    if (avgRatingEl) avgRatingEl.innerText = stats.avgRating.toFixed(2);

    const activeGenres = stats.genreCounts ? Object.keys(stats.genreCounts).length : 0;
    animateNumber('stat-avail-ratio', 0, activeGenres, 800);

    // Populate charts
    renderAdminCharts(stats);

    // Load CRUD List
    loadAdminCRUDList();

  } catch (err) {
    console.error('Failed to load admin stats:', err);
    showToast('Failed to load librarian panel stats.', 'error');
  } finally {
    toggleLoading(false);
  }
}

// Count up animation
function animateNumber(id, start, end, duration, suffix = '') {
  const obj = document.getElementById(id);
  if (!obj) return;
  
  if (start === end) {
    obj.innerText = end + suffix;
    return;
  }
  
  const range = end - start;
  let current = start;
  const increment = end > start ? 1 : -1;
  const stepTime = Math.abs(Math.floor(duration / range));
  
  const timer = setInterval(() => {
    current += increment;
    obj.innerText = current + suffix;
    if (current === end) {
      clearInterval(timer);
    }
  }, Math.max(stepTime, 8)); // lock minimum interval
}

function renderAdminCharts(stats) {
  // 1. Genre Bar Chart
  const genreCanvas = document.getElementById('chart-genre-distribution');
  if (genreCanvas) {
    const labels = Object.keys(stats.genreCounts);
    const data = Object.values(stats.genreCounts);

    if (genreChartInstance) genreChartInstance.destroy();
    
    genreChartInstance = new Chart(genreCanvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Books in Genre',
          data: data,
          backgroundColor: 'rgba(124, 58, 237, 0.7)',
          borderColor: 'rgb(124, 58, 237)',
          borderWidth: 1.5,
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0 }
          }
        }
      }
    });
  }
}

// --- Admin CRUD Panel Management ---
function setupAdmin() {
  const addBtn = document.getElementById('admin-add-book-btn');
  const modalClose = document.getElementById('admin-modal-close');
  const adminModal = document.getElementById('admin-book-modal');
  const adminForm = document.getElementById('admin-book-form');
  
  if (addBtn && adminModal) {
    addBtn.addEventListener('click', () => {
      document.getElementById('admin-modal-title').innerText = "Add New Book to Inventory";
      adminForm.reset();
      document.getElementById('admin-book-id').value = '';
      adminModal.classList.add('modal-active');
    });
  }

  if (modalClose && adminModal) {
    modalClose.addEventListener('click', () => {
      adminModal.classList.remove('modal-active');
    });
  }

  if (adminForm) {
    adminForm.addEventListener('submit', handleAdminSubmit);
  }

  // Admin list search
  const adminSearch = document.getElementById('admin-search');
  let searchTimeout;
  if (adminSearch) {
    adminSearch.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        state.adminFilters.search = e.target.value;
        state.adminFilters.page = 1;
        loadAdminCRUDList();
      }, 300);
    });
  }
}

async function loadAdminCRUDList() {
  const { search, page, limit } = state.adminFilters;
  const listContainer = document.getElementById('admin-books-list');
  if (!listContainer) return;

  listContainer.innerHTML = '<tr><td colspan="7" class="p-8 text-center text-slate-400">Loading catalog items...</td></tr>';

  try {
    const res = await fetch(`${API_BASE}/books?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`);
    const data = await res.json();

    if (data.books.length === 0) {
      listContainer.innerHTML = '<tr><td colspan="7" class="p-8 text-center text-slate-400">No books match query.</td></tr>';
      return;
    }

    listContainer.innerHTML = data.books.map(book => {
      return `
        <tr class="border-b border-slate-100 dark:border-slate-800 text-sm hover:bg-slate-50/50 dark:hover:bg-slate-850/40">
          <td class="p-4 font-bold text-slate-400">${book.id}</td>
          <td class="p-4 font-extrabold text-slate-800 dark:text-slate-200 max-w-[200px] truncate">${book.title}</td>
          <td class="p-4 text-slate-500">${book.author}</td>
          <td class="p-4 text-slate-400 text-xs">${book.genre}</td>
          <td class="p-4 font-bold text-xs">${book.pages} pages</td>
          <td class="p-4 font-black"><i class="fa-solid fa-star text-yellow-400 mr-1 text-xs"></i>${book.rating}</td>
          <td class="p-4">
            <div class="flex items-center justify-center gap-2">
              <button onclick="editAdminBook(${book.id})" class="p-2 border border-slate-200 dark:border-slate-700 text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950/20 rounded-xl transition-all"><i class="fa-solid fa-pen-to-square"></i></button>
              <button onclick="deleteAdminBook(${book.id})" class="p-2 border border-slate-200 dark:border-slate-700 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl transition-all"><i class="fa-regular fa-trash-can"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Update results text
    const start = (page - 1) * limit + 1;
    const end = Math.min(data.totalBooks, start + limit - 1);
    document.getElementById('admin-results-text').innerText = `Showing ${start}-${end} of ${data.totalBooks} books`;

    // Handle Pagination Buttons
    const prevBtn = document.getElementById('admin-prev-btn');
    const nextBtn = document.getElementById('admin-next-btn');

    if (prevBtn) {
      prevBtn.disabled = page === 1;
      const newPrev = prevBtn.cloneNode(true);
      prevBtn.parentNode.replaceChild(newPrev, prevBtn);
      newPrev.addEventListener('click', () => {
        state.adminFilters.page--;
        loadAdminCRUDList();
      });
    }

    if (nextBtn) {
      nextBtn.disabled = page === data.totalPages || data.totalPages <= 1;
      const newNext = nextBtn.cloneNode(true);
      nextBtn.parentNode.replaceChild(newNext, nextBtn);
      newNext.addEventListener('click', () => {
        state.adminFilters.page++;
        loadAdminCRUDList();
      });
    }

  } catch (err) {
    console.error('Failed to load admin books list:', err);
  }
}

async function editAdminBook(bookId) {
  toggleLoading(true, "Fetching book details...", "Retrieving index record");

  try {
    const res = await fetch(`${API_BASE}/books/${bookId}`);
    if (!res.ok) throw new Error('Not found');
    const book = await res.json();

    // Populate modal
    document.getElementById('admin-modal-title').innerText = `Edit Book: #${book.id}`;
    document.getElementById('admin-book-id').value = book.id;
    document.getElementById('admin-form-title').value = book.title;
    document.getElementById('admin-form-author').value = book.author;
    document.getElementById('admin-form-genre').value = book.genre;
    document.getElementById('admin-form-pages').value = book.pages;
    document.getElementById('admin-form-year').value = book.year;
    document.getElementById('admin-form-rating').value = book.rating;
    document.getElementById('admin-form-link').value = book.previewLink || '';
    document.getElementById('admin-form-synopsis').value = book.synopsis;

    // Show modal
    document.getElementById('admin-book-modal').classList.add('modal-active');
  } catch (err) {
    console.error('Failed to fetch admin book details:', err);
    showToast('Failed to retrieve book details.', 'error');
  } finally {
    toggleLoading(false);
  }
}

async function handleAdminSubmit(e) {
  e.preventDefault();
  
  const bookId = document.getElementById('admin-book-id').value;
  const isEdit = !!bookId;
  
  // Collect inputs
  const title = document.getElementById('admin-form-title').value;
  const author = document.getElementById('admin-form-author').value;
  const genre = document.getElementById('admin-form-genre').value;
  const pages = parseInt(document.getElementById('admin-form-pages').value);
  const year = parseInt(document.getElementById('admin-form-year').value);
  const rating = parseFloat(document.getElementById('admin-form-rating').value);
  const previewLink = document.getElementById('admin-form-link').value;
  const synopsis = document.getElementById('admin-form-synopsis').value;

  const payload = {
    title, author, genre, pages, year, rating, previewLink, synopsis
  };

  toggleLoading(true, isEdit ? "Updating index..." : "Writing catalog book...", "Fidel is stamping and filing details");

  try {
    const url = isEdit ? `${API_BASE}/books/${bookId}` : `${API_BASE}/books`;
    const method = isEdit ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      document.getElementById('admin-book-modal').classList.remove('modal-active');
      showToast(isEdit ? 'Book updated successfully!' : 'Book added to catalog successfully!');
      
      // Reload admin data
      loadAdminDashboard();
    } else {
      showToast('Error saving book metadata.', 'error');
    }
  } catch (err) {
    console.error('Submit failed:', err);
    showToast('Failed to connect to database server.', 'error');
  } finally {
    toggleLoading(false);
  }
}

async function deleteAdminBook(bookId) {
  if (!confirm(`Are you sure you want to delete Book ID #${bookId} from the catalog? This is irreversible!`)) return;

  toggleLoading(true, "Shredding files...", "Fidel is archiving and updating catalog database");

  try {
    const res = await fetch(`${API_BASE}/books/${bookId}`, {
      method: 'DELETE'
    });

    if (res.ok) {
      showToast('Book deleted from catalog successfully.');
      loadAdminDashboard();
    } else {
      showToast('Failed to delete book.', 'error');
    }
  } catch (err) {
    console.error('Delete book failed:', err);
    showToast('Failed to connect to backend server.', 'error');
  } finally {
    toggleLoading(false);
  }
}

// --- Dynamic Toast Alert Notifications ---
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = "pointer-events-auto flex items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xl min-w-[280px] max-w-sm transform translate-y-6 opacity-0 transition-all duration-300 relative overflow-hidden";
  
  // Icon and border glow styling depending on type
  let icon = '<i class="fa-solid fa-circle-check text-emerald-500 text-lg"></i>';
  if (type === 'error') {
    icon = '<i class="fa-solid fa-circle-xmark text-red-500 text-lg"></i>';
    toast.classList.add('border-red-500/20');
  } else if (type === 'warning') {
    icon = '<i class="fa-solid fa-circle-exclamation text-yellow-500 text-lg"></i>';
    toast.classList.add('border-yellow-500/20');
  } else if (type === 'info') {
    icon = '<i class="fa-solid fa-circle-info text-blue-500 text-lg"></i>';
    toast.classList.add('border-blue-500/20');
  } else {
    toast.classList.add('border-emerald-500/20');
  }

  toast.innerHTML = `
    ${icon}
    <div class="flex-1 text-xs font-bold leading-normal text-slate-800 dark:text-slate-200">${message}</div>
    <!-- Progress timer bar -->
    <div class="absolute bottom-0 left-0 h-1 bg-brand-500 dark:bg-brand-400 toast-progress-bar"></div>
  `;

  container.appendChild(toast);

  // Trigger entering animation on next frame
  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-6', 'opacity-0');
  });

  // Automatically dismiss after 4 seconds
  setTimeout(() => {
    toast.classList.add('translate-y-6', 'opacity-0');
    // Remove from DOM after transition finishes
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
