/**
 * DPD 발음 음성 — /audio/dpd/m/<낱말>.mp3 (남자) · /audio/dpd/f/<낱말>.mp3 (여자)
 *
 * Cloudflare Pages Function. R2 버킷(Pages 설정의 바인딩 이름 DPD_AUDIO)에서 mp3 를 꺼내 보낸다.
 * 음성은 .github/workflows/dpd-audio-upload.yml 이 버킷의 dpd/ 아래에 올린다.
 * 음성 파일은 사이트 파일 수(2만 개 한도)에 들어가지 않는다.
 */
export async function onRequestGet({ request, env }) {
  if (!env.DPD_AUDIO)
    return new Response("audio not configured", { status: 503 });
  const path = new URL(request.url).pathname.replace(/^\/audio\/dpd\//, "");
  let key;
  try {
    key = decodeURIComponent(path).normalize("NFC");
  } catch {
    return new Response("bad path", { status: 400 });
  }
  if (!/^[mf]\/[^/]+\.mp3$/.test(key))
    return new Response("not found", { status: 404 });
  const obj = await env.DPD_AUDIO.get(`dpd/${key}`);
  if (!obj) return new Response("not found", { status: 404 });
  return new Response(obj.body, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=2592000",
      ETag: obj.httpEtag,
    },
  });
}
