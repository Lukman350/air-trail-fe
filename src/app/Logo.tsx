/** The name in the corner. Hidden on phones, where the search bar fills the top. The map stays usable under it. */
export default function Logo() {
  return (
    <div className="pointer-events-none absolute left-4 top-4 z-10 flex select-none items-center gap-2 max-md:hidden">
      <img src="/logo.svg" alt="" className="h-10" />
      <span className="text-xl font-bold tracking-tight text-primary [-webkit-text-stroke:4px_white] [paint-order:stroke]">Air Trail</span>
    </div>
  );
}
