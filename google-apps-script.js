// Google Apps Script for Movie Tracker Integration
// Deploy this as a Web App in Google Apps Script

const SHEET_ID = '11G0R-hSglako-mA-piAYWWGnY9Ql_K-R7SxbnNtMvIc';
const TMDB_API_KEY = 'b4ba32fa646c73c4d65e7655af34b8be';
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w342';
const SITE_URL = 'https://www.justjoshinmovies.com/';

// ─────────────────────────────────────────────
// doPost — handles movie adds AND subscriber signups
// ─────────────────────────────────────────────
function doPost(e) {
    try {
        const data = JSON.parse(e.postData.contents);
        const spreadsheet = SpreadsheetApp.openById(SHEET_ID);

        // Route by action
        if (data.action === 'subscribe') {
            return handleSubscribe(spreadsheet, data);
        }

        if (data.action === 'request') {
            return handleRequest(spreadsheet, data);
        }

        if (data.action === 'unsubscribe') {
            return handleUnsubscribe(spreadsheet, data);
        }

        // Default: add a movie (legacy behavior)
        const movieDate = new Date(data.date);
        const year = data.year || movieDate.getFullYear();

        let yearSheet = spreadsheet.getSheetByName(year.toString());
        if (!yearSheet) {
            yearSheet = spreadsheet.insertSheet(year.toString());
            yearSheet.appendRow(['Title', 'Score', 'Notes', 'DateAdded']);
        }

        yearSheet.appendRow([
            data.title,
            data.score,
            data.notes || '',
            new Date().toISOString()
        ]);

        return jsonResponse({ success: true });

    } catch (error) {
        return jsonResponse({ success: false, error: error.toString() });
    }
}

// ─────────────────────────────────────────────
// handleSubscribe — saves to Subscribers tab
// ─────────────────────────────────────────────
function handleSubscribe(spreadsheet, data) {
    const firstName = (data.firstName || '').toString().trim();
    const email = (data.email || '').toString().trim();

    if (!firstName || !email) {
        return jsonResponse({ success: false, error: 'Missing fields' });
    }

    // Get or create Subscribers sheet
    let subSheet = spreadsheet.getSheetByName('Subscribers');
    if (!subSheet) {
        subSheet = spreadsheet.insertSheet('Subscribers');
        subSheet.appendRow(['First Name', 'Email', 'Date Subscribed']);
    }

    // Check for duplicate email
    const existing = subSheet.getDataRange().getValues();
    const alreadySubscribed = existing.slice(1).some(row =>
        row[1] && row[1].toString().toLowerCase() === email.toLowerCase()
    );

    if (alreadySubscribed) {
        return jsonResponse({ success: false, alreadySubscribed: true });
    }

    subSheet.appendRow([firstName, email, new Date().toISOString()]);

    // Send welcome email
    try {
        sendWelcomeEmail(firstName, email);
    } catch (err) {
        console.error('Failed to send welcome email:', err);
    }

    return jsonResponse({ success: true });
}

// ─────────────────────────────────────────────
// sendWelcomeEmail — sent automatically on new subscription
// ─────────────────────────────────────────────
function sendWelcomeEmail(firstName, email) {
    const poster1 = fetchTmdbPoster('Nirvanna the Band the Show the Movie');
    const poster2 = fetchTmdbPoster('Drive Angry');
    const html = buildWelcomeEmailHtml(firstName, poster1, poster2);

    GmailApp.sendEmail(email, "Welcome to The Joshening!", '', {
        htmlBody: html,
        name: "Just Joshin' at the Movies"
    });
}

function buildWelcomeEmailHtml(firstName, poster1, poster2) {
    function escapeHtml(str) {
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function movieBlock(title, score, notes, poster) {
        const scoreColor = score >= 1 ? '#27ae60' : '#e74c3c';
        const imgHtml = poster
            ? `<img src="${poster}" alt="${escapeHtml(title)}" width="120" style="border-radius:6px;display:block;margin:0 0 12px;">`
            : '';
        return `
        <table style="width:100%;border-collapse:collapse;margin-bottom:28px;">
            <tr>
                <td style="vertical-align:top;padding-right:20px;width:140px;">${imgHtml}</td>
                <td style="vertical-align:top;">
                    <div style="font-size:16px;font-weight:700;color:#2c3e50;margin-bottom:4px;">${escapeHtml(title)}</div>
                    <div style="font-size:13px;font-weight:600;color:${scoreColor};margin-bottom:8px;">Score: ${score}</div>
                    <div style="font-size:14px;color:#555;line-height:1.6;font-style:italic;">${escapeHtml(notes)}</div>
                </td>
            </tr>
        </table>`;
    }

    return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:32px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:white;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

    <tr><td style="background:linear-gradient(135deg,#2c3e50,#34495e);padding:32px 40px;text-align:center;">
        <h1 style="margin:0 0 6px;font-size:24px;"><a href="${SITE_URL}" style="color:white;text-decoration:none;">Just Joshin' at the Movies</a></h1>
        <p style="margin:0;color:rgba(255,255,255,0.85);font-size:14px;">Welcome to The Joshening!</p>
    </td></tr>

    <tr><td style="padding:32px 40px;">

        <p style="margin:0 0 24px;font-size:15px;color:#444;line-height:1.6;">Thank you, ${escapeHtml(firstName)}!</p>

        <p style="margin:0 0 24px;font-size:15px;color:#444;line-height:1.6;">You've joined <strong>The Joshening</strong> — a monthly newsletter providing you all the recent activity on Just Joshin' at the Movies. We (Josh) couldn't be happier to have you as a member.</p>

        <p style="margin:0 0 28px;font-size:15px;color:#444;line-height:1.6;">You'll receive updates on the first of every month highlighting some of the best and worst of what Josh is watching. Stay tuned so you don't miss gems like these:</p>

        ${movieBlock('Nirvanna the Band the Show the Movie', 2, "I'd watch this over Avengers: Endgame any day.", poster1)}
        ${movieBlock('Drive Angry', -1, "Worst Nic Cage movie I've ever seen. Amber Heard co-stars and is somehow the only person in the movie who doesn't shit the bed.", poster2)}

        <p style="margin:28px 0 0;font-size:15px;color:#444;line-height:1.6;">Don't forget to visit the site regularly as we (Josh) are always adding new features to make the site a better-than-average experience. Please don't unsubscribe, it will hurt our (Josh's) feelings.</p>

    </td></tr>

    <tr><td style="padding:20px 40px;text-align:center;background:#f8f9fa;border-top:1px solid #e9ecef;">
        <a href="${SITE_URL}" style="color:#667eea;font-size:13px;text-decoration:none;">Visit the full site →</a>
    </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

// ─────────────────────────────────────────────
// handleRequest — saves movie suggestion to Suggestions tab
// ─────────────────────────────────────────────
function handleRequest(spreadsheet, data) {
    const name = (data.name || '').toString().trim();
    const movieTitle = (data.movieTitle || '').toString().trim();
    const note = (data.note || '').toString().trim();

    if (!name || !movieTitle) {
        return jsonResponse({ success: false, error: 'Missing required fields' });
    }

    // Get or create Suggestions sheet
    let sugSheet = spreadsheet.getSheetByName('Suggestions');
    if (!sugSheet) {
        sugSheet = spreadsheet.insertSheet('Suggestions');
        sugSheet.appendRow(['Name', 'Movie Title', 'Note', 'Date Submitted']);
    }

    sugSheet.appendRow([name, movieTitle, note, new Date().toISOString()]);
    return jsonResponse({ success: true });
}

// ─────────────────────────────────────────────
// handleUnsubscribe — removes subscriber by email
// ─────────────────────────────────────────────
function handleUnsubscribe(spreadsheet, data) {
    const email = (data.email || '').toString().trim().toLowerCase();
    if (!email) return jsonResponse({ success: false, error: 'Missing email' });

    const subSheet = spreadsheet.getSheetByName('Subscribers');
    if (!subSheet) return jsonResponse({ success: false, error: 'No subscribers sheet' });

    const rows = subSheet.getDataRange().getValues();
    for (let i = rows.length - 1; i >= 1; i--) {
        if (rows[i][1] && rows[i][1].toString().toLowerCase() === email) {
            subSheet.deleteRow(i + 1);
            return jsonResponse({ success: true });
        }
    }

    return jsonResponse({ success: false, error: 'Email not found' });
}

// ─────────────────────────────────────────────
// doGet — returns movies and awards data
// ─────────────────────────────────────────────
function doGet(e) {
    try {
        const spreadsheet = SpreadsheetApp.openById(SHEET_ID);

        // Handle unsubscribe via GET link in email
        if (e && e.parameter && e.parameter.action === 'unsubscribe') {
            const email = (e.parameter.email || '').trim().toLowerCase();
            if (email) {
                const subSheet = spreadsheet.getSheetByName('Subscribers');
                if (subSheet) {
                    const rows = subSheet.getDataRange().getValues();
                    for (let i = rows.length - 1; i >= 1; i--) {
                        if (rows[i][1] && rows[i][1].toString().toLowerCase() === email) {
                            subSheet.deleteRow(i + 1);
                            break;
                        }
                    }
                }
            }
            return HtmlService.createHtmlOutput(`
                <html><body style="font-family:sans-serif;text-align:center;padding:60px 20px;">
                    <h2>You've been unsubscribed.</h2>
                    <p style="color:#666;">You'll no longer receive emails from The Joshening.</p>
                    <p><a href="${SITE_URL}" style="color:#667eea;">Visit the site</a></p>
                </body></html>`);
        }
        const sheets = spreadsheet.getSheets();
        const allMovies = [];
        const allAwards = [];

        sheets.forEach(sheet => {
            const sheetName = sheet.getName();

            // Year tabs (4-digit names)
            const yearMatch = sheetName.match(/^\d{4}$/);
            if (yearMatch) {
                const year = parseInt(yearMatch[0]);
                const data = sheet.getDataRange().getValues();

                const yearMovies = data.slice(1).map((row, index) => {
                    if (!row[0] || row[0].toString().trim() === '') return null;
                    return {
                        id: (year * 10000) + (index + 1),
                        title: row[0].toString().trim(),
                        score: parseInt(row[1]) || 0,
                        notes: row[2] ? row[2].toString().trim() : '',
                        year: year,
                        date: `${year}-01-01`,
                        dateAdded: row[3] ? row[3].toString() : '',
                        requestedBy: row[4] ? row[4].toString().trim() : ''
                    };
                }).filter(movie => movie && movie.title);

                allMovies.push(...yearMovies);
            }

            // Awards tab
            if (sheetName === 'Awards') {
                const data = sheet.getDataRange().getValues();
                data.slice(1).forEach(row => {
                    const year = row[0] ? parseInt(row[0].toString().trim()) : null;
                    const awardName = row[1] ? row[1].toString().trim() : '';
                    const movieTitle = row[2] ? row[2].toString().trim() : '';
                    if (!year || !awardName || !movieTitle) return;
                    allAwards.push({ year, awardName, movieTitle });
                });
            }
        });

        return jsonResponse({ success: true, movies: allMovies, awards: allAwards });

    } catch (error) {
        return jsonResponse({ success: false, error: error.toString(), movies: [], awards: [] });
    }
}

// ─────────────────────────────────────────────
// sendMonthlyNewsletter — run on 1st of each month via trigger
// ─────────────────────────────────────────────
function sendMonthlyNewsletter() {
    const spreadsheet = SpreadsheetApp.openById(SHEET_ID);

    // Get subscribers
    const subSheet = spreadsheet.getSheetByName('Subscribers');
    if (!subSheet) return;
    const subscribers = subSheet.getDataRange().getValues().slice(1)
        .filter(row => row[1] && row[1].toString().trim() !== '');

    if (subscribers.length === 0) return;

    // Figure out the previous month
    const now = new Date();
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthName = prevMonth.toLocaleString('en-US', { month: 'long' });
    const prevMonthYear = prevMonth.getFullYear();

    // Gather movies added last month from the year tab
    // We use dateAdded column (col D) if available, otherwise include all from that year
    const yearSheet = spreadsheet.getSheetByName(prevMonthYear.toString());
    const monthMovies = [];

    if (yearSheet) {
        const rows = yearSheet.getDataRange().getValues().slice(1);
        rows.forEach(row => {
            if (!row[0]) return;
            const dateAdded = row[3] ? new Date(row[3]) : null;
            const inPrevMonth = dateAdded &&
                dateAdded.getMonth() === prevMonth.getMonth() &&
                dateAdded.getFullYear() === prevMonthYear;

            if (!dateAdded || inPrevMonth) {
                monthMovies.push({
                    title: row[0].toString().trim(),
                    score: parseInt(row[1]) || 0,
                    notes: row[2] ? row[2].toString().trim() : '',
                    requestedBy: row[4] ? row[4].toString().trim() : ''
                });
            }
        });
    }

    // Split requested movies out — they appear in their own section and not in the score sections
    const requestedMovies = monthMovies.filter(m => m.requestedBy);
    const nonRequestedMovies = monthMovies.filter(m => !m.requestedBy);

    // Categorize non-requested movies only
    const hotMovies  = nonRequestedMovies.filter(m => m.score === 2);
    const goodMovies = nonRequestedMovies.filter(m => m.score === 1);
    const mehMovies  = nonRequestedMovies.filter(m => m.score === 0);
    const badMovies  = nonRequestedMovies.filter(m => m.score === -1);
    const netScore   = monthMovies.reduce((sum, m) => sum + m.score, 0);

    // Fetch posters for hot, bad, and requested movies
    const posterCache = {};
    [...hotMovies, ...badMovies, ...requestedMovies].forEach(m => {
        if (!posterCache[m.title]) {
            posterCache[m.title] = fetchTmdbPoster(m.title);
        }
    });

    // Get new features from the Newsletter tab
    const newFeatures = getNewFeatures(spreadsheet);

    // Build and send email to each subscriber
    subscribers.forEach(row => {
        const firstName = row[0].toString().trim();
        const email = row[1].toString().trim();

        try {
            const html = buildEmailHtml({
                firstName,
                prevMonthName,
                prevMonthYear,
                monthMovies,
                requestedMovies,
                hotMovies,
                goodMovies,
                mehMovies,
                badMovies,
                netScore,
                posterCache,
                newFeatures,
                subscriberEmail: email
            });

            GmailApp.sendEmail(email, `The Joshening - ${prevMonthName} Edition`, '', {
                htmlBody: html,
                name: "Just Joshin' at the Movies"
            });

        } catch (err) {
            console.error(`Failed to send to ${email}: ${err}`);
        }
    });
}

// ─────────────────────────────────────────────
// getNewFeatures — reads Newsletter tab for "new feature" rows
// ─────────────────────────────────────────────
function getNewFeatures(spreadsheet) {
    const sheet = spreadsheet.getSheetByName('Newsletter');
    if (!sheet) return [];

    const rows = sheet.getDataRange().getValues().slice(1);
    const features = [];

    rows.forEach(row => {
        const type = (row[0] || '').toString().trim().toLowerCase();
        if (type === 'new feature' || type === 'announcement') {
            const title = (row[1] || '').toString().trim();
            const note = (row[2] || '').toString().trim();
            if (title) {
                features.push({ title, note });
            }
        }
    });

    return features;
}

// ─────────────────────────────────────────────
// fetchTmdbPoster — looks up poster URL from TMDB
// ─────────────────────────────────────────────
function fetchTmdbPoster(title) {
    try {
        const url = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(title)}&include_adult=false`;
        const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
        const data = JSON.parse(response.getContentText());
        const posterPath = data.results && data.results[0] && data.results[0].poster_path;
        return posterPath ? `${TMDB_IMG_BASE}${posterPath}` : null;
    } catch (e) {
        return null;
    }
}

// ─────────────────────────────────────────────
// buildEmailHtml — assembles the HTML email
// ─────────────────────────────────────────────
function buildEmailHtml({ firstName, prevMonthName, prevMonthYear, monthMovies, requestedMovies, hotMovies, goodMovies, mehMovies, badMovies, netScore, posterCache, newFeatures, subscriberEmail }) {

    const scoreColor = netScore >= 0 ? '#27ae60' : '#e74c3c';

    function escapeHtml(str) {
        return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // Helper: render a poster card for hot/bad/requests sections
    function posterCard(movie, showRequested) {
        const poster = posterCache[movie.title];
        const imgHtml = poster
            ? `<img src="${poster}" alt="${escapeHtml(movie.title)}" width="120" style="border-radius:6px;display:block;margin:0 auto 10px;">`
            : '';
        return `
        <td style="text-align:center;vertical-align:top;padding:0 16px 24px;width:160px;">
            ${imgHtml}
            <div style="font-size:14px;font-weight:600;color:#2c3e50;margin-bottom:6px;">${escapeHtml(movie.title)}</div>
            ${movie.notes ? `<div style="font-size:13px;color:#555;line-height:1.5;font-style:italic;">${escapeHtml(movie.notes)}</div>` : ''}
            ${showRequested && movie.requestedBy ? `<div style="font-size:12px;color:#764ba2;margin-top:6px;font-style:italic;">Requested by ${escapeHtml(movie.requestedBy)}</div>` : ''}
        </td>`;
    }

    // Helper: render a simple list row for score 1 and 0
    function listRow(movie) {
        return `<tr>
            <td style="padding:8px 0;border-bottom:1px solid #f1f3f4;">
                <div style="font-size:14px;font-weight:600;color:#2c3e50;">${escapeHtml(movie.title)}</div>
                ${movie.notes ? `<div style="font-size:13px;color:#555;line-height:1.5;font-style:italic;margin-top:3px;">${escapeHtml(movie.notes)}</div>` : ''}
            </td>
        </tr>`;
    }

    function escapeHtml(str) {
        return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // Hot section (score 2) — poster grid
    const hotSection = hotMovies.length === 0 ? '' : `
    <tr><td style="padding:24px 0 8px;">
        <h2 style="margin:0 0 16px;font-size:18px;color:#2c3e50;border-bottom:2px solid #667eea;padding-bottom:8px;">What's Hot</h2>
        <table style="width:100%;border-collapse:collapse;"><tr>
            ${hotMovies.map(m => posterCard(m, false)).join('')}
        </tr></table>
    </td></tr>`;

    const goodSection = goodMovies.length === 0 ? '' : `
    <tr><td style="padding:16px 0 8px;">
        <h2 style="margin:0 0 12px;font-size:18px;color:#2c3e50;border-bottom:2px solid #27ae60;padding-bottom:8px;">Worth Watching</h2>
        <table style="width:100%;border-collapse:collapse;">${goodMovies.map(listRow).join('')}</table>
    </td></tr>`;

    const mehSection = mehMovies.length === 0 ? '' : `
    <tr><td style="padding:16px 0 8px;">
        <h2 style="margin:0 0 12px;font-size:18px;color:#2c3e50;border-bottom:2px solid #f39c12;padding-bottom:8px;">Take It or Leave It</h2>
        <table style="width:100%;border-collapse:collapse;">${mehMovies.map(listRow).join('')}</table>
    </td></tr>`;

    const badSection = badMovies.length === 0 ? '' : `
    <tr><td style="padding:16px 0 8px;">
        <h2 style="margin:0 0 16px;font-size:18px;color:#2c3e50;border-bottom:2px solid #e74c3c;padding-bottom:8px;">What's Not</h2>
        <table style="width:100%;border-collapse:collapse;"><tr>
            ${badMovies.map(m => posterCard(m, false)).join('')}
        </tr></table>
    </td></tr>`;

    const requestsSection = (!requestedMovies || requestedMovies.length === 0) ? '' : `
    <tr><td style="padding:24px 0 8px;">
        <h2 style="margin:0 0 16px;font-size:18px;color:#2c3e50;border-bottom:2px solid #764ba2;padding-bottom:8px;">Requests</h2>
        <table style="width:100%;border-collapse:collapse;"><tr>
            ${requestedMovies.map(m => posterCard(m, true)).join('')}
        </tr></table>
    </td></tr>`;

    const newFeaturesSection = (!newFeatures || newFeatures.length === 0) ? '' : `
    <tr><td style="padding:24px 0 8px;">
        <h2 style="margin:0 0 16px;font-size:18px;color:#2c3e50;border-bottom:2px solid #764ba2;padding-bottom:8px;">New Features and Announcements</h2>
        <table style="width:100%;border-collapse:collapse;">
            ${newFeatures.map(f => `<tr>
                <td style="padding:8px 0;border-bottom:1px solid #f1f3f4;">
                    <div style="font-size:14px;font-weight:600;color:#2c3e50;">${escapeHtml(f.title)}</div>
                    ${f.note ? `<div style="font-size:13px;color:#555;line-height:1.5;margin-top:3px;">${escapeHtml(f.note)}</div>` : ''}
                </td>
            </tr>`).join('')}
        </table>
    </td></tr>`;

    const unsubscribeNote = `<tr><td style="padding:24px 0 0;text-align:center;font-size:12px;color:#aaa;">
        You're receiving this because you signed up at <a href="${SITE_URL}" style="color:#667eea;">${SITE_URL}</a>.<br>
        <a href="https://script.google.com/macros/s/AKfycbzR_o8AXukODSdmk7t4XNdKcaujboBWlspoqcuYBi7I8KgozKE37wVmfcpVJR-t2FuNNA/exec?action=unsubscribe&email=${encodeURIComponent(subscriberEmail || '')}" style="color:#aaa;">Unsubscribe</a>
    </td></tr>`;

    return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:32px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:white;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

    <!-- Header -->
    <tr><td style="background:linear-gradient(135deg,#2c3e50,#34495e);padding:32px 40px;text-align:center;">
        <h1 style="margin:0 0 6px;font-size:24px;"><a href="${SITE_URL}" style="color:white;text-decoration:none;">Just Joshin' at the Movies</a></h1>
        <p style="margin:0;color:rgba(255,255,255,0.85);font-size:14px;">${prevMonthName} ${prevMonthYear} Update</p>
    </td></tr>

    <!-- Greeting + summary -->
    <tr><td style="padding:32px 40px 0;">
        <p style="margin:0 0 20px;font-size:15px;color:#444;">Hey ${escapeHtml(firstName)},</p>
        <p style="margin:0 0 20px;font-size:15px;color:#444;line-height:1.6;">Here's your monthly update from The Joshening — your source for keeping up to date with what movies Josh has been watching.</p>
        <p style="margin:0 0 24px;font-size:15px;color:#444;line-height:1.6;">${monthMovies.length === 0 ? 'A quiet month — nothing new to report.' : `Josh watched ${monthMovies.length} movie${monthMovies.length !== 1 ? 's' : ''} last month with a net score of <strong style="color:${scoreColor};">${netScore}</strong>.`}</p>
        <table style="width:100%;border-collapse:collapse;">
            ${newFeaturesSection}
            ${requestsSection}
            ${hotSection}
            ${goodSection}
            ${mehSection}
            ${badSection}
            ${unsubscribeNote}
        </table>
    </td></tr>

    <!-- Footer -->
    <tr><td style="padding:24px 40px;text-align:center;background:#f8f9fa;border-top:1px solid #e9ecef;">
        <a href="${SITE_URL}" style="color:#667eea;font-size:13px;text-decoration:none;">Visit the full site →</a>
    </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

// ─────────────────────────────────────────────
// sendYearInReview — manually triggered year-end summary newsletter
// ─────────────────────────────────────────────
function sendYearInReview() {
    const spreadsheet = SpreadsheetApp.openById(SHEET_ID);

    // Get subscribers
    const subSheet = spreadsheet.getSheetByName('Subscribers');
    if (!subSheet) { Logger.log('No Subscribers sheet found.'); return; }
    const subscribers = subSheet.getDataRange().getValues().slice(1)
        .filter(row => row[1] && row[1].toString().trim() !== '');
    if (subscribers.length === 0) { Logger.log('No subscribers found.'); return; }

    // Use current year
    const year = new Date().getFullYear();
    const yearSheet = spreadsheet.getSheetByName(year.toString());
    const allMovies = [];

    if (yearSheet) {
        yearSheet.getDataRange().getValues().slice(1).forEach(row => {
            if (!row[0]) return;
            allMovies.push({
                title: row[0].toString().trim(),
                score: parseInt(row[1]) || 0,
                notes: row[2] ? row[2].toString().trim() : '',
                requestedBy: row[4] ? row[4].toString().trim() : ''
            });
        });
    }

    // Tally scores
    const total = allMovies.length;
    const count2  = allMovies.filter(m => m.score === 2).length;
    const count1  = allMovies.filter(m => m.score === 1).length;
    const count0  = allMovies.filter(m => m.score === 0).length;
    const countN1 = allMovies.filter(m => m.score === -1).length;
    const netScore = allMovies.reduce((sum, m) => sum + m.score, 0);

    // Fetch posters for score 2 and -1 movies
    const posterCache = {};
    allMovies.filter(m => m.score === 2 || m.score === -1).forEach(m => {
        if (!posterCache[m.title]) posterCache[m.title] = fetchTmdbPoster(m.title);
    });

    subscribers.forEach(row => {
        const firstName = row[0].toString().trim();
        const email = row[1].toString().trim();
        try {
            const html = buildYearInReviewHtml({
                firstName, year, total,
                count2, count1, count0, countN1, netScore,
                allMovies, posterCache,
                subscriberEmail: email
            });
            GmailApp.sendEmail(email, `The Joshening - ${year}: A Year in Review`, '', {
                htmlBody: html,
                name: "Just Joshin' at the Movies"
            });
            Logger.log(`Sent year in review to ${email}`);
        } catch (err) {
            Logger.log(`Failed to send to ${email}: ${err}`);
        }
    });

    Logger.log(`Year in review sent to ${subscribers.length} subscriber(s).`);
}

function buildYearInReviewHtml({ firstName, year, total, count2, count1, count0, countN1, netScore, allMovies, posterCache, subscriberEmail }) {
    const scoreColor = netScore >= 0 ? '#27ae60' : '#e74c3c';

    function escapeHtml(str) {
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function posterCard(movie) {
        const poster = posterCache[movie.title];
        const imgHtml = poster
            ? `<img src="${poster}" alt="${escapeHtml(movie.title)}" width="120" style="border-radius:6px;display:block;margin:0 auto 10px;">`
            : '';
        return `
        <td style="text-align:center;vertical-align:top;padding:0 16px 24px;width:160px;">
            ${imgHtml}
            <div style="font-size:14px;font-weight:600;color:#2c3e50;margin-bottom:4px;">${escapeHtml(movie.title)}</div>
            ${movie.notes ? `<div style="font-size:13px;color:#555;line-height:1.5;font-style:italic;">${escapeHtml(movie.notes)}</div>` : ''}
        </td>`;
    }

    const hotMovies = allMovies.filter(m => m.score === 2);
    const badMovies = allMovies.filter(m => m.score === -1);

    const hotSection = hotMovies.length === 0 ? '' : `
    <tr><td style="padding:24px 0 8px;">
        <h2 style="margin:0 0 16px;font-size:18px;color:#2c3e50;border-bottom:2px solid #667eea;padding-bottom:8px;">The Best of ${year}</h2>
        <table style="width:100%;border-collapse:collapse;"><tr>
            ${hotMovies.map(posterCard).join('')}
        </tr></table>
    </td></tr>`;

    const badSection = badMovies.length === 0 ? '' : `
    <tr><td style="padding:16px 0 8px;">
        <h2 style="margin:0 0 16px;font-size:18px;color:#2c3e50;border-bottom:2px solid #e74c3c;padding-bottom:8px;">The Worst of ${year}</h2>
        <table style="width:100%;border-collapse:collapse;"><tr>
            ${badMovies.map(posterCard).join('')}
        </tr></table>
    </td></tr>`;

    const unsubscribeNote = `<tr><td style="padding:24px 0 0;text-align:center;font-size:12px;color:#aaa;">
        You're receiving this because you signed up at <a href="${SITE_URL}" style="color:#667eea;">${SITE_URL}</a>.<br>
        <a href="https://script.google.com/macros/s/AKfycbzR_o8AXukODSdmk7t4XNdKcaujboBWlspoqcuYBi7I8KgozKE37wVmfcpVJR-t2FuNNA/exec?action=unsubscribe&email=${encodeURIComponent(subscriberEmail || '')}" style="color:#aaa;">Unsubscribe</a>
    </td></tr>`;

    return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:32px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:white;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

    <tr><td style="background:linear-gradient(135deg,#2c3e50,#34495e);padding:32px 40px;text-align:center;">
        <h1 style="margin:0 0 6px;font-size:24px;"><a href="${SITE_URL}" style="color:white;text-decoration:none;">Just Joshin' at the Movies</a></h1>
        <p style="margin:0;color:rgba(255,255,255,0.85);font-size:14px;">${year}: A Year in Review</p>
    </td></tr>

    <tr><td style="padding:32px 40px 0;">

        <p style="margin:0 0 20px;font-size:15px;color:#444;">Hey ${escapeHtml(firstName)},</p>
        <p style="margin:0 0 24px;font-size:15px;color:#444;line-height:1.6;">Here's your <strong>Year in Review</strong> from The Joshening. ${year} is in the books — here's how it all shook out.</p>

        <!-- Year totals -->
        <table style="width:100%;border-collapse:collapse;background:#f8f9fa;border-radius:8px;overflow:hidden;margin-bottom:28px;">
            <tr><td colspan="2" style="padding:12px 16px 8px;font-weight:700;font-size:15px;color:#2c3e50;border-bottom:2px solid #667eea;">${year} By the Numbers</td></tr>
            <tr>
                <td style="padding:10px 16px;font-size:14px;color:#555;border-bottom:1px solid #e9ecef;">Movies Watched</td>
                <td style="padding:10px 16px;font-size:14px;font-weight:700;color:#2c3e50;text-align:right;border-bottom:1px solid #e9ecef;">${total}</td>
            </tr>
            <tr>
                <td style="padding:10px 16px;font-size:14px;color:#555;border-bottom:1px solid #e9ecef;">Net Score</td>
                <td style="padding:10px 16px;font-size:14px;font-weight:700;color:${scoreColor};text-align:right;border-bottom:1px solid #e9ecef;">${netScore}</td>
            </tr>
            <tr>
                <td style="padding:10px 16px;font-size:14px;color:#555;border-bottom:1px solid #e9ecef;">Score 2 (Must Watch)</td>
                <td style="padding:10px 16px;font-size:14px;font-weight:700;color:#27ae60;text-align:right;border-bottom:1px solid #e9ecef;">${count2}</td>
            </tr>
            <tr>
                <td style="padding:10px 16px;font-size:14px;color:#555;border-bottom:1px solid #e9ecef;">Score 1 (Worth Watching)</td>
                <td style="padding:10px 16px;font-size:14px;font-weight:700;color:#5cb85c;text-align:right;border-bottom:1px solid #e9ecef;">${count1}</td>
            </tr>
            <tr>
                <td style="padding:10px 16px;font-size:14px;color:#555;border-bottom:1px solid #e9ecef;">Score 0 (Take It or Leave It)</td>
                <td style="padding:10px 16px;font-size:14px;font-weight:700;color:#f0ad4e;text-align:right;border-bottom:1px solid #e9ecef;">${count0}</td>
            </tr>
            <tr>
                <td style="padding:10px 16px;font-size:14px;color:#555;">Score -1 (Skip It)</td>
                <td style="padding:10px 16px;font-size:14px;font-weight:700;color:#d9534f;text-align:right;">${countN1}</td>
            </tr>
        </table>

        <table style="width:100%;border-collapse:collapse;">

            <!-- A Special Note from Josh -->
            <tr><td style="padding:0 0 24px;">
                <h2 style="margin:0 0 16px;font-size:18px;color:#2c3e50;border-bottom:2px solid #764ba2;padding-bottom:8px;">A Special Note from Josh</h2>
                <p style="font-size:15px;color:#444;line-height:1.6;font-style:italic;">[Placeholder — Josh's personal note for the year goes here.]</p>
            </td></tr>

            ${hotSection}
            ${badSection}
            ${unsubscribeNote}

        </table>
    </td></tr>

    <tr><td style="padding:24px 40px;text-align:center;background:#f8f9fa;border-top:1px solid #e9ecef;">
        <a href="${SITE_URL}" style="color:#667eea;font-size:13px;text-decoration:none;">Visit the full site →</a>
    </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

// ─────────────────────────────────────────────
// setupMonthlyTrigger — run this ONCE manually to install the trigger
// ─────────────────────────────────────────────
function setupMonthlyTrigger() {
    // Delete any existing triggers for sendMonthlyNewsletter to avoid duplicates
    ScriptApp.getProjectTriggers().forEach(trigger => {
        if (trigger.getHandlerFunction() === 'sendMonthlyNewsletter') {
            ScriptApp.deleteTrigger(trigger);
        }
    });

    // Fire on the 1st of every month between 8-9am
    ScriptApp.newTrigger('sendMonthlyNewsletter')
        .timeBased()
        .onMonthDay(1)
        .atHour(8)
        .create();
}

// ─────────────────────────────────────────────
// Utility
// ─────────────────────────────────────────────
function jsonResponse(obj) {
    return ContentService
        .createTextOutput(JSON.stringify(obj))
        .setMimeType(ContentService.MimeType.JSON);
}

// ─────────────────────────────────────────────
// sendLaunchEmail — run ONCE to send the launch email to all subscribers
// ─────────────────────────────────────────────
function sendLaunchEmail() {
    const spreadsheet = SpreadsheetApp.openById(SHEET_ID);
    const subSheet = spreadsheet.getSheetByName('Subscribers');
    if (!subSheet) {
        Logger.log('No Subscribers sheet found.');
        return;
    }

    const subscribers = subSheet.getDataRange().getValues().slice(1)
        .filter(row => row[1] && row[1].toString().trim() !== '');

    if (subscribers.length === 0) {
        Logger.log('No subscribers found.');
        return;
    }

    const poster1 = fetchTmdbPoster('Nirvanna the Band the Show the Movie');
    const poster2 = fetchTmdbPoster('Drive Angry');

    subscribers.forEach(row => {
        const firstName = row[0].toString().trim();
        const email = row[1].toString().trim();

        try {
            const html = buildLaunchEmailHtml(firstName, poster1, poster2);
            GmailApp.sendEmail(email, "The Joshening Has Launched!", '', {
                htmlBody: html,
                name: "Just Joshin' at the Movies"
            });
            Logger.log(`Sent launch email to ${email}`);
        } catch (err) {
            Logger.log(`Failed to send to ${email}: ${err}`);
        }
    });

    Logger.log(`Launch email sent to ${subscribers.length} subscriber(s).`);
}

function buildLaunchEmailHtml(firstName, poster1, poster2) {
    function escapeHtml(str) {
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function movieBlock(title, score, notes, poster) {
        const scoreColor = score >= 1 ? '#27ae60' : '#e74c3c';
        const imgHtml = poster
            ? `<img src="${poster}" alt="${escapeHtml(title)}" width="120" style="border-radius:6px;display:block;margin:0 0 12px;">`
            : '';
        return `
        <table style="width:100%;border-collapse:collapse;margin-bottom:28px;">
            <tr>
                <td style="vertical-align:top;padding-right:20px;width:140px;">${imgHtml}</td>
                <td style="vertical-align:top;">
                    <div style="font-size:16px;font-weight:700;color:#2c3e50;margin-bottom:4px;">${escapeHtml(title)}</div>
                    <div style="font-size:13px;font-weight:600;color:${scoreColor};margin-bottom:8px;">Score: ${score}</div>
                    <div style="font-size:14px;color:#555;line-height:1.6;font-style:italic;">${escapeHtml(notes)}</div>
                </td>
            </tr>
        </table>`;
    }

    return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:32px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:white;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

    <tr><td style="background:linear-gradient(135deg,#2c3e50,#34495e);padding:32px 40px;text-align:center;">
        <h1 style="margin:0 0 6px;font-size:24px;"><a href="${SITE_URL}" style="color:white;text-decoration:none;">Just Joshin' at the Movies</a></h1>
        <p style="margin:0;color:rgba(255,255,255,0.85);font-size:14px;">The Joshening Has Launched!</p>
    </td></tr>

    <tr><td style="padding:32px 40px;">

        <p style="margin:0 0 24px;font-size:15px;color:#444;line-height:1.6;">Congratulations, ${escapeHtml(firstName)}!!</p>

        <p style="margin:0 0 24px;font-size:15px;color:#444;line-height:1.6;">You are a founding member of <strong>The Joshening</strong> — a monthly newsletter providing you all the recent activity on Just Joshin' At the Movies.</p>

        <p style="margin:0 0 28px;font-size:15px;color:#444;line-height:1.6;">You'll receive updates on the first of every month highlighting some of the best and worst of what Josh is watching. Stay tuned so you don't miss gems like these:</p>

        ${movieBlock('Nirvanna the Band the Show the Movie', 2, "I'd watch this over Avengers: Endgame any day.", poster1)}
        ${movieBlock('Drive Angry', -1, "Worst Nic Cage movie I've ever seen. Amber Heard co-stars and is somehow the only person in the movie who doesn't shit the bed.", poster2)}

        <p style="margin:28px 0 0;font-size:15px;color:#444;line-height:1.6;">Don't forget to visit the site regularly as we (Josh) are always adding new features to make the site a better-than-average experience. Please don't unsubscribe, it will hurt our (Josh's) feelings.</p>

    </td></tr>

    <tr><td style="padding:20px 40px;text-align:center;background:#f8f9fa;border-top:1px solid #e9ecef;">
        <a href="${SITE_URL}" style="color:#667eea;font-size:13px;text-decoration:none;">Visit the full site →</a>
    </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

// ─────────────────────────────────────────────
// sendTestNewsletter — preview upcoming newsletter, sends only to Josh
// ─────────────────────────────────────────────
function sendTestNewsletter() {
    const spreadsheet = SpreadsheetApp.openById(SHEET_ID);

    const now = new Date();
    const currentMonthName = now.toLocaleString('en-US', { month: 'long' });
    const currentYear = now.getFullYear();

    // Read current month's movies (preview of upcoming newsletter)
    const yearSheet = spreadsheet.getSheetByName(currentYear.toString());
    const monthMovies = [];

    if (yearSheet) {
        const rows = yearSheet.getDataRange().getValues().slice(1);
        rows.forEach(row => {
            if (!row[0]) return;
            const dateAdded = row[3] ? new Date(row[3]) : null;
            const inCurrentMonth = dateAdded &&
                dateAdded.getMonth() === now.getMonth() &&
                dateAdded.getFullYear() === currentYear;

            if (!dateAdded || inCurrentMonth) {
                monthMovies.push({
                    title: row[0].toString().trim(),
                    score: parseInt(row[1]) || 0,
                    notes: row[2] ? row[2].toString().trim() : '',
                    requestedBy: row[4] ? row[4].toString().trim() : ''
                });
            }
        });
    }

    // Split requested movies out
    const requestedMovies = monthMovies.filter(m => m.requestedBy);
    const nonRequestedMovies = monthMovies.filter(m => !m.requestedBy);

    const hotMovies  = nonRequestedMovies.filter(m => m.score === 2);
    const goodMovies = nonRequestedMovies.filter(m => m.score === 1);
    const mehMovies  = nonRequestedMovies.filter(m => m.score === 0);
    const badMovies  = nonRequestedMovies.filter(m => m.score === -1);
    const netScore   = monthMovies.reduce((sum, m) => sum + m.score, 0);

    // Fetch posters
    const posterCache = {};
    [...hotMovies, ...badMovies, ...requestedMovies].forEach(m => {
        if (!posterCache[m.title]) {
            posterCache[m.title] = fetchTmdbPoster(m.title);
        }
    });

    // Pull new features
    const newFeatures = getNewFeatures(spreadsheet);

    const html = buildEmailHtml({
        firstName: 'Josh',
        prevMonthName: currentMonthName,
        prevMonthYear: currentYear,
        monthMovies,
        requestedMovies,
        hotMovies,
        goodMovies,
        mehMovies,
        badMovies,
        netScore,
        posterCache,
        newFeatures
    });

    GmailApp.sendEmail(
        'josh.kaltenbronn@gmail.com',
        `TEST PREVIEW — The Joshening - ${currentMonthName} Edition`,
        '',
        { htmlBody: html, name: "Just Joshin' at the Movies" }
    );

    Logger.log(`Test preview sent to josh.kaltenbronn@gmail.com — ${monthMovies.length} movies, ${requestedMovies.length} requested`);
}
