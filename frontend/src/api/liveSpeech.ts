export function liveSpeech(
  stream: MediaStream,
  lang: string,
  field: string,
  partial: (text: string) => void,
) {
  const url = new URL(
    (import.meta.env.VITE_API_URL || "").replace(/\/$/, "") + "/voice/stream",
    location.href,
  );
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.search = new URLSearchParams({ lang, field }).toString();
  const context = new AudioContext({ sampleRate: 16000 });
  const socket = new WebSocket(url);
  const source = context.createMediaStreamSource(stream);
  const node = context.createScriptProcessor(2048, 1, 1);
  const queued: ArrayBuffer[] = [];
  type Result = { transcript: string; matched: { field: string; value: string } | null };
  let resolve!: (value: Result | null) => void;
  const result = new Promise<Result | null>((r) => {
    resolve = r;
  });
  let stopped = false;
  const close = () => {
    if (stopped) return;
    stopped = true;
    source.disconnect();
    node.disconnect();
    void context.close();
    socket.close();
    resolve(null);
  };
  socket.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data);
      if (typeof message.transcript !== "string") return;
      if (message.final) {
        resolve(message);
        close();
      } else partial(message.transcript);
    } catch {
      close();
    }
  };
  socket.onclose = close;
  socket.onerror = close;
  socket.onopen = () => {
    for (const frame of queued) socket.send(frame);
    queued.length = 0;
  };
  node.onaudioprocess = (event) => {
    if (stopped) return;
    const samples = event.inputBuffer.getChannelData(0);
    const pcm = Int16Array.from(samples, (x) =>
      Math.max(-32768, Math.min(32767, x * 32768)),
    ).buffer;
    if (socket.readyState === WebSocket.OPEN) socket.send(pcm);
    else if (queued.length < 24) queued.push(pcm);
    else close();
  };
  source.connect(node);
  node.connect(context.destination);
  void context.resume().catch(close);
  return {
    close,
    async finish() {
      node.disconnect();
      source.disconnect();
      if (socket.readyState !== WebSocket.OPEN) {
        close();
        return null;
      }
      socket.send(new ArrayBuffer(0));
      const timer = setTimeout(close, 1800);
      try {
        return await result;
      } finally {
        clearTimeout(timer);
        close();
      }
    },
  };
}
