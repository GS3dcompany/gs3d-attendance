import Image from 'next/image'

// Logo natural dimensions: 767 x 537 (aspect ~1.43)
export function Logo({ height = 32, className = '' }: { height?: number; className?: string }) {
  return (
    <Image
      src="/logo.jpeg"
      alt="GS3D Printing"
      width={767}
      height={537}
      priority
      style={{ width: 'auto', height: `${height}px` }}
      className={className}
    />
  )
}

export function LogoLockup({ height = 34 }: { height?: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-border shrink-0">
        <Logo height={height} />
      </div>
      <div className="leading-tight">
        <div className="font-semibold tracking-tight text-foreground text-[15px]">
          GS3D Printing
        </div>
        <div className="text-[11px] text-muted-foreground -mt-0.5">Attendance System</div>
      </div>
    </div>
  )
}
