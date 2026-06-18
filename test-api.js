const http = require('http');
const { spawn } = require('child_process');
const assert = require('assert');

// We will test by launching our server.js process programmatically on port 3000
console.log('--- Starting Integration Tests for Library Store APIs ---');

let serverProcess;

function startServer() {
  return new Promise((resolve, reject) => {
    // Spawn server.js using the running executable path
    serverProcess = spawn(process.execPath, ['server.js'], {
      cwd: __dirname,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdoutData = '';
    serverProcess.stdout.on('data', (data) => {
      stdoutData += data.toString();
      if (stdoutData.includes('Server running at')) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', (data) => {
      console.error('Server Stderr:', data.toString());
    });

    serverProcess.on('error', (err) => {
      reject(err);
    });

    // Timeout if server doesn't start in 5 seconds
    setTimeout(() => {
      reject(new Error('Server start timed out'));
    }, 5000);
  });
}

async function runTests() {
  try {
    // Test 1: GET /api/books
    console.log('Test 1: Fetching paginated books...');
    const resBooks = await fetch('http://localhost:3000/api/books?page=1&limit=12');
    assert.strictEqual(resBooks.status, 200, 'Books status should be 200');
    const dataBooks = await resBooks.json();
    assert.ok(Array.isArray(dataBooks.books), 'books should be an array');
    assert.strictEqual(dataBooks.books.length, 12, 'Limit was 12, so books length should be 12');
    assert.strictEqual(dataBooks.totalBooks, 480, 'Total books should match data.json size (480)');
    assert.strictEqual(dataBooks.totalPages, 40, 'Total pages should be 480 / 12 = 40');
    console.log('✓ Test 1 Passed');

    // Test 2: GET /api/genres
    console.log('Test 2: Fetching genres list...');
    const resGenres = await fetch('http://localhost:3000/api/genres');
    assert.strictEqual(resGenres.status, 200, 'Genres status should be 200');
    const dataGenres = await resGenres.json();
    assert.ok(Array.isArray(dataGenres), 'genres should be an array');
    assert.ok(dataGenres.includes('All Genres'), 'genres should contain "All Genres"');
    assert.ok(dataGenres.includes('Science Fiction'), 'genres should contain "Science Fiction"');
    console.log('✓ Test 2 Passed');

    // Test 3: GET /api/stats
    console.log('Test 3: Fetching library stats...');
    const resStats = await fetch('http://localhost:3000/api/stats');
    assert.strictEqual(resStats.status, 200, 'Stats status should be 200');
    const dataStats = await resStats.json();
    assert.strictEqual(dataStats.totalBooks, 480, 'Total books count in stats should be 480');
    assert.ok(typeof dataStats.totalReviews === 'number', 'totalReviews should be a number');
    assert.ok(dataStats.avgRating > 3.0, 'Average rating should be > 3.0');
    assert.ok(dataStats.genreCounts['Science Fiction'] > 0, 'Should contain books for Science Fiction');
    console.log('✓ Test 3 Passed');

    // Test 4: GET /api/books/1001
    console.log('Test 4: Fetching single book details...');
    const resBook = await fetch('http://localhost:3000/api/books/1001');
    assert.strictEqual(resBook.status, 200, 'Single book fetch status should be 200');
    const book = await resBook.json();
    assert.strictEqual(book.id, 1001, 'Book ID should match 1001');
    assert.ok(book.title, 'Book should contain a title');
    assert.ok(book.author, 'Book should contain an author');
    console.log('✓ Test 4 Passed');

    console.log('\nAll Integration Tests Passed successfully! ✓✓✓');
  } catch (err) {
    console.error('Test failed with error:', err);
    process.exitCode = 1;
  }
}

async function main() {
  try {
    await startServer();
    console.log('Server started successfully programmatically.');
    await runTests();
  } catch (err) {
    console.error('Error starting server or running tests:', err);
    process.exitCode = 1;
  } finally {
    if (serverProcess) {
      console.log('Shutting down programmatic server...');
      serverProcess.kill();
    }
  }
}

main();
