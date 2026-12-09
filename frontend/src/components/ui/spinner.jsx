import { Loader2 } from 'lucide-react';

export function Spinner({ className = '', ...props }) {
  return (
    <Loader2
      aria-hidden="true"
      className={`h-3 w-3 animate-spin motion-reduce:animate-none ${className}`}
      {...props}
    />
  );
}
