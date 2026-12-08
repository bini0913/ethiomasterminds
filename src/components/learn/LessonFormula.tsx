import { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

/** Plain textbook notation stays plain; TeX notation uses safe, accessible KaTeX. */
export default function LessonFormula({ text }: { text: string }) {
  const markup = useMemo(() => {
    if (!/[\\{}_^]/.test(text)) return null;
    try { return katex.renderToString(text, { displayMode: true, throwOnError: true, trust: false, strict: "ignore", output: "htmlAndMathml" }); }
    catch { return null; }
  }, [text]);
  return markup
    ? <div className="max-w-full overflow-x-auto py-3 text-center" dangerouslySetInnerHTML={{ __html: markup }} />
    : <p className="overflow-x-auto py-3 text-center font-serif text-2xl sm:text-3xl">{text}</p>;
}