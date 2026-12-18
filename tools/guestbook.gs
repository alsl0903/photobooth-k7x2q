// 혜미니의 포토부스 방명록: 구글 시트 > 확장 프로그램 > Apps Script 에 붙여 넣고 웹 앱으로 배포해요.
function doPost(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(['시간', '이름', '한마디']);
  let data = {};
  try { data = JSON.parse(e.postData.contents); } catch (err) {}
  // =, +, -, @ 로 시작하면 수식으로 실행되지 않게 막아요.
  const clean = (v, max) => {
    const t = String(v || '').trim().slice(0, max);
    return /^[=+\-@]/.test(t) ? "'" + t : t;
  };
  const name = clean(data.name, 20);
  if (name) sheet.appendRow([new Date(), name, clean(data.msg, 200)]);
  return ContentService.createTextOutput('ok');
}
