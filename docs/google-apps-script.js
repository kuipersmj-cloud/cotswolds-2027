/**
 * Cotswolds March 2027 — Google Sheets Two-Way PC <-> Phone Sync Script
 *
 * 2-MINUTE SETUP (100% Free, Zero Login on Phone):
 * 1. Open Google Sheets and create a blank spreadsheet named "Cotswolds 2027 Sync".
 * 2. Click Extensions -> Apps Script.
 * 3. Delete the placeholder code and paste this entire script.
 * 4. (Optional) Set SYNC_PASSCODE below (e.g. 'minster2027') for extra privacy.
 * 5. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 6. Copy the Web App URL (ending in /exec) and paste it inside the app's Sync & Backup modal.
 * 7. Tap "Copy Magic Phone Link" on your PC and text/email it to your phone — 1 tap connects both devices!
 */

var SHEET_NAME = 'Cotswolds2027_State';
var SYNC_PASSCODE = ''; // Optional: e.g. 'minster2027'

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getOrCreateSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['key', 'updated_at', 'payload_json']);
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
    if (String(rows[i][0]) === 'cotswolds_2027' && rows[i][2]) {
      try {
        return JSON.parse(rows[i][2]);
      } catch (e) {
        return null;
      }
    }
  }
  return null;
}

function doGet(e) {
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

    var rowData = [
      'cotswolds_2027',
      String(incoming.updatedAt || new Date().toISOString()),
      JSON.stringify(incoming),
    ];

    if (rowNum) {
      sheet.getRange(rowNum, 1, 1, 3).setValues([rowData]);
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
