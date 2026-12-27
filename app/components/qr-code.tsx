import Image from "next/image";

export default function QrCode({ code, alt, className = "" }: { code: string; alt: string; className?: string }) {
  return (
    <div className={`rounded-[1.25rem] border border-line bg-white p-1.5 ${className}`}>
      <Image src={`/api/qr/${code}`} alt={alt} width={320} height={320} unoptimized className="block h-auto w-full" />
    </div>
  );
}
