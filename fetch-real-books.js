const fs = require('fs');
const path = require('path');
const https = require('https');

const genres = [
  "Science Fiction",
  "Technology & Coding",
  "Business & Finance",
  "History & Culture",
  "Philosophy & Society",
  "Biography & Memoirs",
  "Art & Photography",
  "Poetry & Drama",
  "Health & Wellness",
  "Travel & Adventure",
  "Self-Help & Growth",
  "Fiction & Mystery"
];

const genreQueryMap = {
  "Science Fiction": 'subject:science_fiction',
  "Technology & Coding": 'subject:computers',
  "Business & Finance": 'subject:business',
  "History & Culture": 'subject:history',
  "Philosophy & Society": 'subject:philosophy',
  "Biography & Memoirs": 'subject:biography',
  "Art & Photography": 'subject:art',
  "Poetry & Drama": 'subject:poetry',
  "Health & Wellness": 'subject:health',
  "Travel & Adventure": 'subject:travel',
  "Self-Help & Growth": 'subject:self-help',
  "Fiction & Mystery": 'subject:mystery'
};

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

function httpGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (LibraryStoreApp/1.0; mailto:contact@example.com)' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`JSON Parse Error: ${e.message}`));
          }
        } else {
          reject(new Error(`HTTP Error ${res.statusCode}: ${data}`));
        }
      });
    }).on('error', reject);
  });
}

async function fetchGenreBooks(genre, count = 40) {
  const query = encodeURIComponent(genreQueryMap[genre]);
  // Open Library Search API
  const url = `https://openlibrary.org/search.json?q=${query}&limit=${count}`;
  console.log(`Fetching books from Open Library for genre: "${genre}"...`);
  try {
    const response = await httpGet(url);
    return response.docs || [];
  } catch (err) {
    console.error(`Failed to fetch from Open Library for genre: ${genre}`, err.message);
    return [];
  }
}

async function run() {
  console.log('--- Fetching Real Books from Open Library API ---');
  const allBooks = [];
  let currentId = 1001;

  for (let i = 0; i < genres.length; i++) {
    const genre = genres[i];
    // Fetch 40 books per genre (maximum is 40 for pagination search)
    const items = await fetchGenreBooks(genre, 40);
    
    console.log(`Fetched ${items.length} books for ${genre}`);

    items.forEach((item, index) => {
      const title = item.title || 'Untitled';
      const author = item.author_name ? item.author_name.join(', ') : 'Unknown Author';
      const year = item.first_publish_year || 2020;
      const pages = item.number_of_pages_median || 150 + (index * 7) % 350;
      const rating = item.ratings_average ? parseFloat(item.ratings_average.toFixed(1)) : parseFloat((3.8 + ((index * 3) % 13) * 0.1).toFixed(1));
      const reviews = item.ratings_count || Math.floor(Math.random() * 80) + 5;
      
      const gradient = coverGradients[(allBooks.length) % coverGradients.length];
      
      // Construct a synopsis
      let synopsis = `Explore this notable work of ${genre.toLowerCase()} on Open Library.`;
      if (item.first_sentence) {
        if (Array.isArray(item.first_sentence)) {
          synopsis = item.first_sentence.join(' ');
        } else if (typeof item.first_sentence === 'string') {
          synopsis = item.first_sentence;
        }
      }
      
      // Open Library link
      const previewLink = item.key ? `https://openlibrary.org${item.key}` : `https://openlibrary.org/search?q=${encodeURIComponent(title)}`;

      allBooks.push({
        id: currentId++,
        externalId: item.key || `ol-${currentId}`,
        title: title,
        author: author,
        genre: genre,
        year: year,
        pages: pages,
        rating: rating,
        reviews: reviews,
        coverColor: gradient,
        synopsis: synopsis,
        previewLink: previewLink,
        addedDate: new Date().toISOString().split('T')[0]
      });
    });

    // Wait 2.0 seconds between genre requests to comply with Open Library's rate limits
    if (i < genres.length - 1) {
      console.log('Waiting 2 seconds to respect Open Library API guidelines...');
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  const outputPath = path.join(__dirname, 'data.json');
  fs.writeFileSync(outputPath, JSON.stringify(allBooks, null, 2), 'utf8');
  console.log(`Successfully saved ${allBooks.length} real books to ${outputPath}`);
}

run();
