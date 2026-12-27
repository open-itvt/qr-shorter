import type { Metadata } from "next";
import ShortLinkPage, { getShortLinkMetadata } from "@/app/components/short-link-page";

export const dynamic = "force-dynamic";

type ShortCodePageProps = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ src?: string }>;
};

export async function generateMetadata({ params }: ShortCodePageProps): Promise<Metadata> {
  const { code } = await params;
  return getShortLinkMetadata(code);
}

export default async function ShortCodePage({ params, searchParams }: ShortCodePageProps) {
  const { code } = await params;
  const { src } = await searchParams;
  return <ShortLinkPage code={code} src={src} />;
}
