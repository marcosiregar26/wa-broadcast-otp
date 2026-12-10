export default function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-emerald-800/20 bg-emerald-700 text-white shadow-sm">
      <div className="flex w-full items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
        <div className="flex min-w-0 items-center">
          <img
            src="/logo-stbhinneka.png"
            alt="Universitas Satya Terra Bhinneka"
            className="h-8 w-auto shrink-0 object-contain brightness-0 invert sm:h-9"
          />
        </div>
      </div>
    </header>
  );
}
