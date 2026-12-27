import type { Metadata } from "next";
import ShortLinkPage, { getShortLinkMetadata } from "@/app/components/short-link-page";
import { API_CODE_PREFIX } from "@/lib/api-code";

export const dynamic = "force-dynamic";

type ApiCodePageProps = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ src?: string }>;
};

export async function generateMetadata({ params }: ApiCodePageProps): Promise<Metadata> {
  const { code } = await params;
  return getShortLinkMetadata(`${API_CODE_PREFIX}${code}`);
}

export default async function ApiCodePage({ params, searchParams }: ApiCodePageProps) {
  const { code } = await params;
  const { src } = await searchParams;
  return <ShortLinkPage code={`${API_CODE_PREFIX}${code}`} src={src} />;
}
