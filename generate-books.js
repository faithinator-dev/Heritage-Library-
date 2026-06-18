const fs = require('fs');
const path = require('path');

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

const authors = [
  "Emily Bronte", "James Clear", "Ada Lovelace", "Marcus Aurelius", "Alan Turing",
  "Virginia Woolf", "Grace Hopper", "Donald Knuth", "Fyodor Dostoevsky", "Isaac Asimov",
  "Arthur C. Clarke", "Carl Sagan", "Richard Feynman", "Jane Austen", "Charles Dickens",
  "Leo Tolstoy", "Mark Twain", "F. Scott Fitzgerald", "Ernest Hemingway", "Albert Camus",
  "Stephen Hawking", "Yuval Noah Harari", "Malcolm Gladwell", "Simon Sinek", "Adam Grant",
  "Brene Brown", "Cal Newport", "Tim Ferriss", "Daniel Kahneman", "Ray Dalio",
  "Nassim Nicholas Taleb", "Robert Kiyosaki", "Warren Buffett", "Benjamin Graham", "Peter Thiel",
  "Sheryl Sandberg", "Satya Nadella", "Steve Jobs", "Elon Musk", "Bill Gates"
];

// Title pieces by genre to make titles sound real and varied
const titleTemplates = {
  "Science Fiction": {
    prefixes: ["Chronicles of", "Echoes of", "Shadows over", "Beyond the", "Voyage to", "Return to", "Secrets of"],
    adjectives: ["Nebula", "Quantum", "Martian", "Stellar", "Infinite", "Chrono", "Galactic", "Cybernetic", "Interstellar"],
    nouns: ["Horizon", "Paradox", "Dawn", "Rift", "Singularity", "Odyssey", "Eclipse", "Empire", "Wasteland", "Void"]
  },
  "Technology & Coding": {
    prefixes: ["Mastering", "Introduction to", "Deep Dive into", "The Art of", "Modern Guide to", "Secrets of", "Practical"],
    adjectives: ["Reactive", "Cloud-Native", "Algorithmic", "Cybersecurity", "Neural", "Full-Stack", "Asynchronous", "Data-Driven"],
    nouns: ["Architecture", "Engineering", "Systems", "Patterns", "Pipelines", "Protocols", "Intelligence", "Networks"]
  },
  "Business & Finance": {
    prefixes: ["The Principles of", "Insights on", "Psychology of", "Mastering", "The Rise of", "Path to", "Guide to"],
    adjectives: ["Venture", "Exponential", "Strategic", "Disruptive", "Financial", "Economic", "Corporate", "Synergistic"],
    nouns: ["Capital", "Growth", "Markets", "Leverage", "Leadership", "Startups", "Scale", "Wealth", "Valuation"]
  },
  "History & Culture": {
    prefixes: ["The Fall of", "Empires of", "Chronicles of", "The Silk Roads of", "A History of", "Rise and Fall of", "Voices of"],
    adjectives: ["Ancient", "Medieval", "Roman", "Ottoman", "Victorian", "Renaissance", "Colonial", "Industrial", "Global"],
    nouns: ["Dynasties", "Civilization", "Warfare", "Shadows", "Ruins", "Revolutions", "Treaties", "Trade", "Monarchs"]
  },
  "Philosophy & Society": {
    prefixes: ["Meditations on", "Critique of", "Ethics of", "The Nature of", "Logic of", "Beyond the", "Meaning of"],
    adjectives: ["Existential", "Stoic", "Modernist", "Socratic", "Moral", "Societal", "Political", "Humanitarian", "Pragmatic"],
    nouns: ["Reason", "Virtue", "Solitude", "Justice", "Truth", "Consciousness", "Capitalism", "Freedom", "Utopia"]
  },
  "Biography & Memoirs": {
    prefixes: ["The Life of", "Memoirs of", "Journal of", "The Legacy of", "Story of", "Uncharted Life of", "Triumph of"],
    adjectives: ["Unbroken", "Visionary", "Relentless", "Quiet", "Restless", "Forgotten", "Rebellious", "Trailblazing"],
    nouns: ["Journeys", "Footsteps", "Dreams", "Shadows", "Struggles", "Innovations", "Triumphs", "Echoes", "Pioneers"]
  },
  "Art & Photography": {
    prefixes: ["Aesthetics of", "The Palette of", "Light and", "Visual Guide to", "Masters of", "History of", "Perspectives on"],
    adjectives: ["Impressionist", "Minimalist", "Monochrome", "Symmetrical", "Abstract", "Vibrant", "Chiaroscuro", "Surrealist"],
    nouns: ["Canvas", "Exposure", "Frames", "Sculptures", "Exhibitions", "Textures", "Compositions", "Colors", "Visions"]
  },
  "Poetry & Drama": {
    prefixes: ["Verses of", "Ballads for", "Sonnets under", "Echoes from", "Soliloquies of", "Whispers of", "Odes to"],
    adjectives: ["Midnight", "Silent", "Autumnal", "Melancholic", "Passionate", "Fleeting", "Lyrical", "Wandering"],
    nouns: ["Wind", "Shadows", "Rain", "Seasons", "Silence", "Tears", "Solitude", "Dreams", "Eternity"]
  },
  "Health & Wellness": {
    prefixes: ["The Science of", "Guide to", "Psychology of", "Mastering", "The Secrets of", "Pathway to", "Habits of"],
    adjectives: ["Mindful", "Holistic", "Nutritional", "Restorative", "Circadian", "Vibrant", "Cardio", "Resilient"],
    nouns: ["Longevity", "Vitality", "Sleep", "Healing", "Strength", "Breathing", "Fitness", "Happiness", "Balance"]
  },
  "Travel & Adventure": {
    prefixes: ["Trails of", "Journeys through", "Wanderer in", "Expeditions to", "Lost in", "Secrets of", "Adventures in"],
    adjectives: ["Wilderness", "Alpine", "Desert", "Nomadic", "Tropical", "Volcanic", "Polar", "Untamed", "Forgotten"],
    nouns: ["Peaks", "Wastes", "Islands", "Canyons", "Passages", "Oases", "Frontiers", "Summits", "Valleys"]
  },
  "Self-Help & Growth": {
    prefixes: ["The Power of", "Atomic Guide to", "The Art of", "How to Master", "Road to", "Mastery of", "Unlocking"],
    adjectives: ["Intrinsically", "Relentless", "Focused", "Mindful", "Emotional", "Productive", "Resilient", "Stoic"],
    nouns: ["Habits", "Focus", "Grit", "Discipline", "Mindset", "Success", "Purpose", "Transformation", "Clarity"]
  },
  "Fiction & Mystery": {
    prefixes: ["The Mystery of", "Shadow at", "The Secret of", "Murder in", "The Case of", "Girl in the", "Whisper in"],
    adjectives: ["Foggy", "Silent", "Missing", "Dark", "Forgotten", "Gothic", "Deceptive", "Hidden", "Enigmatic"],
    nouns: ["Manor", "Woods", "Basement", "Alley", "Witness", "Stranger", "Clocktower", "Night", "Key"]
  }
};

// Cover colors - high-quality gradient pairs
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

const synopsisTemplates = [
  "In this groundbreaking work, the author explores the hidden dimensions of {genre}, revealing how small changes can yield revolutionary outcomes in the modern era.",
  "Set against the backdrop of rapidly evolving environments, this book serves as both a theoretical treatise and a practical manual for mastering {title}.",
  "An epic narrative that delves deep into the core concepts of {genre}. Through meticulously researched details and engaging stories, the author unravels the mystery of {title}.",
  "A compelling, thought-provoking examination of {genre} that challenges conventional wisdom and redefines how we look at {title} in the 21st century.",
  "Blending academic rigor with accessible storytelling, this masterpiece invites readers on an unforgettable journey through the philosophy, practice, and future of {title}.",
  "A fast-paced guide filled with actionable advice, case studies, and profound wisdom. Whether you are a novice or an expert, this book on {genre} will change the way you think about your daily life."
];

// Helper to generate a random title
function generateTitle(genre, index) {
  const templates = titleTemplates[genre];
  const prefix = templates.prefixes[index % templates.prefixes.length];
  const adj = templates.adjectives[(index * 3) % templates.adjectives.length];
  const noun = templates.nouns[(index * 7) % templates.nouns.length];
  
  // Mix template styles
  if (index % 3 === 0) {
    return `${prefix} ${adj} ${noun}`;
  } else if (index % 3 === 1) {
    return `${adj} ${noun}`;
  } else {
    return `${prefix} the ${noun}`;
  }
}

// Generate the books
function generateBooks() {
  const books = [];
  const booksPerGenre = 84; // 84 books * 12 genres = 1008 books!
  let currentId = 1001;

  for (let g = 0; g < genres.length; g++) {
    const genre = genres[g];
    
    for (let b = 0; b < booksPerGenre; b++) {
      const title = generateTitle(genre, b);
      const author = authors[(g * booksPerGenre + b) % authors.length];
      
      const year = 1995 + ((b * 13) % 32); // Years from 1995 to 2026
      const pages = 120 + ((b * 27) % 650); // Pages from 120 to 770
      
      // Calculate rating (e.g. 3.5 to 5.0)
      const ratingVal = 3.5 + (((b * 7) % 16) * 0.1); 
      const rating = parseFloat(ratingVal.toFixed(1));
      
      const reviews = 5 + ((b * 19) % 495); // Reviews from 5 to 500
      
      // Rental price (1.49 - 8.99), Purchase price (9.99 - 49.99)
      const priceVal = 9.99 + ((b * 3.5) % 40);
      const price = parseFloat(priceVal.toFixed(2));
      const rentalVal = 1.49 + ((b * 0.7) % 8.5);
      const rentalPrice = parseFloat(rentalVal.toFixed(2));
      
      const totalCopies = 3 + ((b * 3) % 13); // 3 to 15 copies
      // Set available copies (some will be 0 to show "Borrowed" state)
      const availableCopies = b % 11 === 0 ? 0 : Math.floor(Math.random() * (totalCopies - 1)) + 1;
      
      // Select gradients and synopses
      const gradient = coverGradients[(g * booksPerGenre + b) % coverGradients.length];
      const synopsisTmpl = synopsisTemplates[(g + b) % synopsisTemplates.length];
      const synopsis = synopsisTmpl
        .replace(/{genre}/g, genre.toLowerCase())
        .replace(/{title}/g, title);

      books.push({
        id: currentId++,
        title: title,
        author: author,
        genre: genre,
        year: year,
        pages: pages,
        rating: rating,
        reviews: reviews,
        price: price,
        rentalPrice: rentalPrice,
        totalCopies: totalCopies,
        availableCopies: availableCopies,
        coverColor: gradient,
        synopsis: synopsis,
        addedDate: new Date(2025, 0, 1 + (b % 365)).toISOString().split('T')[0]
      });
    }
  }

  const outputPath = path.join(__dirname, 'data.json');
  fs.writeFileSync(outputPath, JSON.stringify(books, null, 2), 'utf8');
  console.log(`Successfully generated ${books.length} books and saved to ${outputPath}`);
}

generateBooks();
