'use client'

import { X } from 'lucide-react'

function ClaudeMark() {
  return <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="#D97757" strokeLinecap="round" strokeWidth="3"><path d="M12 12V3M12 12l6.4-6.4M12 12h9M12 12l6.4 6.4M12 12v9M12 12l-6.4 6.4M12 12H3M12 12 5.6 5.6" /></svg>
}

export function ReferencePromptPanel({ promptText, isAgentPickerOpen, onCloseAgentPicker, onCopy, copyError }: { promptText: string; isAgentPickerOpen: boolean; onCloseAgentPicker: () => void; onCopy: () => void; copyError?: string | null }) {
  return <>
    <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-black/20 p-4 font-12-rg leading-relaxed text-white/80">{promptText}</pre>
    {copyError ? <p role="alert" className="mt-2 font-12-rg text-red-200">{copyError}</p> : null}
    <div className="relative">
      <div aria-hidden={!isAgentPickerOpen} inert={!isAgentPickerOpen} className={`pointer-events-none absolute inset-x-0 bottom-full mb-2 origin-bottom transition-all duration-200 ${isAgentPickerOpen ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>
        <div className={`relative rounded-xl border border-white/10 bg-[#202020] p-3 shadow-xl ${isAgentPickerOpen ? 'pointer-events-auto' : ''}`}>
          <button type="button" aria-label="AI 서비스 선택 닫기" onClick={onCloseAgentPicker} className="absolute right-2 top-2 inline-flex size-7 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"><X aria-hidden size={16} /></button>
          <p className="pr-7 font-12-rg text-white/70">복사한 프롬프트를 내 에이전트에 붙여넣어 보세요.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <a href="https://chatgpt.com/" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-12-md text-white transition-colors hover:bg-white hover:text-black"><span aria-hidden className="size-4 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: "url('https://chatgpt.com/favicon.ico')" }} />ChatGPT</a>
            <a href="https://claude.ai/new" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-12-md text-white transition-colors hover:bg-white hover:text-black"><ClaudeMark />Claude</a>
            <a href="https://gemini.google.com/app" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-12-md text-white transition-colors hover:bg-white hover:text-black"><span aria-hidden className="size-4 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: "url('https://www.google.com/s2/favicons?domain=gemini.google.com&sz=64')" }} />Gemini</a>
            <a href="https://grok.com/" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-12-md text-white transition-colors hover:bg-white hover:text-black"><span aria-hidden className="size-4 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: "url('https://www.google.com/s2/favicons?domain=grok.com&sz=64')" }} />Grok</a>
          </div>
        </div>
      </div>
      <button type="button" onClick={onCopy} className={`w-full rounded-xl px-4 py-3 font-13-bd transition-colors ${isAgentPickerOpen ? 'bg-white text-black' : 'bg-highlight text-black hover:bg-white'}`}>{isAgentPickerOpen ? '복사 완료' : '복사하기'}</button>
    </div>
  </>
}
