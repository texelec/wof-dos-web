// js-dos yields the emulator worker by bouncing a "sync-sleep" message off the
// page, and re-bounces until a timed sleep expires: ~12,000 round trips per
// second. Safari leaks memory on that traffic until the tab crashes, so the
// worker wakes itself with a timer instead (the page only echoed the message).
const wakeCode = 'if(worker){postMessage({name:"ws-sync-sleep",props:{sessionId:Module.sessionId}})}';
const wakePatch = "if(worker){setTimeout(function(){Module.receive({data:{name:\"wc-sync-sleep\"," +
  "props:{sessionId:Module.sessionId}}})},Module.wakeUpAt===undefined?0:Math.max(0,Module.wakeUpAt-Date.now()))}";

export function patchWdosboxJs(source) {
  if (source.split(wakeCode).length !== 2) throw new Error("js-dos sync sleep not found; check the pinned js-dos version.");
  return source.replace(wakeCode, wakePatch);
}
