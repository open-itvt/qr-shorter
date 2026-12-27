import ShareBar from "@/app/components/share-bar";
import { MIN_BROWSER_VISITS, type Browser, type BrowserShare } from "@/lib/browsers";
import { getDictionary, type Lang } from "@/lib/i18n";

export default function BrowserStats({ shares, lang }: { shares: BrowserShare[] | null; lang: Lang }) {
  const t = getDictionary(lang).browsers;
  const names: Record<Browser, string> = {
    chrome: "Chrome",
    safari: "Safari",
    edge: "Edge",
    firefox: "Firefox",
    samsung: "Samsung Internet",
    opera: "Opera",
    other: t.other,
  };

  return (
    <section className="card p-5">
      <h2 className="text-lg font-extrabold">{t.title}</h2>
      {shares ? (
        <ul className="mt-4 flex flex-col gap-3">
          {shares.map(({ browser, percentage }) => (
            <ShareBar key={browser} label={names[browser]} percentage={percentage} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm leading-relaxed text-muted">
          {t.tooFew.replace("{count}", String(MIN_BROWSER_VISITS))}
        </p>
      )}
    </section>
  );
}
