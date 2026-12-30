/*
 * 모아 AI 연결부
 * -------------------------------------------------------------
 * enabled를 false로 두면 AI 없이 동작합니다(규칙 기반 힌트, 필기는 제출만).
 * AI를 연결하려면:
 *   1) server/proxy.js 를 실행하거나, 같은 형식의 서버를 만듭니다.
 *      (API 키는 반드시 서버에만 두세요. 브라우저 코드에 넣으면 누구나 볼 수 있습니다.)
 *   2) 아래 endpoint 에 서버 주소를 넣고 enabled 를 true 로 바꿉니다.
 *
 * 페이지는 MoaAI.chat(messages, {images}) 하나만 부릅니다.
 *   messages: [{role:"user"|"assistant", content:"..."}]
 *   images:   손글씨 PNG Blob 배열 (필기 채점 때만)
 *   반환값:   AI가 쓴 답(문자열). JSON을 요청한 경우 JSON 문자열을 돌려주면 됩니다.
 *
 * 페이지가 AI를 쓰는 곳은 세 군데입니다.
 *   - 교사: 수업 정보로 GBS 시나리오 만들기 (JSON)
 *   - 학생: 손글씨 풀이 채점 {"read","correct","error"} (JSON + 이미지)
 *   - 학생: AI 코치 대화 (일반 문장)
 */
window.MoaAI = {
  enabled: false,
  endpoint: "", // 예: "https://your-server.example.com/api/moa"

  async chat(messages, { images = [] } = {}) {
    const imgs = await Promise.all(images.map(blobToBase64));
    const res = await fetch(this.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, images: imgs }),
    });
    if (!res.ok) throw Object.assign(new Error("AI 서버 오류 " + res.status), { code: res.status === 429 ? "rate_limited" : "server_error" });
    const data = await res.json();
    return data.text;
  },
};

function blobToBase64(blob) {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = fail;
    r.readAsDataURL(blob);
  });
}
