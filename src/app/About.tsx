import { Github } from 'lucide-react';

/** What Air Trail is and where its data comes from, for a visitor of the portfolio. */
export default function About() {
  return (
    <div className="grid gap-3 text-sm leading-relaxed">
      <p>Air Trail shows the aircraft over Indonesia live, with their routes, flight history and the traffic at each airport.</p>
      <p className="text-muted-foreground">Positions come from ADS-B, from radar, and from the ground radar at Soekarno-Hatta. They update every few seconds.</p>
      <a href="https://github.com/Lukman350" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-2 font-medium text-ink underline-offset-4 hover:underline">
        <Github className="size-4" aria-hidden />
        github.com/Lukman350
      </a>
    </div>
  );
}
