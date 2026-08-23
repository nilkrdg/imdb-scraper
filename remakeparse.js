const htmlParser = require('node-html-parser');
const fs = require('fs');
const path = require('path');

const moviesFolderPath = path.join(__dirname, 'movies');
const resultFilePath = path.join(__dirname, 'remakeresult.csv');

runParser();

function runParser() {
    const moviesFolder = './movies/';
    const fs = require('fs');

    fs.readdirSync(moviesFolder).forEach(file => {
        console.log(file);
    });

    // 1. Initialize or load already processed movie IDs
    const parsedMovies = getParsedMovies();

    // 2. Ensure result.csv exists with headers if running for the first time
    if (!fs.existsSync(resultFilePath)) {
        fs.writeFileSync(resultFilePath, 'movieId,remakeOf\n', 'utf8');
    }

    const logger = fs.createWriteStream(resultFilePath, { flags: 'a' });

    // 3. Read the ./movies directory
    fs.readdir(moviesFolderPath, (err, files) => {
        if (err) {
            console.error('Error reading movies folder:', err.message);
            return;
        }

        files.forEach((fileName, index) => {
            // Extract ID assuming file format like 'tt0120338.html' or 'tt0120338'
            const movieId = fileName.replace(/\.[^/.]+$/, '');

            if (parsedMovies.has(movieId)) {
                console.log(`[${index + 1}/${files.length}] Skipping (already parsed): ${movieId}`);
                return;
            }

            try {
                const filePath = path.join(moviesFolderPath, fileName);
                const htmlData = fs.readFileSync(filePath, 'utf8');
                const root = htmlParser.parse(htmlData);

                // Extract remake_of IDs
                const remakeOfIds = getMovieIds(root, 'sub-section-remake_of');
                const remakeOfStr = convertMovieArrayToStr(remakeOfIds);

                console.log(`[${index + 1}/${files.length}] Writing: ${movieId}`);
                logger.write(`${movieId},${remakeOfStr}\n`);

                // Add to set to handle duplicate files safely
                parsedMovies.add(movieId);
            } catch (error) {
                console.error(`Error processing file ${fileName}:`, error.message);
            }
        });
    });
}

function getParsedMovies() {
    const parsed = new Set();
    if (!fs.existsSync(resultFilePath)) {
        return parsed;
    }

    const fileContent = fs.readFileSync(resultFilePath, 'utf8');
    const lines = fileContent.split(/\r?\n/);

    // Skip header line (index 0)
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line) {
            const movieId = line.split(',')[0];
            parsed.add(movieId);
        }
    }
    return parsed;
}

function getMovieIds(root, query) {
    const movies = [];
    const listWrapper = root.querySelector(`div[data-testid="${query}"]`);
    const list = listWrapper ? listWrapper.childNodes[0] : null;

    if (list && list.childNodes) {
        for (const listItem of list.childNodes) {
            const movieLink = listItem.querySelector ? listItem.querySelector('a[href]') : null;
            const href = movieLink ? movieLink.getAttribute('href') : null;
            if (href) {
                // Strip query params and URL prefix
                const cleanedId = href.split('?')[0].replace('/title/', '').replace(/\//g, '');
                movies.push(cleanedId);
            }
        }
    }
    return movies;
}

function convertMovieArrayToStr(movieArray) {
    if (movieArray.length === 0) return '';
    if (movieArray.length === 1) return movieArray[0];
    return `"${movieArray.join(',')}"`;
}