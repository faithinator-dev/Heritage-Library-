const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const https = require('https');

const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const coverGradients = [
  ["#FF5E62", "#FF9966"], // Coral Dusk
  ["#4568DC", "#B06AB3"], // Purple Dream
  ["#00c6ff", "#0072ff"], // Ocean Blue
  ["#11998e", "#38ef7d"], // Fresh Mint
  ["#3A1C71", "#D76D77"], // Royal Sunset
  ["#fc00ff", "#00dbde"], // Electric Cyber
  ["#f857a6", "#ff5858"], // Warm Rose
  ["#1e3c72", "#2a5298"], // Deep Sapphire
  ["#e65c00", "#F9D423"], // Amber Fire
  ["#0f2027", "#2c5364"], // Dark Slate
  ["#30CFD0", "#330867"], // Deep Teal
  ["#C04848", "#480048"], // Gothic Velvet
  ["#134E5E", "#71B280"], // Emerald Shore
  ["#833ab4", "#fd1d1d"], // Sunset Boulevard
  ["#2193b0", "#6dd5ed"]  // Turquoise Breeze
];

// Helper to read database
function readDatabase() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return [];
    }
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading database:', error);
    return [];
  }
}

// Helper to write database
function writeDatabase(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error writing database:', error);
    return false;
  }
}

// Helper to send JSON response
function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

// Helper to parse POST request body
function parseJSONBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

// Helper to fetch search results from Open Library API in real time
function fetchOpenLibrarySearch(searchTerm) {
  return new Promise((resolve) => {
    const query = encodeURIComponent(searchTerm);
    const url = `https://openlibrary.org/search.json?q=${query}&limit=10`;
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (LibraryStoreApp/1.0; mailto:contact@example.com)' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          if (res.statusCode === 200) {
            resolve(JSON.parse(data).docs || []);
          } else {
            resolve([]);
          }
        } catch (e) {
          resolve([]);
        }
      });
    }).on('error', () => {
      resolve([]);
    });
  });
}

// MIME types for static assets
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const query = parsedUrl.query;

  // --- API Endpoints ---
  
  // 1. GET /api/books (Paginated, Searchable, Filterable, Sortable)
  if (pathname === '/api/books' && req.method === 'GET') {
    let books = readDatabase();
    
    // Live Search Integration
    if (query.search) {
      const searchLower = query.search.toLowerCase();
      const localMatches = books.filter(b => 
        b.title.toLowerCase().includes(searchLower) || 
        b.author.toLowerCase().includes(searchLower)
      );
      
      // If fewer than 5 local matches, fetch from Open Library and cache
      if (localMatches.length < 5) {
        try {
          const apiDocs = await fetchOpenLibrarySearch(query.search);
          let newBooksAdded = false;
          let nextId = books.length > 0 ? Math.max(...books.map(b => b.id)) + 1 : 1001;

          apiDocs.forEach(item => {
            const title = item.title || 'Untitled';
            const author = item.author_name ? item.author_name.join(', ') : 'Unknown Author';
            
            // Check if already exists in books
            const exists = books.some(b => 
              (b.externalId && b.externalId === item.key) || 
              (b.title.toLowerCase() === title.toLowerCase() && b.author.toLowerCase() === author.toLowerCase())
            );
            
            if (!exists) {
              const year = item.first_publish_year || 2020;
              const pages = item.number_of_pages_median || 200;
              const rating = item.ratings_average ? parseFloat(item.ratings_average.toFixed(1)) : parseFloat((3.8 + Math.random() * 1.2).toFixed(1));
              const reviews = item.ratings_count || Math.floor(Math.random() * 50) + 5;
              const gradient = coverGradients[Math.floor(Math.random() * coverGradients.length)];
              const synopsis = item.first_sentence ? (Array.isArray(item.first_sentence) ? item.first_sentence.join(' ') : item.first_sentence) : `Explore this notable work on Open Library.`;
              const previewLink = item.key ? `https://openlibrary.org${item.key}` : `https://openlibrary.org/search?q=${encodeURIComponent(title)}`;

              books.push({
                id: nextId++,
                externalId: item.key || `ol-${nextId}`,
                title: title,
                author: author,
                genre: item.subject ? (item.subject[0] || 'Fiction & Mystery') : 'Fiction & Mystery',
                year: year,
                pages: pages,
                rating: rating,
                reviews: reviews,
                coverColor: gradient,
                synopsis: synopsis,
                previewLink: previewLink,
                addedDate: new Date().toISOString().split('T')[0]
              });
              newBooksAdded = true;
            }
          });

          if (newBooksAdded) {
            writeDatabase(books);
          }
        } catch (err) {
          console.error("Open Library live search failed:", err);
        }
      }
    }

    // Filter local cache
    let filtered = books;
    if (query.search) {
      const searchLower = query.search.toLowerCase();
      filtered = filtered.filter(b => 
        b.title.toLowerCase().includes(searchLower) || 
        b.author.toLowerCase().includes(searchLower)
      );
    }
    
    // Genre filter
    if (query.genre && query.genre !== 'All Genres') {
      filtered = filtered.filter(b => b.genre === query.genre);
    }
    
    // Sort
    const sortBy = query.sortBy || 'title';
    const sortOrder = query.sortOrder === 'desc' ? -1 : 1;
    filtered.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];
      
      // Handle string comparison vs numbers
      if (typeof valA === 'string') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }
      
      if (valA < valB) return -1 * sortOrder;
      if (valA > valB) return 1 * sortOrder;
      return 0;
    });
    
    // Pagination
    const page = parseInt(query.page) || 1;
    const limit = parseInt(query.limit) || 12;
    const startIndex = (page - 1) * limit;
    const paginatedBooks = filtered.slice(startIndex, startIndex + limit);
    
    sendJSON(res, 200, {
      books: paginatedBooks,
      totalBooks: filtered.length,
      totalPages: Math.ceil(filtered.length / limit),
      currentPage: page,
      limit: limit
    });
    return;
  }
  
  // 2. GET /api/genres
  if (pathname === '/api/genres' && req.method === 'GET') {
    const books = readDatabase();
    const genres = ['All Genres', ...new Set(books.map(b => b.genre))].sort();
    sendJSON(res, 200, genres);
    return;
  }
  
  // 3. GET /api/stats
  if (pathname === '/api/stats' && req.method === 'GET') {
    const books = readDatabase();
    const totalBooks = books.length;
    
    // Category counts
    const genreCounts = {};
    books.forEach(b => {
      genreCounts[b.genre] = (genreCounts[b.genre] || 0) + 1;
    });
    
    // Average rating
    const totalRating = books.reduce((acc, b) => acc + b.rating, 0);
    const avgRating = totalBooks > 0 ? parseFloat((totalRating / totalBooks).toFixed(2)) : 0;
    
    // Total Reviews
    const totalReviews = books.reduce((acc, b) => acc + b.reviews, 0);
    
    sendJSON(res, 200, {
      totalBooks,
      totalReviews,
      avgRating,
      genreCounts
    });
    return;
  }
  
  // 4. GET /api/books/:id
  const bookIdMatch = pathname.match(/^\/api\/books\/(\d+)$/);
  if (bookIdMatch && req.method === 'GET') {
    const id = parseInt(bookIdMatch[1]);
    const books = readDatabase();
    const book = books.find(b => b.id === id);
    
    if (book) {
      sendJSON(res, 200, book);
    } else {
      sendJSON(res, 404, { error: 'Book not found' });
    }
    return;
  }
  
  // 5. POST /api/books (Create new book)
  if (pathname === '/api/books' && req.method === 'POST') {
    try {
      const bookData = await parseJSONBody(req);
      if (!bookData.title || !bookData.author || !bookData.genre) {
        sendJSON(res, 400, { error: 'Missing title, author, or genre' });
        return;
      }
      
      const books = readDatabase();
      const nextId = books.length > 0 ? Math.max(...books.map(b => b.id)) + 1 : 1001;
      
      const newBook = {
        id: nextId,
        title: bookData.title,
        author: bookData.author,
        genre: bookData.genre,
        year: parseInt(bookData.year) || new Date().getFullYear(),
        pages: parseInt(bookData.pages) || 200,
        rating: parseFloat(bookData.rating) || 4.5,
        reviews: 0,
        coverColor: bookData.coverColor || ["#3a1c71", "#d76d77"],
        synopsis: bookData.synopsis || "No description provided.",
        previewLink: bookData.previewLink || `https://openlibrary.org/search?q=${encodeURIComponent(bookData.title)}`,
        addedDate: new Date().toISOString().split('T')[0]
      };
      
      books.push(newBook);
      if (writeDatabase(books)) {
        sendJSON(res, 201, newBook);
      } else {
        sendJSON(res, 500, { error: 'Failed to write to database' });
      }
    } catch (err) {
      sendJSON(res, 400, { error: 'Invalid JSON body' });
    }
    return;
  }
  
  // 6. PUT /api/books/:id (Update book)
  if (bookIdMatch && req.method === 'PUT') {
    try {
      const id = parseInt(bookIdMatch[1]);
      const bookData = await parseJSONBody(req);
      const books = readDatabase();
      const bookIndex = books.findIndex(b => b.id === id);
      
      if (bookIndex !== -1) {
        // Merge updates
        books[bookIndex] = {
          ...books[bookIndex],
          ...bookData,
          id: id // Ensure ID doesn't change
        };
        
        if (writeDatabase(books)) {
          sendJSON(res, 200, books[bookIndex]);
        } else {
          sendJSON(res, 500, { error: 'Failed to write to database' });
        }
      } else {
        sendJSON(res, 404, { error: 'Book not found' });
      }
    } catch (err) {
      sendJSON(res, 400, { error: 'Invalid JSON body' });
    }
    return;
  }
  
  // 7. DELETE /api/books/:id (Delete book)
  if (bookIdMatch && req.method === 'DELETE') {
    const id = parseInt(bookIdMatch[1]);
    let books = readDatabase();
    const originalLength = books.length;
    books = books.filter(b => b.id !== id);
    
    if (books.length < originalLength) {
      if (writeDatabase(books)) {
        sendJSON(res, 200, { success: true, message: `Book ${id} deleted` });
      } else {
        sendJSON(res, 500, { error: 'Failed to write to database' });
      }
    } else {
      sendJSON(res, 404, { error: 'Book not found' });
    }
    return;
  }

  // --- Static Asset Serving ---
  
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
  
  // Security check: ensure file is within the public directory
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJSON(res, 403, { error: 'Forbidden' });
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      const fallbackPath = path.join(PUBLIC_DIR, 'index.html');
      fs.access(fallbackPath, fs.constants.F_OK, (fallbackErr) => {
        if (!fallbackErr && pathname !== '/favicon.ico') {
          serveFile(fallbackPath, res);
        } else {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('404 Not Found');
        }
      });
    } else {
      serveFile(filePath, res);
    }
  });
});

function serveFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal Server Error');
    } else {
      res.writeHead(200, { 
        'Content-Type': contentType,
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      res.end(data);
    }
  });
}

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Serving static files from: ${PUBLIC_DIR}`);
});
