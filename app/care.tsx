/** 有人提到不想活或傷害自己時，請對方現在就找真的人。判斷的規則是 ask.ts 的 needsCare。 */
export function Care() {
  return <div className="ask-care" role="alert">
    <p>謝謝你願意說出來。這件事比讀易經重要得多，而我只是程式，沒辦法好好陪你。</p>
    <p>請現在就找一個真的人說說話，家人、朋友，或是下面的專線都可以。</p>
    <a href="tel:1925"><b>1925</b>安心專線，24 小時免費</a>
    <a href="tel:119"><b>119</b>有立即的危險時</a>
    <small>不在台灣的話，請撥打當地的緊急電話。</small>
  </div>;
}
