/**
 * Google Apps Script untuk JurnalCheck Logging
 * ==================================================
 * Cara pakai:
 * 1. Buat Google Spreadsheet baru, buat tab baru dengan nama "Logs"
 * 2. Di tab itu, buat header di Row 1: 
 *    timestamp | ip | location | isp | user_agent | query | input_type | result | risk_score
 * 3. Klik Extensions > Apps Script
 * 4. Paste kode di bawah ini ke editor Apps Script
 * 5. Save file
 * 6. Deploy > New Deployment > Web App
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 7. Salin URL Web App yang muncul, paste di aplikasi JurnalCheck (menu Pengaturan)
 */

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("Logs") || ss.insertSheet("Logs");
  
  // Setup headers if new
  if (sheet.getLastRow() === 0) {
    sheet.append(["timestamp", "ip", "location", "isp", "user_agent", "query", "input_type", "result", "risk_score"]);
  }
  
  try {
    var data = JSON.parse(e.postData.contents);
    sheet.append([
      data.timestamp,
      data.ip,
      data.location,
      data.isp,
      data.userAgent ? data.userAgent.substring(0, 100) : '',
      data.query,
      data.inputType,
      data.result,
      data.riskScore
    ]);
    
    return ContentService.createTextOutput(JSON.stringify({ status: "success" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ status: "ok", message: "JurnalCheck logging endpoint aktif" }))
    .setMimeType(ContentService.MimeType.JSON);
}
