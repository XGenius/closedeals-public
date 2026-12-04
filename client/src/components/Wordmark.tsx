interface WordmarkProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeMap = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-3xl",
};

export function Wordmark({ size = "md", className = "" }: WordmarkProps) {
  return (
    <span className={`font-mono font-bold tracking-tight ${sizeMap[size]} ${className}`}>
      <span className="text-foreground">Close</span>
      <span className="text-primary">Deals</span>
    </span>
  );
}
