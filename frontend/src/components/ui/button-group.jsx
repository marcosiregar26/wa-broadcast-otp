export function ButtonGroup({ className = '', children, ...props }) {
  return (
    <div
      role="group"
      className={`inline-flex items-center [&>button:not(:first-child)]:rounded-l-none [&>button:not(:last-child)]:rounded-r-none [&>button:not(:first-child)]:-ml-px [&>label:not(:first-child)]:rounded-l-none [&>label:not(:last-child)]:rounded-r-none [&>label:not(:first-child)]:-ml-px [&>div:not(:first-child)>button]:rounded-l-none [&>div:not(:last-child)>button]:rounded-r-none [&>div:not(:first-child)]:-ml-px ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
