// The hero moment: an instrument window showing the real CodeMind workspace -
// file tree, editor with a small app, terminal running `npm run dev`, the AI
// reply, and the resulting preview. Built in code on the night ramp; the only
// color is the green live signal and the code's own syntax tones.
// No text below 11px.

const FILES: { name: string; depth: number; active?: boolean }[] = [
  { name: "index.html", depth: 0, active: true },
  { name: "styles.css", depth: 0 },
  { name: "app.js", depth: 0 },
  { name: "server.mjs", depth: 0 },
];

const CODE: { n: number; t: React.ReactNode }[] = [
  { n: 1, t: <><span className="text-[#7ea6ff]">const</span> [<span className="text-[#eef0f5]">count</span>, setCount] = <span className="text-[#a3a9b8]">useState</span>(<span className="text-[#7ee0b0]">0</span>)</> },
  { n: 2, t: <> </> },
  { n: 3, t: <><span className="text-[#7ea6ff]">export default function</span> <span className="text-[#ffd98a]">Counter</span>() {"{"}</> },
  { n: 4, t: <>  <span className="text-[#7ea6ff]">return</span> (</> },
  { n: 5, t: <>    &lt;<span className="text-[#8fb8ff]">button</span> <span className="text-[#c9a6ff]">onClick</span>={"{"}() =&gt; setCount(c =&gt; c + <span className="text-[#7ee0b0]">1</span>){"}"}&gt;</> },
  { n: 6, t: <>      count is {"{"}count{"}"}</> },
  { n: 7, t: <>    &lt;/<span className="text-[#8fb8ff]">button</span>&gt;</> },
  { n: 8, t: <>  )</> },
  { n: 9, t: <>{"}"}</> },
];

export function WorkspacePreview() {
  return (
    <div
      className="night relative overflow-hidden rounded-[16px] border border-night-line bg-night shadow-[0_24px_60px_-24px_rgba(7,8,13,0.55)]"
      aria-label="Preview of the CodeMind workspace: editor, terminal and live preview"
    >
      {/* Window chrome */}
      <div className="flex h-10 items-center gap-3 border-b border-night-line bg-night-deep px-4">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-night-raised" />
          <span className="size-2.5 rounded-full bg-night-raised" />
          <span className="size-2.5 rounded-full bg-night-raised" />
        </div>
        <span className="text-[12px] text-night-ink-3">counter-app</span>
        <span className="ml-auto flex items-center gap-1.5 text-[12px] text-night-ink-2">
          <span className="size-1.5 rounded-full bg-[#4cc38a]" />
          Dev server running
        </span>
      </div>

      {/* Three panes: files + editor (left), terminal + preview (right) */}
      <div className="grid md:grid-cols-[1fr_236px]">
        {/* Files + editor */}
        <div className="grid min-w-0 grid-cols-[132px_1fr] border-b border-night-line md:border-b-0 md:border-r">
          {/* Explorer */}
          <div className="hidden border-r border-night-line bg-night-deep/60 py-3 sm:block">
            <p className="px-3 pb-2 text-[11px] text-night-ink-3">Files</p>
            <ul className="space-y-0.5">
              {FILES.map((f) => (
                <li
                  key={f.name}
                  className={`flex h-7 items-center gap-2 px-3 font-mono text-[12px] ${
                    f.active ? "bg-night-raised text-night-ink" : "text-night-ink-2"
                  }`}
                >
                  <span className={`size-1.5 shrink-0 rounded-[2px] ${f.name.endsWith(".css") ? "bg-[#8fb8ff]" : f.name.endsWith(".html") ? "bg-[#ffd98a]" : "bg-[#7ee0b0]"}`} />
                  <span className="truncate">{f.name}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-center gap-2 px-3 text-[11px] text-night-ink-3">
              <span className="size-1.5 rounded-full bg-[#4cc38a]" />
              bash · 80×24
            </p>
          </div>

          {/* Editor */}
          <div className="min-w-0">
            <div className="flex h-9 items-center gap-3 border-b border-night-line px-3">
              <span className="flex h-full items-center gap-2 border-b-2 border-[#3d7bff] font-mono text-[12px] text-night-ink">
                <span className="size-1.5 rounded-[2px] bg-[#ffd98a]" />
                App.jsx
              </span>
              <span className="font-mono text-[12px] text-night-ink-3">app.js</span>
            </div>
            <pre className="overflow-x-auto px-3 py-3 font-mono text-[12px] leading-[1.7] text-night-ink-2">
              {CODE.map((l) => (
                <div key={l.n} className="flex">
                  <span className="w-7 shrink-0 select-none text-right text-night-ink-3/70">{l.n}</span>
                  <span className="pl-3 text-[#dfe6f3]">{l.t}</span>
                </div>
              ))}
            </pre>
          </div>
        </div>

        {/* Terminal + preview */}
        <div className="flex min-w-0 flex-col">
          {/* Terminal */}
          <div className="border-b border-night-line px-3 py-3 font-mono text-[12px] leading-[1.75]">
            <p className="mb-2 flex items-center gap-2 text-[11px] text-night-ink-3">
              <span className="size-1.5 rounded-full bg-[#4cc38a]" />
              Terminal
            </p>
            <p className="text-night-ink-3">
              <span className="text-[#7ea6ff]">$</span> <span className="text-night-ink">npm run dev</span>
            </p>
            <p className="text-night-ink-2">VITE v6.0.7 ready in 412 ms</p>
            <p className="text-night-ink-3">➜ Local: http://localhost:3001/</p>
            <div className="mt-2 border-t border-night-line pt-2">
              <p className="text-night-ink-3">
                <span className="text-[#7ea6ff]">$</span> <span className="text-night-ink">ask "why is count stale?"</span>
              </p>
              <p className="mt-1 text-night-ink-2">
                <span className="text-[#4cc38a]">HAROUTER</span> · deepseek-v4.1-flash-1214
              </p>
              <p className="text-night-ink">setCount takes a function;</p>
              <p className="text-night-ink">pass c =&gt; c + 1, not c + 1.</p>
            </div>
          </div>

          {/* Preview */}
          <div className="flex flex-1 flex-col">
            <p className="flex items-center gap-2 px-3 pt-3 text-[11px] text-night-ink-3">
              <span className="size-1.5 rounded-full bg-[#4cc38a]" />
              Preview · :3001
            </p>
            <div className="m-3 mt-2 flex flex-1 items-center justify-center rounded-[10px] bg-[#f5f7fa] p-4">
              <div className="text-center">
                <div className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827]">Hello from CodeMind</div>
                <p className="mt-1 text-[12px] text-[#4b5565]">Edit a file. The preview reloads.</p>
                <span className="mt-3 inline-flex h-8 items-center rounded-[8px] border border-[#d3d9e4] bg-white px-3 text-[12px] font-medium text-[#1d55d6]">
                  count is 1
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
