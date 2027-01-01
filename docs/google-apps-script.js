/**
 * Cotswolds March 2027 — Google Sheets Two-Way PC <-> Phone Sync Script (v2 — Auto-Chunked)
 *
 * Automatically splits large trip JSON across multiple 40,000-character cells so it
 * never hits Google Sheets' 50,000-character-per-cell limit.
 *
 * SETUP / UPDATE (takes 1 minute):
 * 1. Open your Google Sheet (e.g. "Cotswolds 2027 Sync") — IMPORTANT: start from a Google Sheet,
 *    NOT standalone script.google.com!
 * 2. Click Extensions -> Apps Script.
 * 3. Select all, delete, and paste this entire script, then click Save (Ctrl+S / Cmd+S).
 * 4. (Optional) Set SYNC_PASSCODE below (e.g. 'minster2027').
 * 5. Click Deploy -> New deployment (or Manage deployments -> Edit -> New version):
 *      - Type: Web app
 *      - Execute as: Me
 *      - Who has access: Anyone   <-- MUST be "Anyone" (NOT "Only myself" or "Anyone with Google account")
 * 6. Authorize permissions if prompted (Advanced -> Go to project -> Allow).
 * 7. Copy the Web App URL ending in /exec and paste it into the app's Sync modal.
 */

var SHEET_NAME = 'Cotswolds2027_State';
var SYNC_PASSCODE = ''; // Optional: e.g. 'minster2027'
var CHUNK_SIZE = 40000; // Safely below Google Sheets' 50,000 char/cell limit

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getOrCreateSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      'This script is not bound to a Google Sheet. Create it from inside a Google Sheet via Extensions -> Apps Script.'
    );
  }
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['key', 'updated_at', 'payload_chunk_1', 'payload_chunk_2', 'payload_chunk_3']);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function checkAuth(passcode) {
  if (!SYNC_PASSCODE) return true;
  return String(passcode || '').trim() === String(SYNC_PASSCODE).trim();
}

function readState(sheet) {
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === 'cotswolds_2027') {
      // Reassemble all non-empty chunks starting at column C (index 2)
      var combined = '';
      for (var c = 2; c < rows[i].length; c++) {
        if (rows[i][c]) {
          combined += String(rows[i][c]);
        }
      }
      if (!combined) return null;
      try {
        return JSON.parse(combined);
      } catch (e) {
        return null;
      }
    }
  }
  return null;
}

function splitIntoChunks(str, size) {
  var chunks = [];
  for (var i = 0; i < str.length; i += size) {
    chunks.push(str.slice(i, i + size));
  }
  return chunks.length ? chunks : [''];
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    if (!checkAuth(params.passcode)) {
      return jsonOut({ ok: false, error: 'Invalid sync passcode.' });
    }
    var sheet = getOrCreateSheet();
    var state = readState(sheet);
    return jsonOut({
      ok: true,
      state: state,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!checkAuth(body.passcode)) {
      return jsonOut({ ok: false, error: 'Invalid sync passcode.' });
    }
    var incoming = body.state;
    if (!incoming || typeof incoming !== 'object') {
      return jsonOut({ ok: false, error: 'Missing state payload.' });
    }

    var sheet = getOrCreateSheet();
    var existingRows = sheet.getDataRange().getValues();
    var rowNum = null;
    for (var i = 1; i < existingRows.length; i++) {
      if (String(existingRows[i][0]) === 'cotswolds_2027') {
        rowNum = i + 1;
        break;
      }
    }

    var serialized = JSON.stringify(incoming);
    var chunks = splitIntoChunks(serialized, CHUNK_SIZE);
    var rowData = [
      'cotswolds_2027',
      String(incoming.updatedAt || new Date().toISOString()),
    ].concat(chunks);

    // Clear any leftover trailing columns on the existing row before writing new chunks
    var maxCols = Math.max(sheet.getLastColumn(), rowData.length);
    while (rowData.length < maxCols) {
      rowData.push('');
    }

    if (rowNum) {
      sheet.getRange(rowNum, 1, 1, rowData.length).setValues([rowData]);
    } else {
      sheet.appendRow(rowData);
    }

    return jsonOut({
      ok: true,
      state: incoming,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
