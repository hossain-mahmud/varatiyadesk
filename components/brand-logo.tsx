import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  height?: number;
}

export function BrandLogo({ className, height = 28 }: BrandLogoProps) {
  const width = Math.round(height * 4.8);

  return (
    <span className={cn("inline-flex items-center shrink-0", className)}>
      <Image
        src="/logo-light.png"
        alt="VaratiyaDesk"
        width={width}
        height={height}
        priority
        className="h-auto w-auto dark:hidden"
        style={{ height }}
      />
      <Image
        src="/logo-dark.png"
        alt="VaratiyaDesk"
        width={width}
        height={height}
        priority
        className="hidden h-auto w-auto dark:block"
        style={{ height }}
      />
    </span>
  );
}
